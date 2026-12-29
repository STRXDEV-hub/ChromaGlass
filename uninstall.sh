#!/usr/bin/env sh
set -eu

USERDATA="$(spicetify path userdata)"
THEME_DIR="$USERDATA/Themes/ChromaGlass"
EXT_FILE="$USERDATA/Extensions/chroma-glass.js"

spicetify config current_theme " " color_scheme " " extensions chroma-glass.js-
rm -rf "$THEME_DIR" "$EXT_FILE"
spicetify apply

echo "ChromaGlass uninstalled."
