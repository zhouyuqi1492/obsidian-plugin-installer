#!/usr/bin/env bash
set -euo pipefail

prefix="${PREFIX:-$HOME/.local}"
bindir="$prefix/bin"
sharedir="$prefix/share/obsidian-plugin-installer"
desktopdir="$HOME/.local/share/applications"

mkdir -p "$bindir" "$desktopdir" "$sharedir/web"
install -m 644 "bin/obsidian_plugin_core.py" "$bindir/obsidian_plugin_core.py"
install -m 755 "bin/obsidian-plugin" "$bindir/obsidian-plugin"
install -m 755 "bin/obsidian-plugin-web" "$bindir/obsidian-plugin-web"
install -m 644 web/index.html "$sharedir/web/index.html"
install -m 644 web/app.css "$sharedir/web/app.css"
install -m 644 web/app.js "$sharedir/web/app.js"

# Install a desktop launcher. Prefer an existing Obsidian icon if available.
icon="obsidian"
for candidate in \
  "$HOME/.local/share/icons/hicolor/512x512/apps/obsidian.png" \
  "/usr/share/icons/hicolor/512x512/apps/obsidian.png"; do
  if [ -f "$candidate" ]; then
    icon="$candidate"
    break
  fi
done

sed "s|^Exec=.*|Exec=$bindir/obsidian-plugin-web|; s|^Icon=.*|Icon=$icon|" \
  packaging/obsidian-plugin-installer.desktop \
  > "$desktopdir/obsidian-plugin-installer.desktop"
chmod 644 "$desktopdir/obsidian-plugin-installer.desktop"

if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "$desktopdir" 2>/dev/null || true
fi

cat <<MSG
Installed Obsidian Plugin Installer.

Commands:
  $bindir/obsidian-plugin vault
  $bindir/obsidian-plugin search dataview
  $bindir/obsidian-plugin install dataview
  $bindir/obsidian-plugin-web

Web assets:
  $sharedir/web

Vault:
  Set OBSIDIAN_VAULT_PATH=/path/to/vault if auto-detection picks the wrong vault.

Desktop launcher:
  $desktopdir/obsidian-plugin-installer.desktop
MSG
