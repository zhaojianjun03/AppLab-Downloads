'use strict';

const themeButton=document.getElementById('theme-toggle'),key='applab-cult-balanced-theme';let mode='light';try{mode=localStorage.getItem(key)||'light'}catch{}
function applyTheme(){document.documentElement.dataset.theme=mode==='dark'?'dark':'light';const title=mode==='dark'?'切换到浅色外观':'切换到深色外观';themeButton.title=title;themeButton.setAttribute('aria-label',title);document.querySelector('meta[name=theme-color]').content=mode==='dark'?'#11120f':'#fafaf8';}
applyTheme();themeButton.addEventListener('click',()=>{mode=mode==='dark'?'light':'dark';try{localStorage.setItem(key,mode)}catch{}applyTheme()});
document.querySelectorAll('[data-preview]').forEach(button=>button.addEventListener('click',()=>{const view=button.dataset.preview;document.querySelectorAll('[data-preview]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));document.querySelectorAll('.demo-panel').forEach(p=>p.hidden=p.id!=='preview-'+view);}));
if('IntersectionObserver'in window){document.documentElement.classList.add('enhanced');const observer=new IntersectionObserver(entries=>{entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('visible');observer.unobserve(entry.target)}})},{threshold:.08});document.querySelectorAll('.reveal').forEach(el=>observer.observe(el));}

// All activity remains local to this visual demo; no App or Agent is connected.
(()=>{
 const root=document.documentElement,reduced=matchMedia('(prefers-reduced-motion: reduce)'),fine=matchMedia('(hover: hover) and (pointer: fine)');
 let paused=false;try{paused=localStorage.getItem('applab-motion-paused')==='true'}catch{}
 let enabled=false,productVisible=false,logTimer=null,sequence=5,scrollFrame=0;
 const resets=[],stage=document.querySelector('.product-stage'),windowPreview=document.querySelector('.app-window'),logPanel=document.getElementById('preview-logs');
 const motionButton=document.createElement('button');motionButton.type='button';motionButton.className='motion-toggle';motionButton.id='motion-toggle';
 document.querySelector('.header-links').insertBefore(motionButton,themeButton);
 const progress=document.createElement('div');progress.className='scroll-progress';progress.setAttribute('aria-hidden','true');document.body.prepend(progress);
 const art=document.querySelector('.hero-art');for(const name of ['orbit-track','orbit-track inner']){const orbit=document.createElement('div');orbit.className=name;orbit.setAttribute('aria-hidden','true');art.append(orbit)}
 document.querySelectorAll('.feature').forEach((card,index)=>card.style.setProperty('--card-order',String(index)));
 const initialRows=[...logPanel.querySelectorAll('.log-row')],stream=document.createElement('div');stream.className='log-stream';stream.setAttribute('aria-live','off');
 initialRows[0].before(stream);initialRows.forEach(row=>stream.append(row));
 function sizeStream(){const height=[...stream.children].reduce((sum,row)=>sum+row.getBoundingClientRect().height,0);if(height>0)stream.style.height=Math.ceil(height)+'px'}
 requestAnimationFrame(sizeStream);new ResizeObserver(()=>requestAnimationFrame(sizeStream)).observe(logPanel);
 logPanel.querySelector('.demo-footer span').textContent='流动示例日志 · 非实时数据';
 const events=[{event:'screen_view',screen:'detail'},{event:'action_tap',target:'continue'},{event:'preferences_read',count:12},{event:'screen_view',screen:'home'},{event:'session_ready',duration_ms:128},{event:'app_foreground'}];
 function addLog(){
  if(!enabled||document.hidden||logPanel.hidden||!productVisible)return;
  sequence++;const row=document.createElement('div');row.className='log-row log-new';
  const number=document.createElement('span');number.textContent=String(sequence);const time=document.createElement('span');time.className='log-time';time.textContent='10:24:'+String((sequence-2)%60).padStart(2,'0');
  const code=document.createElement('code');code.textContent=JSON.stringify(events[(sequence-6)%events.length]);row.append(number,time,code);
  stream.firstElementChild?.remove();stream.append(row);
 }
 function syncLogs(){const running=enabled&&!document.hidden&&productVisible&&!logPanel.hidden;if(running&&!logTimer)logTimer=setInterval(addLog,2300);if(!running&&logTimer){clearInterval(logTimer);logTimer=null}}
 function applyMotion(){
  enabled=!paused&&!reduced.matches;root.classList.toggle('motion-enabled',enabled);root.classList.toggle('motion-disabled',!enabled);root.classList.toggle('motion-paused',document.hidden);
  motionButton.disabled=reduced.matches;motionButton.setAttribute('aria-pressed',String(enabled));
  const title=reduced.matches?'已按系统设置减少动态效果':enabled?'动态效果已开启，点击暂停':'动态效果已暂停，点击开启';motionButton.title=title;motionButton.setAttribute('aria-label',title);
  motionButton.innerHTML=enabled?'<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M7 5v10m6-10v10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>':'<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="m7 4 8 6-8 6V4Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>';
  if(!enabled)resets.forEach(reset=>reset());syncLogs();
 }
 motionButton.addEventListener('click',()=>{paused=!paused;try{localStorage.setItem('applab-motion-paused',String(paused))}catch{}applyMotion()});
 reduced.addEventListener('change',applyMotion);document.addEventListener('visibilitychange',()=>{root.classList.toggle('motion-paused',document.hidden);syncLogs()});
 const observer=new IntersectionObserver(entries=>{productVisible=entries[0].isIntersecting;syncLogs()},{threshold:.1});observer.observe(stage);
 document.querySelectorAll('[data-preview]').forEach(button=>button.addEventListener('click',syncLogs));
 function follow(element,paint,reset){
  let frame=0,point=null;
  const clear=()=>{if(frame)cancelAnimationFrame(frame);frame=0;point=null;reset()};resets.push(clear);
  element.addEventListener('pointermove',event=>{if(!enabled||!fine.matches)return;point={x:event.clientX,y:event.clientY};if(frame)return;frame=requestAnimationFrame(()=>{frame=0;if(!point||!enabled)return;const rect=element.getBoundingClientRect();if(rect.width>0&&rect.height>0)paint(Math.max(0,Math.min(1,(point.x-rect.x)/rect.width)),Math.max(0,Math.min(1,(point.y-rect.y)/rect.height)),rect)})});
  element.addEventListener('pointerleave',clear);element.addEventListener('pointercancel',clear);
 }
 follow(stage,(x,y,rect)=>{windowPreview.style.setProperty('--tilt-x',((.5-y)*3.6).toFixed(2)+'deg');windowPreview.style.setProperty('--tilt-y',((x-.5)*4.4).toFixed(2)+'deg');stage.style.setProperty('--spot-x',(x*rect.width)+'px');stage.style.setProperty('--spot-y',(y*rect.height)+'px')},()=>{windowPreview.style.setProperty('--tilt-x','0deg');windowPreview.style.setProperty('--tilt-y','0deg')});
 document.querySelectorAll('.feature').forEach(card=>follow(card,(x,y,rect)=>{card.style.setProperty('--spot-x',(x*rect.width)+'px');card.style.setProperty('--spot-y',(y*rect.height)+'px')},()=>{}));
 function scrollProgress(){scrollFrame=0;const height=root.scrollHeight-innerHeight;root.style.setProperty('--page-progress',String(height>0?Math.min(1,Math.max(0,scrollY/height)):0))}
 addEventListener('scroll',()=>{if(!scrollFrame)scrollFrame=requestAnimationFrame(scrollProgress)},{passive:true});addEventListener('resize',scrollProgress,{passive:true});
 applyMotion();scrollProgress();
})();
