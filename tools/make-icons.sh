#!/usr/bin/env bash
# 로고(img/logo.svg)를 고친 뒤 앱 아이콘·파비콘·카톡 미리보기 그림을 다시 만든다.
#   bash tools/make-icons.sh
# 크롬(또는 엣지) headless 로 tools/icons.html 의 #any #mask #apple #fav #og 를 찍고, 파이썬 Pillow 로 크기를 맞춘다.
# 다 만든 뒤 index.html · manifest.json 의 ?v= 를 올려야 폰이 새 아이콘을 받는다.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$(pwd -W 2>/dev/null || pwd)"
for c in "/c/Program Files/Google/Chrome/Application/chrome.exe" "/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" \
         "$(command -v google-chrome || true)" "$(command -v chromium || true)" "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"; do
  if [ -n "$c" ] && [ -x "$c" ]; then CH="$c"; break; fi
done
[ -n "${CH:-}" ] || { echo "크롬이나 엣지를 찾지 못했어요"; exit 1; }
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
# 글자만(배경 네모 없이) — 안드로이드·아이폰 아이콘은 꽉 찬 배경 위에 이걸 앉힌다
sed -e '/<rect /d' -e '/<title>/d' -e '/<defs>/,/<\/defs>/d' -e 's/role="img" aria-label="[^"]*"/aria-hidden="true"/' img/logo.svg > img/nd.svg
shot() { # 이름 가로 세로 배율
  "$CH" --headless=new --disable-gpu --hide-scrollbars --no-first-run --user-data-dir="$TMP/prof" \
    --allow-file-access-from-files --default-background-color=00000000 --force-device-scale-factor="$4" \
    --virtual-time-budget=4000 --window-size="$2,$3" --screenshot="$TMP/$1.png" "file:///$ROOT/tools/icons.html#$1" >/dev/null 2>&1
}
shot any 512 512 2; shot mask 512 512 2; shot apple 512 512 2; shot fav 512 512 2; shot og 1200 630 1
python - "$TMP" <<'PY'
import sys
from PIL import Image
t = sys.argv[1]
def out(src, size, dst, mode='RGBA'):
    im = Image.open(f'{t}/{src}.png').convert('RGBA')
    if im.size != size: im = im.resize(size, Image.LANCZOS)
    if mode == 'RGB':
        bg = Image.new('RGB', im.size, (255, 244, 236)); bg.paste(im, mask=im.split()[3]); im = bg
    im.save(dst, optimize=True); print(dst, im.size)
out('any', (512, 512), 'img/icon-512.png')
out('any', (192, 192), 'img/icon-192.png')
out('mask', (512, 512), 'img/icon-maskable-512.png', 'RGB')
out('mask', (192, 192), 'img/icon-maskable-192.png', 'RGB')
out('apple', (180, 180), 'img/apple-touch-icon.png', 'RGB')
out('fav', (64, 64), 'img/favicon.png')
og = Image.open(f'{t}/og.png').convert('RGB')
og.save('img/og.jpg', quality=88, optimize=True, progressive=True); print('img/og.jpg', og.size)
# 앱 아이콘 길게 누르면 나오는 바로가기 그림 — 캐릭터 얼굴을 동그랗게 (오늘은 로고)
from PIL import ImageDraw
def round96(src, dst):
    im = Image.open(src).convert('RGBA').resize((96, 96), Image.LANCZOS)
    m = Image.new('L', (384, 384), 0); ImageDraw.Draw(m).ellipse((0, 0, 383, 383), fill=255)
    o = Image.new('RGBA', (96, 96), (0, 0, 0, 0)); o.paste(im, (0, 0), m.resize((96, 96), Image.LANCZOS)); o.save(dst, optimize=True); print(dst)
Image.open(f'{t}/mask.png').convert('RGB').resize((96, 96), Image.LANCZOS).save('img/sc-home.png', optimize=True); print('img/sc-home.png')
round96('img/chars/don-focus.webp', 'img/sc-pledge.png')   # 진혁(노돌콩) 집중
round96('img/chars/ra-money.webp', 'img/sc-money.png')     # 도아(노돈이) 돈냄새
round96('img/chars/ra-think.webp', 'img/sc-quote.png')     # 도아(노돈이) 생각 중
# AR 필터 — /ar 의 투명 얼굴 둘(노돌콩 대박 + 노돈이 윙크)을 어두운 동그라미 위에
S = 384; bg = Image.new('RGBA', (S, S), (0, 0, 0, 0))
m = Image.new('L', (S, S), 0); ImageDraw.Draw(m).ellipse((0, 0, S - 1, S - 1), fill=255)
bg.paste(Image.new('RGBA', (S, S), (58, 36, 22, 255)), (0, 0), m)
for f, x in (('ar/sprites/girl_wink.webp', 150), ('ar/sprites/boy_joy.webp', 14)):
    fc = Image.open(f).convert('RGBA'); fc = fc.crop(fc.getbbox()); fc.thumbnail((232, 232), Image.LANCZOS)
    bg.alpha_composite(fc, (x, (S - fc.height) // 2 + 10))
o = Image.new('RGBA', (S, S), (0, 0, 0, 0)); o.paste(bg, (0, 0), m)
o.resize((96, 96), Image.LANCZOS).save('img/sc-ar.png', optimize=True); print('img/sc-ar.png')
PY
# 파비콘 SVG = 로고 그대로, 글자만 = 배경 네모를 뺀 것(아이콘 틀이 쓴다)
cp img/logo.svg img/favicon.svg
echo "끝 — index.html · manifest.json 의 ?v= 를 올리세요"
