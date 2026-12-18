'use strict';

// All state is local and disposable. No network, filesystem or device APIs.
const $ = id => document.getElementById(id);
let connected = true, installed = false, enabled = true, paused = false, motion = false;
let activeView = document.querySelector('[data-view][aria-pressed="true"]').dataset.view;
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
$('demo-refresh').addEventListener('click', () => {
  $('demo-result').hidden = false;
  $('demo-result').scrollIntoView({block:'nearest',container:'nearest'});
});
function select(view) {
  if (view !== activeView) document.querySelector('main').scrollTop = 0;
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
  const dot = $('connection-state');
  dot.classList.toggle('online',connected);
  const home = dot.closest('button');
  home.title = 'App 调试 · ' + (connected ? '已连接' : '未连接');
  home.setAttribute('aria-label',home.title);
  $('home-title').textContent = connected ? '示例 App 已连接' : '连接 App，开始调试';
  $('home-description').textContent = connected ? '可以查看 App 日志和性能监控。需要项目功能时，可导入对应插件。' : '连接后可以查看 App 信息、日志和性能监控。';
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
  if(e.source!==parent||e.origin!==location.origin)return;
  if(e.data?.type==='applab-demo-open-performance'){
    const entry=document.querySelector('[data-view="performance"]');
    select(entry.dataset.view);
    entry.focus({preventScroll:true});
    return;
  }
  if(e.data?.type!=='applab-demo-settings')return;
  document.documentElement.dataset.theme=e.data.theme==='dark'?'dark':'light';
  motion=Boolean(e.data.motion);syncStream();
});

