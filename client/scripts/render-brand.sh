#!/bin/sh
# Regenerates the favicon, app icons and link-preview image in public/ from scripts/brand/.
# Needs Google Chrome (headless) and macOS `sips`. Run from client/: sh scripts/render-brand.sh
set -e
cd "$(dirname "$0")/.."
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
TMP="$(mktemp -d)"

shot() { # absolute source path, width, height, output
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
    --default-background-color=00000000 --window-size="$2,$3" --screenshot="$4" "file://$1" >/dev/null 2>&1
}

icon_page() { # svg, size -> html page showing the svg at exactly that size
  printf '<html><body style="margin:0"><img src="file://%s" width="%s" height="%s" style="display:block"></body></html>' \
    "$PWD/scripts/brand/$1" "$2" "$2" > "$TMP/$1-$2.html"
  echo "$TMP/$1-$2.html"
}

cp scripts/brand/icon.svg public/favicon.svg
shot "$(icon_page icon.svg 48)" 48 48 "$TMP/favicon-48.png"
sips -s format ico "$TMP/favicon-48.png" --out public/favicon.ico >/dev/null
shot "$(icon_page icon-square.svg 180)" 180 180 public/apple-touch-icon.png
shot "$(icon_page icon-square.svg 192)" 192 192 public/icon-192.png
shot "$(icon_page icon-square.svg 512)" 512 512 public/icon-512.png
shot "$PWD/scripts/brand/og-image.html" 1200 630 public/og-image.png

rm -rf "$TMP"
echo "Brand images written to public/"
