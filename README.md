# Obsidian Plugin Installer

Linux 上的 Obsidian 社区插件安装器。适合 Obsidian 内置社区商店加载失败，但 GitHub 或代理可用的场景。

提供两个入口：

- `obsidian-plugin-web`：本地网页界面，搜索并安装插件
- `obsidian-plugin`：命令行搜索、安装、查看 vault

## Install

```bash
./install.sh
```

安装位置：

```text
~/.local/bin/obsidian_plugin_core.py
~/.local/bin/obsidian-plugin
~/.local/bin/obsidian-plugin-web
~/.local/share/obsidian-plugin-installer/web/
~/.local/share/applications/obsidian-plugin-installer.desktop
```

启动 Web UI：

```bash
obsidian-plugin-web
```

## Vault Path

安装前先确认插件会写入哪个 vault：

```bash
obsidian-plugin vault
```

默认会读取 Obsidian 最近打开的 vault。检测错误或失败时，显式设置：

```bash
export OBSIDIAN_VAULT_PATH="$HOME/Documents/My Vault"
obsidian-plugin-web
```

单次命令也可以直接指定：

```bash
OBSIDIAN_VAULT_PATH="$HOME/Documents/My Vault" obsidian-plugin install dataview
```

Web UI 顶部可以直接输入路径，也可以浏览本地文件夹选择 vault；这只影响当前打开的 Web 服务会话。

插件会写入：

```text
<vault>/.obsidian/plugins/<plugin-id>/
<vault>/.obsidian/community-plugins.json
```

## Usage

搜索：

```bash
obsidian-plugin search dataview
```

安装：

```bash
obsidian-plugin install dataview
```

安装完成后重启 Obsidian，并到 `Settings -> Community plugins -> Installed plugins` 检查插件状态。

## Troubleshooting

搜索失败时，确认这个地址能访问：

```bash
curl -I -L https://raw.githubusercontent.com/obsidianmd/obsidian-releases/master/community-plugins.json
```

插件没有出现在 Obsidian 里时，检查文件结构：

```text
<vault>/.obsidian/plugins/<plugin-id>/manifest.json
<vault>/.obsidian/plugins/<plugin-id>/main.js
```

如果 Web UI 显示的 vault 不对，直接在顶部输入路径或浏览本地文件夹后应用。

## Security

社区插件是会在 Obsidian 内运行的 JavaScript。只安装你信任的插件；本工具只负责下载和放置文件，不审计插件代码。

## License

MIT
