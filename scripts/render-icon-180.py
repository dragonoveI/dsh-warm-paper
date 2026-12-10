"""Rasterise icon.svg (64x64) to the 180x180 PNG the plugin market accepts.

The market only accepts raster tiles, so this redraws the same geometry with
Pillow's drawing primitives instead of rasterising the SVG. Scale factor is
180/64 = 2.8125; every coordinate below is the SVG coordinate times that.
"""

from pathlib import Path

from PIL import Image, ImageDraw

S = 180 / 64
OUT = Path(__file__).resolve().parent.parent / "assets" / "icon-180.png"

BG = "#1f2430"
INK = "#7c9cff"


def scaled(*values):
    return [v * S for v in values]


def stroke(draw, points, width, ink=INK):
    """A line segment with round caps, matching stroke-linecap="round"."""
    draw.line(points, fill=ink, width=int(round(width)))
    radius = width / 2
    for x, y in (points[0], points[-1]):
        draw.ellipse(
            [x - radius, y - radius, x + radius, y + radius],
            fill=ink,
        )


def main():
    image = Image.new("RGBA", (180, 180), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)

    draw.rounded_rectangle(
        scaled(2, 2, 62, 62),
        radius=14 * S,
        fill=BG,
    )

    for x1, y1, x2, y2 in ((16, 20, 38, 20), (16, 28, 32, 28), (16, 36, 28, 36)):
        stroke(draw, [(x1 * S, y1 * S), (x2 * S, y2 * S)], 2.4 * S)

    cx, cy, r = 41 * S, 39 * S, 9 * S
    ring = 3 * S
    draw.ellipse(
        [cx - r, cy - r, cx + r, cy + r],
        outline=INK,
        width=int(round(ring)),
    )

    stroke(draw, [(47.5 * S, 45.5 * S), (54 * S, 52 * S)], 3.4 * S)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    image.save(OUT)
    print(f"wrote {OUT} {image.size[0]}x{image.size[1]}")


if __name__ == "__main__":
    main()
