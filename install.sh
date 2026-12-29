#!/usr/bin/env sh
set -eu

if ! command -v spicetify >/dev/null 2>&1; then
    echo "Error: spicetify CLI not found in PATH." >&2
    exit 1
fi

USERDATA="$(spicetify path userdata)"
THEME_DIR="$USERDATA/Themes/ChromaGlass"
EXT_DIR="$USERDATA/Extensions"
REPO_RAW="https://raw.githubusercontent.com/STRXDEV-hub/ChromaGlass/main"

mkdir -p "$THEME_DIR" "$EXT_DIR"

echo "Downloading ChromaGlass files..."
for f in user.css color.ini manifest.json; do
    curl -fsSL "$REPO_RAW/$f" -o "$THEME_DIR/$f"
done
curl -fsSL "$REPO_RAW/chroma-glass.js" -o "$EXT_DIR/chroma-glass.js"

echo "Configuring Spicetify..."
spicetify config current_theme ChromaGlass color_scheme ChromaDark inject_css 1 replace_colors 1
spicetify config extensions chroma-glass.js
spicetify apply

echo "ChromaGlass installed and applied!"
