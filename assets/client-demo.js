'use strict';

// All state is local and disposable. No network, filesystem or device APIs.
const $ = id => document.getElementById(id);
let connected = true, installed = false, enabled = true, paused = false, motion = false, activeView = 'logs';
let sequence = 5, streamTimer = null;
// Public preview content is deliberately unrelated to any project or technology stack.
const examples = [
  '[示例] 收到一条日志。',
  '[示例] 这是一条普通文本日志。',
  '[示例] 输入关键词，可以筛选日志内容。',
  '[示例] 多行日志内容：\n第一行演示文字。\n第二行演示文字。',
  '[示例] 以上内容仅用于展示，不来自真实 App。',
];
function logText(payload) {
  return typeof payload === 'string' ? payload : JSON.stringify(payload,null,2);
}
let logs = examples.map((payload,i) => ({seq:i+1,time:'10:24:0'+i,payload}));
const exclusions = [];
function select(view) {
  activeView = view;
  document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed',String(b.dataset.view === view)));
  document.querySelectorAll('main>.panel').forEach(p => { p.hidden = p.id !== 'view-' + view; });
  if (view === 'logs') renderLogs();
  syncStream();
}
document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => select(b.dataset.view)));
$('sidebar-toggle').addEventListener('click', () => {
  const collapsed = $('workspace').classList.toggle('collapsed');
  $('sidebar-toggle').setAttribute('aria-expanded',String(!collapsed));
  $('sidebar-toggle').setAttribute('aria-label',collapsed ? '展开左侧栏' : '收起左侧栏');
});
$('connect-form').addEventListener('submit', e => {
  e.preventDefault();
  if (!connected) {
    const ip = $('address').value.trim(), code = $('pair-code').value.trim();
    if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(ip) || ip.split('.').some(n => +n>255) || !/^\d{4}$/.test(code)) {
      $('connect-feedback').textContent = '请填写有效的 IPv4 地址和四位配对码。'; return;
    }
  }
  connected = !connected;
  renderConnection();
});
function renderConnection() {
  $('connection-state').textContent = connected ? '示例连接' : '未连接';
  $('home-title').textContent = connected ? '示例 App 已连接' : '连接 App，开始调试';
  $('home-description').textContent = connected ? '可以查看 App 日志。需要项目功能时，可导入对应插件。' : '连接后可以查看 App 信息和日志。';
  $('connect-button').textContent = connected ? '断开示例连接' : '连接 App';
  $('address').disabled = connected; $('pair-code').disabled = connected;
  $('connect-feedback').textContent = connected ? '仅为演示状态，没有连接真实设备。' : '';
  syncStream();
}
function renderLogs() {
  const query = $('search').value;
  const filtered = [...logs].reverse().filter(x => {
    const text = logText(x.payload);
    return (!query || text.includes(query)) && !exclusions.some(term => text.includes(term));
  });
  const fragment = document.createDocumentFragment();
  for (const log of filtered) {
    const row = document.createElement('div'); row.className='row log-entry';
    const seq = document.createElement('span'); seq.textContent = log.seq;
    const time = document.createElement('span'); time.className = 'time'; time.textContent = log.time;
    const content=document.createElement('div');content.className='log-message';
    const text=document.createElement('pre');text.textContent=logText(log.payload);
    const copy=document.createElement('button');copy.type='button';copy.className='log-copy';
    copy.title='复制日志原文';copy.setAttribute('aria-label','复制第 '+log.seq+' 条日志原文');
    copy.innerHTML='<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><rect x="7" y="7" width="10" height="11" rx="1.5"/><path d="M13 7V3H3v11h4"/></svg>';
    copy.addEventListener('click',async()=>{
      copy.disabled=true;
      try {
        await navigator.clipboard.writeText(logText(log.payload));
        copy.dataset.copied='true';copy.setAttribute('aria-label','已复制日志原文');copy.title='已复制';
        setTimeout(()=>{if(!copy.isConnected)return;delete copy.dataset.copied;copy.title='复制日志原文';copy.setAttribute('aria-label','复制第 '+log.seq+' 条日志原文');},1500);
      } catch {$('log-feedback').textContent='请选中日志原文后手动复制。';}
      finally {copy.disabled=false;}
    });
    content.append(text,copy);row.append(seq,time,content);fragment.append(row);
  }
  if (!filtered.length) { const empty=document.createElement('p');empty.className='empty';empty.textContent='暂无符合条件的示例日志。';fragment.append(empty); }
  $('log-rows').replaceChildren(fragment);
  $('log-stats').textContent = '列表保留 ' + logs.length + ' 条';
  $('log-count').textContent = '显示 ' + filtered.length + ' / ' + logs.length + ' 条';

}
$('search').addEventListener('input',renderLogs);
$('pause-logs').addEventListener('click', () => { paused=!paused; $('pause-logs').textContent=paused?'继续刷新':'暂停刷新';syncStream(); });
$('clear-logs').addEventListener('click', () => { logs=[];renderLogs(); });
function renderExclusions() {
  $('exclusions').replaceChildren(...exclusions.map(term => {
    const b=document.createElement('button'); b.type='button';b.textContent=term+' ×';
    b.setAttribute('aria-label','移除排除关键词 '+term);
    b.addEventListener('click',()=>{exclusions.splice(exclusions.indexOf(term),1);renderExclusions();renderLogs();});return b;
  }));
}
function addExclusion() {
  const term=$('exclude').value.trim();
  if(term&&!exclusions.includes(term))exclusions.push(term);
  $('exclude').value='';renderExclusions();renderLogs();
}
$('add-exclude').addEventListener('click',addExclusion);
$('exclude').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();addExclusion();}});
$('export-logs').addEventListener('click', () => {
  const url=URL.createObjectURL(new Blob([logs.map(x=>JSON.stringify(x)).join('\n')],{type:'application/x-ndjson'}));
  const link=document.createElement('a');link.href=url;link.download='applab-demo-logs.jsonl';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});
