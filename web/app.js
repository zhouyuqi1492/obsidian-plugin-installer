let plugins = [];
let selected = null;
let currentFolder = null;
let homeFolder = null;
let parentFolder = null;

const $ = id => document.getElementById(id);

function esc(s) {
  return String(s || '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2800);
}

function log(msg) {
  $('log').textContent = msg;
}

async function api(path, opts) {
  const r = await fetch(path, opts);
  const j = await r.json();
  if (!r.ok || j.error) {
    throw new Error(j.error || r.statusText);
  }
  return j;
}

function render(items) {
  $('count').textContent = `找到 ${items.length} 个结果${items.length > 500 ? '，显示前 500 个' : ''}`;
  const list = $('list');
  list.innerHTML = '';
  if (!items.length) {
    list.innerHTML = '<div class="empty">没有找到匹配插件。</div>';
    return;
  }

  items.slice(0, 500).forEach(p => {
    const div = document.createElement('div');
    div.className = 'item';
    div.dataset.id = p.id;
    const state = p.enabled ? '已启用' : (p.installed ? '已安装' : '');
    const cls = p.enabled ? 'on' : (p.installed ? 'installed' : '');
    div.innerHTML = `<div><div class="name">${esc(p.name || p.id)}</div><div class="meta">${esc(p.id)} · ${esc(p.author || 'unknown')}</div><div class="desc">${esc(p.description || '')}</div></div><div class="badge ${cls}">${state || '可安装'}</div>`;
    div.onclick = () => select(p, div);
    div.ondblclick = () => install();
    list.appendChild(div);
  });
}

function renderVault(data) {
  $('vaultPath').textContent = data.vault;
  $('vaultInput').value = data.vault;
}

function clearSelection() {
  selected = null;
  document.querySelectorAll('.item').forEach(x => x.classList.remove('active'));
  $('dName').textContent = '请选择插件';
  $('dSub').textContent = '从左侧搜索结果中选择一个插件查看详情。';
  $('dId').textContent = '-';
  $('dAuthor').textContent = '-';
  $('dRepo').textContent = '-';
  $('dDesc').textContent = '提示：安装完成后需要重启 Obsidian 才能加载新插件。';
  $('installBtn').disabled = true;
}

function select(p, el) {
  selected = p;
  document.querySelectorAll('.item').forEach(x => x.classList.remove('active'));
  if (el) {
    el.classList.add('active');
  }
  $('dName').textContent = p.name || p.id;
  $('dSub').textContent = p.installed ? '这个插件已经在本地插件目录中。' : '点击安装后会写入你的 vault 插件目录。';
  $('dId').textContent = p.id;
  $('dAuthor').textContent = p.author || '-';
  $('dRepo').textContent = p.repo || '-';
  $('dDesc').textContent = p.description || '无简介';
  $('installBtn').disabled = false;
}

async function search(refresh = false) {
  const q = $('q').value.trim();
  $('list').innerHTML = '<div class="empty"><span class="spinner"></span>正在搜索...</div>';
  $('count').textContent = '正在搜索...';
  try {
    const j = await api(`/api/search?q=${encodeURIComponent(q)}&refresh=${refresh ? 1 : 0}`);
    plugins = j.results;
    renderVault(j);
    render(plugins);
    if (refresh) {
      toast('插件列表已刷新');
    }
  } catch (e) {
    $('list').innerHTML = '<div class="empty">加载失败：' + esc(e.message) + '</div>';
    $('count').textContent = '加载失败';
    toast(e.message);
  }
}

async function loadVault() {
  try {
    renderVault(await api('/api/vault'));
  } catch (e) {
    toast(e.message);
  }
}

async function applyVault() {
  const path = $('vaultInput').value.trim();
  if (!path) {
    toast('请输入 vault 路径');
    return;
  }
  $('applyVaultBtn').disabled = true;
  try {
    renderVault(await api('/api/vault', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({path})
    }));
    clearSelection();
    log('已切换 vault: ' + $('vaultInput').value);
    toast('Vault 已切换');
    await search(false);
  } catch (e) {
    toast('Vault 切换失败：' + e.message);
  } finally {
    $('applyVaultBtn').disabled = false;
  }
}

