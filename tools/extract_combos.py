"""从「账房帽 + 衣服」成品搭配表中裁切 8 发型 x 3 衣服的成品图。

源图（项目根目录）：
  21_10_51 -> 深绿账房服 greenbook
  21_13_52 -> 红白直播服 redlive
  21_49    -> 蓝白酒坊服 bluewine
每张表为 4 列 x 2 行人物，发型顺序：
  短发 中分卷发 双辫 高马尾 / 丸子头 白发髻 账房小帽发型 酒坊师傅发型
通过行列投影自动定位人物格子，裁切并去背景。
"""
from pathlib import Path

from PIL import Image

from extract_sim_assets import find_source, remove_connected_bg, trim, SOURCE

OUT = Path(__file__).resolve().parents[1] / "public" / "assets" / "img" / "avatar-workshop" / "combos"
OUT.mkdir(parents=True, exist_ok=True)

HAIRS = ["short", "middle", "braid", "ponytail", "bun", "white", "clerk", "master"]
SHEETS = [
    ("accountant-clerkhat-greenbook", "21_10_51"),
    ("accountant-clerkhat-redlive", "21_13_52"),
    ("accountant-clerkhat-bluewine", "21_49"),
    ("brownband-greenbook", "22_42_14"),
    ("brownband-redlive", "_43_45"),
    ("brownband-bluewine", "_20"),
    ("hairpin-greenbook", "ChatGP47_42"),
    ("hairpin-redlive", "日 22_48_38"),
    ("hairpin-bluewine", "ChatGPT Ima"),
]


def sheet_source(marker: str) -> Path:
    direct = SOURCE / f"{marker}.png"
    if direct.exists():
        return direct
    return find_source(marker)


def bands(counts, min_len):
    """把每行/列的非背景像素计数序列切成连续区间。"""
    out = []
    start = None
    for i, c in enumerate(counts):
        if c > 0 and start is None:
            start = i
        elif c == 0 and start is not None:
            if i - start >= min_len:
                out.append((start, i))
            start = None
    if start is not None and len(counts) - start >= min_len:
        out.append((start, len(counts)))
    return out


def extract_sheet(prefix: str, marker: str):
    im = Image.open(sheet_source(marker)).convert("RGBA")
    px = im.load()
    w, h = im.size
    bg = px[0, 0]

    def fg(x, y):
        r, g, b, a = px[x, y]
        return abs(r - bg[0]) + abs(g - bg[1]) + abs(b - bg[2]) > 60

    row_counts = [sum(1 for x in range(0, w, 2) if fg(x, y)) for y in range(h)]
    row_bands = [b for b in bands(row_counts, 1) if b[1] - b[0] > h * 0.2]  # 人物行（高），排除标题/文字标签
    assert len(row_bands) == 2, f"{marker}: row bands {row_bands}"

    sizes = []
    for row_i, (y0, y1) in enumerate(row_bands):
        col_counts = [sum(1 for y in range(y0, y1, 2) if fg(x, y)) for x in range(w)]
        col_bands = [b for b in bands(col_counts, 1) if b[1] - b[0] > w * 0.05]
        assert len(col_bands) == 4, f"{marker} row{row_i}: col bands {col_bands}"
        for col_i, (x0, x1) in enumerate(col_bands):
            idx = row_i * 4 + col_i
            cell = im.crop((max(0, x0 - 2), max(0, y0 - 2), min(w, x1 + 2), min(h, y1 + 2)))
            sprite = trim(remove_connected_bg(cell))
            name = f"{prefix}-{HAIRS[idx]}"
            sprite.save(OUT / f"{name}.png")
            sizes.append((name, sprite.size))
    return sizes


def main():
    for prefix, marker in SHEETS:
        for s in extract_sheet(prefix, marker):
            print(s)


if __name__ == "__main__":
    main()
