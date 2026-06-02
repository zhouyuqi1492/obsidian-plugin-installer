# Obsidian Plugin Installer

A small Linux-friendly installer for Obsidian community plugins.

It was built for cases where Obsidian itself can edit notes normally, but the built-in `Settings → Community plugins → Browse` page fails to load, often because Electron/Obsidian does not cooperate with a local proxy, VPN, or mainland China network conditions.

The tool bypasses Obsidian's in-app plugin browser:

- fetches the official community plugin index from `obsidianmd/obsidian-releases`
- searches plugins locally
- downloads plugin release assets from GitHub
- writes them into your vault's `.obsidian/plugins/<plugin-id>/`
- enables the plugin by updating `.obsidian/community-plugins.json`
- provides both a CLI and a clean local web UI

## Screens / UI

Run:

```bash
obsidian-plugin-web
```

It starts a local server on `127.0.0.1` and opens a browser UI where you can search and install plugins.

## Requirements

- Linux desktop
- Python 3.8+
- `xdg-open` for opening folders/browser from the UI
- network access to GitHub or a working proxy/VPN
- an Obsidian vault with a `.obsidian` directory

No Python package installation is required; the project uses only the Python standard library.

## Install

Clone or download this repo, then run:

```bash
./install.sh
```

This installs:

```text
~/.local/bin/obsidian-plugin
~/.local/bin/obsidian-plugin-web
~/.local/share/applications/obsidian-plugin-installer.desktop
```

After installation, launch from your application menu:

```text
Obsidian 插件安装器
```

or run:

```bash
obsidian-plugin-web
```

## Vault path

By default the scripts try to detect your most recently opened Obsidian vault from Obsidian's app config. If auto-detection fails, set `OBSIDIAN_VAULT_PATH`:

```bash
export OBSIDIAN_VAULT_PATH="$HOME/Documents/My Vault"
obsidian-plugin-web
```

or for one command:

```bash
OBSIDIAN_VAULT_PATH="$HOME/Documents/My Vault" obsidian-plugin install dataview
```

## CLI usage

Search plugins:

```bash
obsidian-plugin search dataview
obsidian-plugin search calendar
obsidian-plugin search tasks
```

Install by plugin id:

```bash
obsidian-plugin install dataview
obsidian-plugin install calendar
```

After installing, restart Obsidian and enable/verify the plugin in:

```text
Settings → Community plugins → Installed plugins
```

## Web UI usage

```bash
obsidian-plugin-web
```

Features:

- search community plugins
- view plugin id, author, repo, and description
- install selected plugin
- open the vault plugin directory
- start Obsidian via `~/.local/bin/obsidian` if present

## How installation works

For a selected plugin id, the CLI:

1. reads the official plugin index:
   `https://raw.githubusercontent.com/obsidianmd/obsidian-releases/master/community-plugins.json`
2. finds the plugin's GitHub repo
3. downloads release assets:
   - `manifest.json`
   - `main.js`
   - optional `styles.css`
4. writes them into:
   `<vault>/.obsidian/plugins/<plugin-id>/`
5. adds the plugin id to:
   `<vault>/.obsidian/community-plugins.json`

It also tries a GitHub proxy fallback for release assets:

```text
https://ghproxy.net/https://github.com/<repo>/releases/latest/download/<asset>
```

## Troubleshooting

### Obsidian's Browse page still fails

That is okay. This project does not depend on Obsidian's Browse page. Use the web UI or CLI to install plugins, then restart Obsidian.

### Search fails

Check whether this URL is reachable:

```bash
curl -I -L https://raw.githubusercontent.com/obsidianmd/obsidian-releases/master/community-plugins.json
```

If you use Clash/Clash Verge/mihomo, try launching the UI from a terminal that has proxy variables set, or enable Global/TUN mode.

### Plugin does not show up in Obsidian

Check layout:

```text
<vault>/.obsidian/plugins/<plugin-id>/manifest.json
<vault>/.obsidian/plugins/<plugin-id>/main.js
```

Plugin files placed directly under `.obsidian/plugins/` will not be recognized.

Also check that `<plugin-id>` appears in:

```text
<vault>/.obsidian/community-plugins.json
```

Then fully quit and restart Obsidian.

## Security note

Obsidian community plugins are JavaScript code that runs inside Obsidian. Only install plugins you trust. This tool automates download and placement; it does not audit plugin code.

## Project layout

```text
.
├── bin/
│   ├── obsidian-plugin       # CLI search/install helper
│   └── obsidian-plugin-web   # local browser UI
├── packaging/
│   └── obsidian-plugin-installer.desktop
├── install.sh
├── LICENSE
└── README.md
```

## License

MIT