function renderFolders(data) {
  currentFolder = data.path;
  parentFolder = data.parent;
  homeFolder = data.home;
  $('folderPath').textContent = data.path;
  $('chooseFolderBtn').textContent = data.isVault ? '选择当前 Vault' : '选择当前文件夹';
  $('folderHint').textContent = data.isVault ? '检测到 .obsidian 目录。' : '没有检测到 .obsidian 目录，也可以手动选择。';

  const list = $('folderList');
  list.innerHTML = '';
  if (!data.folders.length) {
    list.innerHTML = '<div class="empty">这个目录下没有可浏览的文件夹。</div>';
    return;
  }
  data.folders.forEach(folder => {
    const btn = document.createElement('button');
    btn.className = 'folderItem';
    btn.innerHTML = `<span>${esc(folder.name)}</span>${folder.isVault ? '<span class="folderBadge">Vault</span>' : ''}`;
    btn.onclick = () => browseFolder(folder.path);
    list.appendChild(btn);
  });
}

async function browseFolder(path) {
  $('folderList').innerHTML = '<div class="empty"><span class="spinner"></span>正在读取目录...</div>';
  try {
    const query = path ? `?path=${encodeURIComponent(path)}` : '';
    renderFolders(await api('/api/folders' + query));
  } catch (e) {
    $('folderList').innerHTML = '<div class="empty">读取失败：' + esc(e.message) + '</div>';
    toast(e.message);
  }
}

function openFolderBrowser() {
  $('folderModal').hidden = false;
  browseFolder($('vaultInput').value.trim());
}

function closeFolderBrowser() {
  $('folderModal').hidden = true;
}

function chooseCurrentFolder() {
  if (!currentFolder) {
    return;
  }
  $('vaultInput').value = currentFolder;
  closeFolderBrowser();
}

async function install() {
  if (!selected) {
    return;
  }
  if (!confirm(`安装 ${selected.name || selected.id}？\n\n安装后需要重启 Obsidian。`)) {
    return;
  }
  $('installBtn').disabled = true;
  $('installBtn').innerHTML = '<span class="spinner"></span>安装中';
  log('正在安装 ' + selected.id + ' ...');
  try {
    const j = await api('/api/install', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({id: selected.id})
    });
    log(j.output || '安装完成');
    toast('安装完成，请重启 Obsidian');
    await search(false);
  } catch (e) {
    log('安装失败：\n' + e.message);
    toast('安装失败：' + e.message);
  } finally {
    $('installBtn').innerHTML = '安装选中插件';
    $('installBtn').disabled = false;
  }
}

async function action(name) {
  try {
    const j = await api('/api/action', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({action: name})
    });
    toast(j.message);
    log(j.message);
  } catch (e) {
    toast(e.message);
  }
}

$('searchBtn').onclick = () => search(false);
$('refreshBtn').onclick = () => search(true);
$('installBtn').onclick = install;
$('applyVaultBtn').onclick = applyVault;
$('browseVaultBtn').onclick = openFolderBrowser;
$('closeFolderBtn').onclick = closeFolderBrowser;
$('chooseFolderBtn').onclick = chooseCurrentFolder;
$('homeFolderBtn').onclick = () => browseFolder(homeFolder);
$('upFolderBtn').onclick = () => parentFolder && browseFolder(parentFolder);
$('openDirBtn').onclick = () => action('openDir');
$('obsidianBtn').onclick = () => action('obsidian');
$('folderModal').addEventListener('click', e => {
  if (e.target.id === 'folderModal') {
    closeFolderBrowser();
  }
});
$('q').addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    search(false);
  }
});
$('vaultInput').addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    applyVault();
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('folderModal').hidden) {
    closeFolderBrowser();
  }
});
loadVault();
search(false);