function renderPlugin() {
  $('plugin-card').hidden=!installed;$('plugin-empty').hidden=installed;
  $('plugin-state').textContent=enabled?'已启用':'已停用';
  $('toggle-plugin').textContent=enabled?'停用':'启用';
}
$('import-plugin').addEventListener('click',()=>{$('plugin-preview').hidden=false;});
$('cancel-plugin').addEventListener('click',()=>{$('plugin-preview').hidden=true;});
$('confirm-plugin').addEventListener('click',()=>{installed=true;enabled=true;$('plugin-preview').hidden=true;renderPlugin();});
$('toggle-plugin').addEventListener('click',()=>{enabled=!enabled;renderPlugin();});
$('remove-plugin').addEventListener('click',()=>{installed=false;renderPlugin();});
$('show-config').addEventListener('click',()=>{const shown=$('config').hidden;$('config').hidden=!shown;$('show-config').textContent=shown?'收起示例配置':'查看示例配置';});
window.addEventListener('message',e=>{
  if(e.source!==parent||e.origin!==location.origin||e.data?.type!=='applab-demo-settings')return;
  document.documentElement.dataset.theme=e.data.theme==='dark'?'dark':'light';
  motion=Boolean(e.data.motion);syncStream();
});
function syncStream() {
  const canRun=connected&&!paused&&motion&&!document.hidden&&activeView==='logs';
  if(!canRun&&streamTimer!==null){clearInterval(streamTimer);streamTimer=null;}
  if(canRun&&streamTimer===null)streamTimer=setInterval(()=>{
    if($('log-rows').contains(document.activeElement))return;
    sequence++;
    logs.push({seq:sequence,time:new Date(Date.UTC(2026,0,1,10,24,sequence-1)).toISOString().slice(11,19),payload:examples[(sequence-1)%examples.length]});
    if(logs.length>30)logs.shift();renderLogs();
  },3200);
}
document.addEventListener('visibilitychange',syncStream);
renderConnection();renderPlugin();select('logs');
