'use strict';

const releaseRoot = 'https://github.com/zhaojianjun03/AppLab-Downloads/releases';
const statusElement = document.querySelector('#version');
const releaseLink = document.querySelector('#release-link');
const platformLinks = new Map([
  ['win-x64', document.querySelector('#download-windows')],
  ['mac-arm64', document.querySelector('#download-mac')],
]);
const platformPicker = document.querySelector('#other-downloads');
const primaryLink = document.querySelector('#primary-download');
const closingLink = document.querySelector('#closing-download');

for (const link of [primaryLink, closingLink]) {
  link.addEventListener('click', () => {
    if (link.getAttribute('href').startsWith('#')) platformPicker.open = true;
  });
}
document.addEventListener('click', event => {
  if (![platformPicker, primaryLink, closingLink].some(element => element.contains(event.target))) {
    platformPicker.open = false;
  }
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !platformPicker.open) return;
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
    if (!item || !platformLinks.has(item.target) || targets.has(item.target)
      || item.filename !== `AppLab-${version}-${item.target}.7z`
      || !Number.isSafeInteger(item.bytes) || item.bytes <= 0) {
      throw new Error('无效的安装包信息');
    }
    targets.add(item.target);
  }
}

function packageSize(bytes) {
  return new Intl.NumberFormat('zh-CN', {maximumFractionDigits: 1})
    .format(bytes / 1024 ** 2) + ' MiB';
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
      statusElement.textContent = '安装包待发布';
      return;
    }

    const tag = encodeURIComponent(`v${release.version}`);
    statusElement.textContent = `v${release.version} · ${release.publishedAt}`;
    document.querySelector('.demo-version').textContent = `v${release.version}`;
    document.querySelector('.release-inline').textContent = `v${release.version}`;
    for (const {target, filename, bytes} of release.packages) {
      const link = platformLinks.get(target);
      link.querySelector('[data-package-status]').textContent = `.7z · ${packageSize(bytes)}`;
      link.href = `${releaseRoot}/download/${tag}/${encodeURIComponent(filename)}`;
      link.removeAttribute('aria-disabled');
    }
    const selected = release.packages.find(item => item.target === currentPlatform());
    if (selected) {
      const isMac = selected.target === 'mac-arm64';
      const href = platformLinks.get(selected.target).href;
      primaryLink.href = href;
      closingLink.href = href;
      const label = isMac ? '下载 Mac 版' : '下载 Windows 版';
      document.querySelector('#primary-label').textContent = label;
      document.querySelector('#closing-label').textContent = label;
      document.querySelector('#platform').textContent = isMac ? 'Apple 芯片 · macOS 13+' : 'Windows 11 · x64';
      const size = document.querySelector('#package-size');
      size.textContent = `· .7z · ${packageSize(selected.bytes)}`;
      size.hidden = false;
    }
    releaseLink.href = `${releaseRoot}/tag/${tag}`;
    releaseLink.hidden = false;
  } catch {
    statusElement.textContent = '暂时无法读取发布信息，请刷新后重试。';
    for (const link of platformLinks.values()) {
      link.querySelector('[data-package-status]').textContent = '下载暂不可用';
    }
  }
}

showRelease();
