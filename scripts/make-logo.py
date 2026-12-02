"""Draws the Sokoni logo and every app icon from it.

Run from the project folder:   python scripts/make-logo.py
Needs Pillow (pip install pillow). Writes into assets/images/.

The mark: a white shopping bag with a green "S" on a rounded green tile.
Everything is drawn 4x larger and then scaled down, for smooth edges.
"""
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / 'assets' / 'images'

GREEN_TOP = (16, 185, 129)     # #10B981
GREEN_BOTTOM = (4, 120, 87)    # #047857  (also the colour of the "S")
WHITE = (255, 255, 255)
SS = 4                          # supersampling factor


def gradient(size):
    """A square filled with the green, lighter at the top."""
    img = Image.new('RGB', (size, size))
    px = img.load()
    for y in range(size):
        t = y / (size - 1)
        row = tuple(round(a + (b - a) * t) for a, b in zip(GREEN_TOP, GREEN_BOTTOM))
        for x in range(size):
            px[x, y] = row
    return img


def rounded_mask(size, radius_ratio=0.225):
    """A rounded-square ("squircle"-like) cut-out, the shape of an app tile."""
    mask = Image.new('L', (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, size - 1, size - 1], radius=round(size * radius_ratio), fill=255)
    return mask


def draw_bag(draw, size, cx, cy, scale, bag_colour, s_colour):
    """The shopping bag with its "S". (cx, cy) is the centre of the whole symbol;
    scale is the symbol's height as a share of `size`."""
    h = size * scale                      # total height: handle + bag body
    body_w = h * 0.76
    body_h = h * 0.74
    body_top = cy - h / 2 + h * 0.26
    left = cx - body_w / 2
    right = cx + body_w / 2
    bottom = body_top + body_h

    # Handle: a thick arch above the bag
    stroke = h * 0.09
    handle_w = body_w * 0.52
    handle_box = [cx - handle_w / 2, cy - h / 2, cx + handle_w / 2, cy - h / 2 + h * 0.46]
    draw.arc(handle_box, start=180, end=360, fill=bag_colour, width=round(stroke))

    # Bag body: slightly rounded rectangle
    draw.rounded_rectangle([left, body_top, right, bottom], radius=round(h * 0.12), fill=bag_colour)

    # The "S": two arcs stacked on top of each other, with rounded ends
    if s_colour is None:
        return
    s_w = h * 0.1                         # thickness of the letter
    r = body_h * 0.165                    # radius of each half of the S
    s_cx = cx
    s_cy = body_top + body_h * 0.5
    top = [s_cx - r, s_cy - 2 * r, s_cx + r, s_cy]
    low = [s_cx - r, s_cy, s_cx + r, s_cy + 2 * r]
    # Pillow draws arcs clockwise from `start` to `end` (0 = 3 o'clock).
    # The arc's stroke grows inwards, so enlarge the boxes by half the width.
    grow = s_w / 2
    top_box = [top[0] - grow, top[1] - grow, top[2] + grow, top[3] + grow]
    low_box = [low[0] - grow, low[1] - grow, low[2] + grow, low[3] + grow]
    draw.arc(top_box, start=90, end=330, fill=s_colour, width=round(s_w))
    draw.arc(low_box, start=270, end=510, fill=s_colour, width=round(s_w))

    # Round caps at the two open ends of the S (and where the halves meet)
    import math

    def cap(center, angle_deg):
        x = center[0] + r * math.cos(math.radians(angle_deg))
        y = center[1] + r * math.sin(math.radians(angle_deg))
        draw.ellipse([x - s_w / 2, y - s_w / 2, x + s_w / 2, y + s_w / 2], fill=s_colour)

    cap((s_cx, s_cy - r), 330)            # top end
    cap((s_cx, s_cy + r), 150)            # bottom end


def tile(size, full_bleed=False, scale=0.56):
    """The green tile with the white bag and green S."""
    big = size * SS
    img = gradient(big).convert('RGBA')
    draw_bag(ImageDraw.Draw(img), big, big / 2, big * 0.53, scale, WHITE, GREEN_BOTTOM)
    if not full_bleed:
        img.putalpha(rounded_mask(big))
    return img.resize((size, size), Image.LANCZOS)


def symbol_only(size, colour, with_s=True, scale=0.5, s_colour=None):
    """Just the bag on a transparent background (for Android's adaptive and monochrome icons)."""
    big = size * SS
    img = Image.new('RGBA', (big, big), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    draw_bag(draw, big, big / 2, big * 0.53, scale, colour, None)
    if with_s:
        # Cut the S out of the bag (transparent), so it shows whatever is behind
        cut = Image.new('RGBA', (big, big), (0, 0, 0, 0))
        draw_bag(ImageDraw.Draw(cut), big, big / 2, big * 0.53, scale, (0, 0, 0, 0), s_colour or (255, 0, 255, 255))
        mask = Image.new('L', (big, big), 0)
        mask.paste(255, mask=cut.split()[3])
        alpha = img.split()[3]
        alpha = Image.composite(Image.new('L', (big, big), 0), alpha, mask)
        img.putalpha(alpha)
    return img.resize((size, size), Image.LANCZOS)


def main():
    OUT.mkdir(parents=True, exist_ok=True)

    # In-app logo (rounded tile, transparent corners)
    tile(512).save(OUT / 'sokoni-mark.png')
    # App icon: iOS and the stores round the corners themselves, so fill the square
    # (no transparency: the App Store rejects icons with an alpha channel)
    tile(1024, full_bleed=True).convert('RGB').save(OUT / 'icon.png')
    # Splash screen: the rounded tile on a white background
    tile(512).save(OUT / 'splash-icon.png')
    # Browser tab icon
    tile(48 * 4).resize((48, 48), Image.LANCZOS).save(OUT / 'favicon.png')

    # Android adaptive icon: background (green) + foreground (white bag with green S)
    # The visible area is the middle ~66%, so the bag stays small and centred.
    gradient(1024).save(OUT / 'android-icon-background.png')
    fg = Image.new('RGBA', (1024 * SS, 1024 * SS), (0, 0, 0, 0))
    draw_bag(ImageDraw.Draw(fg), 1024 * SS, 1024 * SS / 2, 1024 * SS * 0.52, 0.36, WHITE, GREEN_BOTTOM)
    fg.resize((1024, 1024), Image.LANCZOS).save(OUT / 'android-icon-foreground.png')
    # Android themed (monochrome) icon: one colour, the S cut out
    symbol_only(1024, WHITE, scale=0.36).save(OUT / 'android-icon-monochrome.png')

    print('Logo and icons written to', OUT)


if __name__ == '__main__':
    main()
