#!/usr/bin/env python3
import json
import os
import shutil
import sys
import urllib.request
from dataclasses import dataclass
from pathlib import Path

PLUGIN_LIST_URL = 'https://raw.githubusercontent.com/obsidianmd/obsidian-releases/master/community-plugins.json'
CACHE = Path.home() / '.cache' / 'obsidian-community-plugins.json'
USER_AGENT = 'obsidian-plugin-installer/1.0'


@dataclass(frozen=True)
class VaultInfo:
    path: Path
    source: str


def _obsidian_config_paths():
    return [
        Path.home() / '.config' / 'obsidian' / 'obsidian.json',
        Path.home() / '.var' / 'app' / 'md.obsidian.Obsidian' / 'config' / 'obsidian' / 'obsidian.json',
        Path.home() / 'snap' / 'obsidian' / 'current' / '.config' / 'obsidian' / 'obsidian.json',
    ]


def resolve_vault_info():
    env = os.environ.get('OBSIDIAN_VAULT_PATH')
    if env:
        return VaultInfo(Path(env).expanduser(), 'OBSIDIAN_VAULT_PATH')

    for cfg in _obsidian_config_paths():
        try:
            data = json.loads(cfg.read_text(encoding='utf-8'))
            vaults = data.get('vaults', {})
            open_vaults = [v for v in vaults.values() if v.get('open') and v.get('path')]
            candidates = open_vaults or [v for v in vaults.values() if v.get('path')]
            if candidates:
                candidates.sort(key=lambda v: v.get('ts', 0), reverse=True)
                path = Path(candidates[0]['path']).expanduser()
                if path.exists():
                    return VaultInfo(path, str(cfg))
        except Exception:
            continue

    for path in (Path.home() / 'Documents' / 'Obsidian Vault', Path.home() / 'Obsidian Vault'):
        if path.exists():
            return VaultInfo(path, 'fallback')

    raise RuntimeError('Could not determine vault path. Set OBSIDIAN_VAULT_PATH=/path/to/your/vault')


def resolve_vault():
    return resolve_vault_info().path


def fetch_bytes(url, timeout=60):
    req = urllib.request.Request(url, headers={'User-Agent': USER_AGENT})
    with urllib.request.urlopen(req, timeout=timeout) as response:
        return response.read()


def fetch_text(url, timeout=60):
    return fetch_bytes(url, timeout).decode('utf-8', 'replace')


def load_plugin_list(force=False):
    CACHE.parent.mkdir(parents=True, exist_ok=True)
    try:
        if force or not CACHE.exists():
            data = fetch_text(PLUGIN_LIST_URL)
            CACHE.write_text(data, encoding='utf-8')
        else:
            data = CACHE.read_text(encoding='utf-8')
    except Exception as exc:
        if CACHE.exists():
            print(f'网络获取插件列表失败，使用本地缓存: {CACHE}', file=sys.stderr)
            data = CACHE.read_text(encoding='utf-8')
        else:
            raise RuntimeError(f'无法获取插件列表: {exc}')
    return json.loads(data)


def plugin_haystack(plugin):
    return ' '.join(str(plugin.get(k, '')) for k in ['id', 'name', 'author', 'description', 'repo']).lower()


def find_plugins(query, force=False):
    q = (query or '').lower().strip()
    return [plugin for plugin in load_plugin_list(force) if not q or q in plugin_haystack(plugin)]


def get_plugin(plugin_id):
    items = load_plugin_list()
    for plugin in items:
        if plugin.get('id') == plugin_id or plugin.get('name', '').lower() == plugin_id.lower():
            return plugin

    matches = find_plugins(plugin_id)
    if len(matches) == 1:
        return matches[0]
    if matches:
        lines = ['找到多个匹配，请使用精确 id：']
        lines.extend(f"  {p.get('id'):35} {p.get('name')}  repo={p.get('repo')}" for p in matches[:20])
        raise RuntimeError('\n'.join(lines))
    raise RuntimeError(f'找不到插件: {plugin_id}')


def download_asset(repo, asset):
    urls = [
        f'https://github.com/{repo}/releases/latest/download/{asset}',
        f'https://ghproxy.net/https://github.com/{repo}/releases/latest/download/{asset}',
    ]
    last_err = None
    for url in urls:
        try:
            return fetch_bytes(url, timeout=120)
        except Exception as exc:
            last_err = exc
    raise RuntimeError(f'下载 {asset} 失败: {last_err}')


def enabled_plugins(vault):
    path = vault / '.obsidian' / 'community-plugins.json'
    if not path.exists():
        return set()
    try:
        return set(json.loads(path.read_text(encoding='utf-8')))
    except Exception:
        return set()


def is_installed(vault, plugin_id):
    return (vault / '.obsidian' / 'plugins' / plugin_id / 'manifest.json').exists()


def search_plugins(query='', vault=None, force=False):
    vault = vault or resolve_vault()
    enabled = enabled_plugins(vault)
    results = []
    for plugin in find_plugins(query, force):
        item = dict(plugin)
        plugin_id = item.get('id', '')
        item['installed'] = is_installed(vault, plugin_id)
        item['enabled'] = plugin_id in enabled
        results.append(item)
    return results


def enable_plugin(vault, plugin_id):
    path = vault / '.obsidian' / 'community-plugins.json'
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists():
        try:
            plugin_ids = json.loads(path.read_text(encoding='utf-8'))
        except Exception:
            plugin_ids = []
    else:
        plugin_ids = []
    if plugin_id not in plugin_ids:
        plugin_ids.append(plugin_id)
    path.write_text(json.dumps(plugin_ids, ensure_ascii=False, indent=2), encoding='utf-8')


def _normalize_manifest_id(vault, dest, fallback_id):
    manifest = json.loads((dest / 'manifest.json').read_text(encoding='utf-8'))
    actual_id = manifest.get('id', fallback_id)
    if actual_id == fallback_id:
        return actual_id, dest

    new_dest = vault / '.obsidian' / 'plugins' / actual_id
    if new_dest == dest:
        return actual_id, dest
    if new_dest.exists():
        for child in dest.iterdir():
            shutil.move(str(child), str(new_dest / child.name))
        dest.rmdir()
    else:
        dest.rename(new_dest)
    return actual_id, new_dest


def install_plugin(plugin_id, vault=None):
    vault = vault or resolve_vault()
    plugin = get_plugin(plugin_id)
    pid = plugin['id']
    repo = plugin['repo']
    dest = vault / '.obsidian' / 'plugins' / pid
    dest.mkdir(parents=True, exist_ok=True)

    lines = [
        f'安装插件: {plugin.get("name")}',
        f'id: {pid}',
        f'repo: {repo}',
    ]

    for asset in ['manifest.json', 'main.js', 'styles.css']:
        try:
            data = download_asset(repo, asset)
        except Exception:
            if asset == 'styles.css':
                lines.append(f'可选文件不存在或下载失败，跳过: {asset}')
                continue
            raise
        (dest / asset).write_bytes(data)
        lines.append(f'写入: {dest / asset} ({len(data)} bytes)')

    pid, dest = _normalize_manifest_id(vault, dest, pid)
    enable_plugin(vault, pid)
    lines.extend(['已启用。请重启 Obsidian。', f'插件目录: {dest}'])
    return {'plugin': plugin, 'id': pid, 'dest': dest, 'output': '\n'.join(lines)}
