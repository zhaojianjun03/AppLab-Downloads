'use strict';

const themeButton = document.getElementById('theme-toggle');
const demo = document.getElementById('client-demo');
const product = document.querySelector('.product');
const themeKey = 'applab-cult-balanced-theme';
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const motions = [...document.querySelectorAll('.agent-bridge,.mini-log,.plugin-art')];
const visibleMotions = new Set('IntersectionObserver' in window ? [] : motions);
let theme = 'light', productVisible = true;
try {
  theme = localStorage.getItem(themeKey) === 'dark' ? 'dark' : 'light';
} catch {}
function updateDemo() {
  demo.contentWindow?.postMessage({type:'applab-demo-settings',theme,
    motion:!reduceMotion.matches && !document.hidden && productVisible},location.origin);
}
function applyTheme() {
  document.documentElement.dataset.theme = theme;
  const label = theme === 'dark' ? '切换到浅色外观' : '切换到深色外观';
  themeButton.title = label;
  themeButton.setAttribute('aria-label',label);
  document.querySelector('meta[name=theme-color]').content = theme === 'dark' ? '#151515' : '#ffffff';
  updateDemo();
}
function syncMotion() {
  const enabled = !reduceMotion.matches;
  const active = enabled && !document.hidden;
  for (const item of motions) item.dataset.motion = active && visibleMotions.has(item) ? 'on' : 'off';
  updateDemo();
}
themeButton.addEventListener('click',()=>{
  theme = theme === 'light' ? 'dark' : 'light';
  try {localStorage.setItem(themeKey,theme);} catch {}
  applyTheme();
});
document.getElementById('open-performance-demo').addEventListener('click',()=>{
  demo.contentWindow?.postMessage({type:'applab-demo-open-performance'},location.origin);
});
demo.addEventListener('load',updateDemo);
reduceMotion.addEventListener('change',syncMotion);
document.addEventListener('visibilitychange',syncMotion);
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries=>{
    for (const entry of entries) {
      if (entry.target === product) productVisible = entry.isIntersecting;
      else if (entry.isIntersecting) visibleMotions.add(entry.target);
      else visibleMotions.delete(entry.target);
    }
    syncMotion();
  },{threshold:.05});
  observer.observe(product);
  motions.forEach(item=>observer.observe(item));
}
applyTheme();syncMotion();
