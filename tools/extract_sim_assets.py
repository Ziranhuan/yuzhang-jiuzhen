from collections import deque
from pathlib import Path

from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT.parent
OUT = ROOT / "public" / "assets" / "img" / "sim"
OUT.mkdir(parents=True, exist_ok=True)


def find_source(marker: str) -> Path:
    if marker == "lll29":
        return SOURCE / "lll29.png"
    return next(SOURCE.glob(f"ChatGPT Image*{marker}.png"))


def is_bg_pixel(p):
    r, g, b, a = p
    return a and r > 198 and g > 178 and b > 168 and (max(r, g, b) - min(r, g, b) < 70)


def remove_connected_bg(im: Image.Image) -> Image.Image:
    im = im.convert("RGBA")
    px = im.load()
    w, h = im.size
    seen = set()
    q = deque()

    for x in range(w):
        for y in (0, h - 1):
            if is_bg_pixel(px[x, y]):
                q.append((x, y))
                seen.add((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if (x, y) not in seen and is_bg_pixel(px[x, y]):
                q.append((x, y))
                seen.add((x, y))

    while q:
        x, y = q.popleft()
        px[x, y] = (255, 255, 255, 0)
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in seen and is_bg_pixel(px[nx, ny]):
                seen.add((nx, ny))
                q.append((nx, ny))
    return im


def trim(im: Image.Image, pad: int = 4) -> Image.Image:
    bbox = im.getchannel("A").getbbox()
    if not bbox:
        return im
    l, t, r, b = bbox
    return im.crop((max(0, l - pad), max(0, t - pad), min(im.width, r + pad), min(im.height, b + pad)))


def crop_sprite(name: str, marker: str, box):
    src = Image.open(find_source(marker)).convert("RGBA")
    sprite = trim(remove_connected_bg(src.crop(box)))
    sprite.save(OUT / f"{name}.png")
    return name, sprite.size


def main():
    map_src = Image.open(find_source("16_14_58")).convert("RGB")
    map_src.save(OUT / "sim-map.png")

    # First small "standing front" frame for each character sheet.
    # Coordinates are deliberately tight to avoid neighboring direction frames.
    specs = {
        "bai": ("16_01_40", (95, 414, 190, 550)),
        "gu": ("16_01_40", (590, 414, 690, 552)),
        "su": ("16_01_40", (1112, 414, 1214, 552)),
        "chen": ("16_02_58", (92, 414, 202, 555)),
        "you": ("16_02_58", (555, 414, 672, 555)),
        "luo": ("lll29", (485, 420, 620, 570)),
    }
    sizes = [crop_sprite(name, marker, box) for name, (marker, box) in specs.items()]

    sprites = [OUT / f"{name}.png" for name in specs]
    imgs = [Image.open(p).convert("RGBA") for p in sprites]
    widths = [max(100, im.width + 20) for im in imgs]
    preview = Image.new("RGBA", (sum(widths), max(im.height for im in imgs) + 42), (250, 244, 232, 255))
    draw = ImageDraw.Draw(preview)
    x = 0
    for p, im, width in zip(sprites, imgs, widths):
        preview.alpha_composite(im, (x + 10, 10))
        draw.text((x + 10, im.height + 16), p.name, fill=(40, 30, 25))
        x += width
    preview.save(OUT / "_preview.png")
    print(sizes)


if __name__ == "__main__":
    main()

