"""LifeRPG icon: pixel-art emerald shield with a gold level-up arrow.

Drawn on a 32x32 grid, scaled with nearest-neighbour so pixels stay crisp.
Usage: python scripts/make_icon.py public
"""
import sys
from pathlib import Path
from PIL import Image

BG = (14, 17, 22)          # #0E1116 — app background
BG2 = (21, 25, 33)         # #151921 — card surface (subtle vignette ring)
OUTLINE = (6, 78, 59)      # #064E3B
SHIELD = (16, 185, 129)    # #10B981 — app accent
SHIELD_DARK = (5, 150, 105)  # #059669
SHIELD_LIGHT = (52, 211, 153)  # #34D399
GOLD = (245, 158, 11)      # #F59E0B — gold
GOLD_LIGHT = (252, 211, 77)  # #FCD34D
GOLD_DARK = (180, 83, 9)   # #B45309

N = 32


def shield_mask():
    """Shield ~18 wide x 21 tall, centred, inside the maskable safe zone."""
    mask = set()
    top, height, half = 6, 19, 9
    cx = 16  # shield spans columns cx-half .. cx+half-1
    for row in range(height):
        y = top + row
        if row < 11:
            w = half
        else:
            # taper to a point
            w = max(1, half - (row - 10))
        if row == 0:
            w = half - 1  # soften top corners
        for x in range(cx - w, cx + w):
            mask.add((x, y))
    return mask


def arrow_mask():
    """Upward arrow centred in the shield."""
    pts = set()
    cx = 16
    head_top = 10
    for i in range(5):  # arrow head rows
        y = head_top + i
        for x in range(cx - 1 - i, cx + 1 + i):
            pts.add((x, y))
    for y in range(head_top + 5, head_top + 11):  # shaft
        for x in range(cx - 2, cx + 2):
            pts.add((x, y))
    return pts


def draw(n_px):
    img = Image.new("RGB", (N, N), BG)
    px = img.load()

    # subtle surface disc behind the shield
    for y in range(N):
        for x in range(N):
            if (x - 15.5) ** 2 + (y - 16) ** 2 <= 13.5 ** 2:
                px[x, y] = BG2

    shield = shield_mask()
    arrow = arrow_mask()

    def is_edge(p, region):
        x, y = p
        return any((x + dx, y + dy) not in region for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))

    for (x, y) in shield:
        if is_edge((x, y), shield):
            px[x, y] = OUTLINE
        elif x < 16:
            px[x, y] = SHIELD_LIGHT if x == min(xx for xx, yy in shield if yy == y) + 1 else SHIELD
        else:
            px[x, y] = SHIELD_DARK

    shaft_bottom = max(y for _, y in arrow)
    for (x, y) in arrow:
        if (x + 1, y) not in arrow or y == shaft_bottom:
            px[x, y] = GOLD_DARK  # shadow on the right and bottom
        elif (x - 1, y) not in arrow or (x, y - 1) not in arrow:
            px[x, y] = GOLD_LIGHT  # light on the left and top
        else:
            px[x, y] = GOLD if x >= 16 else GOLD_LIGHT

    # sparkle (xp star) top-right
    for (x, y), c in {(25, 5): GOLD_LIGHT, (25, 4): GOLD, (25, 6): GOLD, (24, 5): GOLD, (26, 5): GOLD}.items():
        px[x, y] = c

    return img.resize((n_px, n_px), Image.NEAREST)


def main(out_dir):
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    for size, name in [(512, "icon-512.png"), (192, "icon-192.png"), (180, "apple-touch-icon.png"), (64, "favicon-64.png")]:
        # 180 and 192 aren't multiples of 32: render at 32*k then downscale smoothly
        k = max(1, -(-size // N))
        big = draw(N * k)
        img = big if big.size[0] == size else big.resize((size, size), Image.LANCZOS)
        img.save(out / name, "PNG", optimize=True)
        print(name, img.size)

    # Android "maskable": the OS crops to a circle/squircle, so keep the art
    # inside the central 80% safe zone by shrinking it onto a full-bleed background.
    art = draw(N * 16)
    inner = int(512 * 0.8)
    maskable = Image.new("RGB", (512, 512), BG)
    maskable.paste(art.resize((inner, inner), Image.NEAREST), ((512 - inner) // 2,) * 2)
    maskable.save(out / "icon-maskable-512.png", "PNG", optimize=True)
    print("icon-maskable-512.png", maskable.size)


if __name__ == "__main__":
    main(sys.argv[1])
