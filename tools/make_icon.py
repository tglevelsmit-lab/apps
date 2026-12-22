"""Generates Expo icon assets for an app.

usage: python3 make_icon.py <assets_dir> <bg_hex> <glyph> [glyph_hex]
Draws a white document card with the glyph, on a solid background.
Writes icon.png (1024), android-icon-foreground.png, android-icon-monochrome.png,
splash-icon.png and favicon.png.
"""
import sys
from PIL import Image, ImageDraw, ImageFont

out, bg, glyph = sys.argv[1], sys.argv[2], sys.argv[3]
fg = sys.argv[4] if len(sys.argv) > 4 else bg
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
S = 4  # supersample factor


def hexrgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def card(size, scale, paper, ink, transparent_bg, bgcol):
    W = size * S
    img = Image.new('RGBA', (W, W), (0, 0, 0, 0) if transparent_bg else bgcol + (255,))
    d = ImageDraw.Draw(img)
    cw, ch = W * 0.50 * scale, W * 0.62 * scale
    x0, y0 = (W - cw) / 2, (W - ch) / 2
    r = W * 0.05 * scale
    fold = cw * 0.26
    d.rounded_rectangle([x0, y0, x0 + cw, y0 + ch], radius=r, fill=paper)
    # folded corner
    d.polygon([(x0 + cw - fold, y0), (x0 + cw, y0), (x0 + cw, y0 + fold)], fill=bgcol + (255,) if not transparent_bg else (0, 0, 0, 0))
    d.polygon([(x0 + cw - fold, y0), (x0 + cw - fold, y0 + fold), (x0 + cw, y0 + fold)], fill=tuple(int(c * 0.85) for c in paper[:3]) + (255,))
    # glyph ("MIC" draws a microphone shape instead of text)
    if glyph == 'MIC':
        cx, cy = x0 + cw / 2, y0 + ch * 0.36
        mw, mh = cw * 0.20, ch * 0.30
        d.rounded_rectangle([cx - mw / 2, cy - mh / 2 - ch * 0.03, cx + mw / 2, cy + mh / 2 - ch * 0.03], radius=mw / 2, fill=ink)
        aw = cw * 0.34
        lw_ = max(2, int(cw * 0.045))
        d.arc([cx - aw / 2, cy - mh / 2, cx + aw / 2, cy + mh / 2 + ch * 0.02], start=0, end=180, fill=ink, width=lw_)
        d.line([cx, cy + mh / 2 + ch * 0.02, cx, cy + mh / 2 + ch * 0.08], fill=ink, width=lw_)
        d.line([cx - cw * 0.09, cy + mh / 2 + ch * 0.08, cx + cw * 0.09, cy + mh / 2 + ch * 0.08], fill=ink, width=lw_)
        glyph_drawn = True
    else:
        glyph_drawn = False
    f = ImageFont.truetype(FONT, int(ch * 0.42))
    if not glyph_drawn:
        bb = d.textbbox((0, 0), glyph, font=f)
        tw, th = bb[2] - bb[0], bb[3] - bb[1]
        d.text((x0 + (cw - tw) / 2 - bb[0], y0 + ch * 0.36 - th / 2 - bb[1]), glyph, font=f, fill=ink)
    # text lines
    lw = cw * 0.62
    for i, k in enumerate((0.70, 0.80)):
        yy = y0 + ch * k
        w = lw if i == 0 else lw * 0.65
        d.rounded_rectangle([x0 + (cw - lw) / 2, yy, x0 + (cw - lw) / 2 + w, yy + ch * 0.045], radius=ch * 0.02, fill=ink)
    return img.resize((size, size), Image.LANCZOS)


b = hexrgb(bg)
ink = hexrgb(fg) + (255,)
white = (255, 255, 255, 255)
card(1024, 1.0, white, ink, False, b).convert('RGB').save(f'{out}/icon.png')
# Adaptive foreground: keep inside the 66% safe zone.
card(1024, 0.72, white, ink, True, b).save(f'{out}/android-icon-foreground.png')
mono = card(1024, 0.72, white, (0, 0, 0, 255), True, b)
# monochrome: white shape only (alpha matters)
px = mono.load()
for y in range(mono.height):
    for x in range(mono.width):
        r_, g_, b_, a = px[x, y]
        px[x, y] = (255, 255, 255, a if r_ > 128 else 0)
mono.save(f'{out}/android-icon-monochrome.png')
card(1024, 0.9, white, ink, True, b).save(f'{out}/splash-icon.png')
card(48, 1.0, white, ink, False, b).convert('RGB').save(f'{out}/favicon.png')
print('icons written to', out)