function createPerformanceDemo() {
  const metrics = [
    {key:'cpu', label:'CPU', icon:'M5 5h10v10H5zM7 2v3m6-3v3M7 15v3m6-3v3M2 7h3m-3 6h3m10-6h3m-3 6h3', unit:'%', digits:1, trend:true,
      alerts:s=>s.cpu>90 ? [['warning','计算量大 ⚠️']] : []},
    {key:'memory', label:'内存占用', icon:'M2 6h16v8H2zM5 9v2m5-2v2m5-2v2M5 14v2m10-2v2', unit:'MiB', digits:1, trend:true},
    {key:'fps', label:'帧率', icon:'M2 3h16v11H2zM10 14v3m-4 0h8', unit:'FPS', trend:true,
      alerts:s=>s.fps<30 ? [['danger','严重掉帧 ⚠️']] : s.fps<50 ? [['warning','低帧率 ⚠️']] : []},
    {key:'delay', label:'主线程最大响应延迟', icon:'M7 2h6m-3 0v3m5 1 2-2m-7 4v3h3m3-1a6 6 0 1 1-12 0 6 6 0 0 1 12 0z', unit:'ms', digits:1, trend:true,
      alerts:s=>s.delay>1000 ? [['danger','卡顿警告 ⚠️']] : s.delay>100 ? [['warning','卡顿警告 ⚠️']] : []},
    {key:'threads', label:'线程数', icon:'M8 2h4v4H8zM8 14h4v4H8zM2 14h4v4H2zm12 0h4v4h-4zM10 6v8m-6 0v-4h12v4'},
    {key:'battery', label:'电量', icon:'m11 2-7 9h6l-1 7 7-9h-6z', unit:'%',
      alerts:s=>[...(s.battery<=20 ? [['danger','低电量 🪫']] : []), ...(s.charging ? [['charging','充电中 🔋']] : [])]},
    {key:'lowPower', label:'低电量模式', icon:'M2 6h14v8H2zm16 2v4M5 10h4'}
  ];
  const count = 60, control = $('performance-collect'), status = $('performance-status');
  const time = $('performance-time');
  let timer = null;

  function sample(seq) {
    const phase = seq % 24, warning = phase >= 12 && phase <= 14, severe = phase === 15 || phase === 16;
    const power = seq % 80, charging = power >= 52;
    const battery = charging ? 18 + Math.floor((power - 52) * .65) : 34 - Math.floor(power / 3);
    return {
      seq, charging, battery, lowPower: power >= 44 && power < 63,
      time: new Date(Date.UTC(2026,0,1,10,24,seq)).toISOString().slice(11,19),
      cpu: severe ? 92 + seq % 6 : 15 + 7 * Math.sin(seq * .51) + (seq % 7),
      memory: 114 + (seq % 70) / 6 + 1.5 * Math.sin(seq * .35),
      fps: severe ? 25 + seq % 3 : warning ? 44 + seq % 4 : 58 + seq % 3,
      delay: severe ? 1080 + seq % 5 * 14 : warning ? 125 + seq % 7 * 6 : 4 + seq % 9 * 2.2,
      threads: 13 + Math.floor((seq % 19) / 6)
    };
  }

  const samples = Array.from({length:count}, (_, seq)=>sample(seq));
  const label = (metric, item) => {
    const value = item?.[metric.key];
    if (value == null) return '—';
    if (typeof value === 'boolean') return value ? '开启' : '关闭';
    return value.toFixed(metric.digits || 0) + (metric.unit ? ' ' + metric.unit : '');
  };
  const badges = (metric, item) => (item && metric.alerts ? metric.alerts(item) : []).map(([tone, text]) =>
    '<span class="performance-alert" data-tone="' + tone + '">' + text + '</span>').join('');
  const xFor = index => 4 + index * 292 / (count - 1);

  function attachChart(chart, metric) {
    const line = chart.querySelector('line'), trend = chart.querySelector('polyline');
    const tooltip = chart.querySelector('.performance-tooltip');
    const tooltipTime = tooltip.querySelector('time'), tooltipValue = tooltip.querySelector('strong');
    const tooltipAlerts = tooltip.querySelector('.performance-tooltip-alerts');
    let selectedSeq = null;
    function selectSample(index) {
      const point = samples[index];
      selectedSeq = point?.seq ?? null;
      tooltip.hidden = !point;
      line.toggleAttribute('hidden', !point);
      if (!point) return;
      const x = xFor(index);
      line.setAttribute('x1', x);
      line.setAttribute('x2', x);
      tooltip.dataset.align = index >= count / 2 ? 'end' : 'start';
      tooltipTime.textContent = tooltipTime.dateTime = point.time;
      tooltipValue.textContent = label(metric, point);
      tooltipAlerts.innerHTML = badges(metric, point);
    }
    function fromPointer(event) {
      const bounds = chart.getBoundingClientRect();
      if (!bounds.width) return;
      const x = (event.clientX - bounds.left) / bounds.width * 300;
      const index = Math.round((x - 4) / 292 * (count - 1));
      selectSample(Math.max(0, Math.min(count - 1, index)));
    }
    chart.addEventListener('pointermove', fromPointer);
    chart.addEventListener('pointerdown', fromPointer);
    chart.addEventListener('pointerleave', event=>{if (event.pointerType !== 'touch') selectSample(-1);});
    chart.addEventListener('blur', ()=>selectSample(-1));
    chart.addEventListener('keydown', event=>{
      if (event.key === 'Escape') selectSample(-1);
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      const index = selectedSeq === null ? count - 1 : selectedSeq - samples[0].seq;
      const next = index + (event.key === 'ArrowLeft' ? -1 : 1);
      selectSample(Math.max(0, Math.min(count - 1, next)));
    });
    return () => {
      const max = Math.max(1, ...samples.map(item=>item[metric.key]));
      trend.setAttribute('points', samples.map((item, index)=>
        xFor(index) + ',' + (54 - item[metric.key] / max * 48)).join(' '));
      if (selectedSeq !== null) selectSample(selectedSeq - samples[0].seq);
    };
  }

  const grid = $('performance-grid');
  grid.innerHTML = metrics.map(metric=>`
    <article class="performance-card" data-metric="${metric.key}">
      <h2><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${metric.icon}"/></svg>${metric.label}</h2>
      <div class="performance-reading">${metric.key === 'lowPower' ? '<span class="performance-mode" aria-hidden="true"></span>' : ''}<strong>—</strong><span class="performance-alerts"></span></div>
      ${metric.trend ? `<div class="performance-trend" tabindex="0" role="group" aria-label="${metric.label}最近 60 秒趋势，可按左右方向键查看采样">
        <svg viewBox="0 0 300 60" preserveAspectRatio="none" aria-hidden="true"><path d="M4 6h292M4 30h292M4 54h292"/><polyline/><line y1="6" y2="54" hidden/></svg>
        <div class="performance-tooltip" role="status" hidden><time></time><strong></strong><span class="performance-tooltip-alerts"></span></div>
      </div>` : ''}
    </article>`).join('');
  const cards = metrics.map(metric=>{
    const card = grid.querySelector('[data-metric="' + metric.key + '"]');
    return {
      metric, value:card.querySelector('.performance-reading strong'),
      alerts:card.querySelector('.performance-alerts'), mode:card.querySelector('.performance-mode'),
      draw:metric.trend ? attachChart(card.querySelector('.performance-trend'), metric) : null
    };
  });

  function render() {
    const latest = samples.at(-1), reading = connected ? latest : null;
    time.textContent = time.dateTime = latest.time;
    for (const {metric, value, alerts, mode, draw} of cards) {
      value.textContent = label(metric, reading);
      const markup = badges(metric, reading);
      if (alerts.dataset.rendered !== markup) {
        alerts.dataset.rendered = markup;
        alerts.innerHTML = markup;
      }
      if (mode) {
        mode.hidden = !reading;
        mode.dataset.enabled = String(Boolean(reading?.lowPower));
      }
      draw?.();
    }
  }
  control.addEventListener('change', syncStream);
  return {
    sync() {
      const collecting = connected && control.checked;
      const running = collecting && motion && !document.hidden && activeView === 'performance';
      control.disabled = !connected;
      const message = !connected ? '连接示例 App 后可查看性能数据。' :
        !control.checked ? '采集已暂停' : motion ? '示例采集 · 每秒 1 次' : '示例数据';
      if (status.textContent !== message) status.textContent = message;
      if (!running && timer !== null) {
        clearInterval(timer);
        timer = null;
      }
      if (activeView === 'performance') render();
      if (running && timer === null) timer = setInterval(()=>{
        samples.push(sample(samples.at(-1).seq + 1));
        samples.shift();
        render();
      }, 1000);
    }
  };
}

function syncStream() {
  performanceDemo.sync();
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
const performanceDemo = createPerformanceDemo();
renderConnection();renderPlugin();select(activeView);
