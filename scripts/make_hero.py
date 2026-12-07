"""LifeRPG hero avatar: pixel-art bust on an 18x18 grid, transparent background.

Usage: python scripts/make_hero.py src/assets/hero.png
"""
import sys
from PIL import Image

PALETTE = {
    ".": None,
    "k": (27, 31, 39),      # outline
    "h": (124, 74, 45),     # hair
    "H": (166, 104, 60),    # hair highlight
    "s": (242, 194, 155),   # skin
    "S": (217, 154, 114),   # skin shadow
    "e": (27, 31, 39),      # eyes
    "w": (255, 255, 255),   # eye shine
    "g": (16, 185, 129),    # tunic (app emerald)
    "G": (5, 150, 105),     # tunic shadow
    "L": (52, 211, 153),    # tunic highlight
    "y": (245, 158, 11),    # gold
    "Y": (252, 211, 77),    # gold highlight
    "Z": (180, 83, 9),      # gold shadow
    "r": (225, 120, 110),   # cheeks
}

SPRITE = [
    "......kkkkkk......",
    "....kkHHhhhhkk....",
    "...kHHHhhhhhhhk...",
    "...khHhhhhhhhhk...",
    "...kggggyygggGk...",
    "...khsssssssshk...",
    "...khsesssseshk...",
    "...kSsessssesSk...",
    "...ksrssssssrsk...",
    "...kSssksskssSk...",
    "....kSsskkssSk....",
    ".....kkSSSSkk.....",
    "...kkkgGssGgkkk...",
    "..kYyyggGggGgyyZk.",
    ".kYyyygggLgggyyyZk",
    ".kyyZggLgYygggGZZk",
    ".kZkgLgggyygggGkZk",
    ".kkkgLggggggggGkkk",
]


def build():
    rows = [r.replace(" ", "") for r in SPRITE]
    for i, r in enumerate(rows):
        assert len(r) == 18, (i, len(r), r)
    img = Image.new("RGBA", (18, 18), (0, 0, 0, 0))
    px = img.load()
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            color = PALETTE[ch]
            if color:
                px[x, y] = color + (255,)
    return img


if __name__ == "__main__":
    out = sys.argv[1]
    # x12 = 216 px: crisp on retina at the 54 px display size
    build().resize((18 * 12, 18 * 12), Image.NEAREST).save(out, "PNG", optimize=True)
    print("saved", out)
