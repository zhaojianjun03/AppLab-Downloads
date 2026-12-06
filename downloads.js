'use strict';

const releaseRoot = 'https://github.com/zhaojianjun03/AppLab-Downloads/releases';
const statusElement = document.querySelector('#download-status');
const platformLinks = new Map([
  ['win-x64', document.querySelector('#download-windows')],
  ['mac-arm64', document.querySelector('#download-mac')],
]);
const platformPicker = document.querySelector('#other-downloads');
const primaryLink = document.querySelector('#primary-download');
const downloadTriggers = [primaryLink];
const hoverPointer = matchMedia('(any-hover: hover) and (any-pointer: fine)');
let pointerInPicker = false;
let pickerCloseTimer = null;

function cancelPickerClose() {
  clearTimeout(pickerCloseTimer);
  pickerCloseTimer = null;
}
function closePickerSoon() {
  cancelPickerClose();
  pickerCloseTimer = setTimeout(() => {
    pickerCloseTimer = null;
    const focus = document.activeElement;
    const keyboardInPicker = platformPicker.contains(focus) && focus.matches(':focus-visible');
    if (!pointerInPicker && !keyboardInPicker) platformPicker.open = false;
  }, 160);
}
platformPicker.addEventListener('pointerenter', event => {
  if (event.pointerType !== 'mouse' || !hoverPointer.matches) return;
  pointerInPicker = true;
  cancelPickerClose();
  platformPicker.open = true;
});
platformPicker.addEventListener('pointerleave', event => {
  if (event.pointerType !== 'mouse') return;
  pointerInPicker = false;
  closePickerSoon();
});
platformPicker.addEventListener('focusin', cancelPickerClose);
platformPicker.addEventListener('focusout', closePickerSoon);

for (const link of downloadTriggers) {
  link.addEventListener('click', event => {
    if (!link.getAttribute('href').startsWith('#')) return;
    event.preventDefault();
    platformPicker.open = true;
    platformPicker.scrollIntoView({block: 'center', behavior: 'instant'});
    platformPicker.querySelector('summary').focus({preventScroll: true});
  });
}
document.addEventListener('click', event => {
  if (![platformPicker, ...downloadTriggers].some(element => element.contains(event.target))) {
    cancelPickerClose();
    platformPicker.open = false;
  }
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !platformPicker.open) return;
  cancelPickerClose();
  const focusInPicker = platformPicker.contains(document.activeElement);
  platformPicker.open = false;
  if (focusInPicker) platformPicker.querySelector('summary').focus();
});

function validateRelease(release) {
  if (!release || !Array.isArray(release.packages)) throw new Error('无效的发布清单');
  const {version, publishedAt, packages} = release;
  if (version === null && publishedAt === null && packages.length === 0) return;

  const semver = /^\d+\.\d+\.\d+(?:-[a-z0-9]+(?:[.-][a-z0-9]+)*)?$/i;
  if (typeof version !== 'string' || !semver.test(version) || packages.length === 0) {
    throw new Error('无效的发布版本');
  }

  const date = new Date(`${publishedAt}T00:00:00Z`);
  if (typeof publishedAt !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(publishedAt)
    || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== publishedAt) {
    throw new Error('无效的发布日期');
  }

  const targets = new Set();
  for (const item of packages) {
    const base = item && ('AppLab-' + version + '-' + item.target);
    const validFilename = item && (item.filename === base + '.7z'
      || (item.target === 'mac-arm64' && item.filename === base + '.dmg')
      || (item.target === 'win-x64' && item.filename === base + '.exe'));
    if (!item || !platformLinks.has(item.target) || targets.has(item.target)
      || !validFilename
      || !Number.isSafeInteger(item.bytes) || item.bytes <= 0) {
      throw new Error('无效的安装包信息');
    }
    targets.add(item.target);
  }
}

function packageExtension(filename) {
  return '.' + filename.split('.').pop();
}


function currentPlatform() {
  const {userAgent, userAgentData, platform, maxTouchPoints} = navigator;
  const os = userAgentData?.platform || platform || '';
  if (/iPhone|iPad|iPod|Android/i.test(userAgent) || (/Mac/i.test(os) && maxTouchPoints > 1)) return '';
  if (/Win/i.test(os)) return 'win-x64';
  if (/Mac/i.test(os)) return 'mac-arm64';
  return '';
}

async function showRelease() {
  statusElement.textContent = '正在读取发布信息…';
  try {
    const response = await fetch('./release.json', {cache: 'no-cache'});
    if (!response.ok) throw new Error('无法读取发布清单');
    const release = await response.json();
    validateRelease(release);

    if (release.version === null) {
      statusElement.textContent = '下载暂未开放';
      statusElement.hidden = false;
      return;
    }

    const tag = encodeURIComponent(`v${release.version}`);
    statusElement.textContent = '';
    statusElement.hidden = true;
    const macPackage = release.packages.find(item => item.target === 'mac-arm64');
    const macFormat = macPackage && packageExtension(macPackage.filename);
    document.querySelector('#mac-install-instruction').textContent = macFormat === '.dmg'
      ? 'Mac：打开 DMG，将 AppLab 拖到「应用程序」。'
      : 'Mac：解压下载文件后打开 DMG，将 AppLab 拖到「应用程序」。';
    const windowsPackage = release.packages.find(item => item.target === 'win-x64');
    document.querySelector('#windows-install-instruction').textContent = windowsPackage?.filename.endsWith('.exe')
      ? 'Windows：运行 EXE，按提示安装。'
      : 'Windows：解压下载文件后运行 EXE 安装程序。';
    for (const {target, filename, bytes} of release.packages) {
      const link = platformLinks.get(target);
      link.querySelector('[data-package-status]').textContent = '';
      link.href = `${releaseRoot}/download/${tag}/${encodeURIComponent(filename)}`;
      link.removeAttribute('aria-disabled');
    }
    const selected = release.packages.find(item => item.target === currentPlatform());
    if (selected) {
      const isMac = selected.target === 'mac-arm64';
      const href = platformLinks.get(selected.target).href;
      primaryLink.href = href;
      const label = isMac ? '下载 Mac 版 · Apple 芯片' : '下载 Windows 版';
      document.querySelector('#primary-label').textContent = label;
      document.querySelector('#platform-picker-label').textContent = '其他平台';

    }
  } catch {
    statusElement.textContent = '暂时无法读取下载信息，请刷新后重试。';
    statusElement.hidden = false;
    for (const link of platformLinks.values()) {
      link.querySelector('[data-package-status]').textContent = '下载暂不可用';
    }
  }
}

showRelease();
