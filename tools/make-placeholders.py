"""Подложки-заглушки для фонов: тёмный тёплый градиент со светом и виньеткой.

Нужны, чтобы сайт был полностью рабочим до генерации настоящих кадров.
Запуск: py -3.10 tools\\make-placeholders.py
"""
import os
import random
from PIL import Image, ImageDraw, ImageFilter

W, H = 1920, 1080
ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, '..', 'img')

# имя -> (цвет неба сверху, цвет низа, цвет свечения, яркость свечения)
SCENES = {
    'start': ((46, 30, 17), (16, 12, 9), (255, 196, 112), 0.55),
    'map': ((52, 33, 18), (14, 10, 8), (255, 176, 92), 0.50),
    'final': ((38, 24, 14), (10, 8, 7), (255, 208, 130), 0.45),
}
TINTS = [
    ((58, 32, 22), (16, 11, 9), (255, 186, 110), 0.52),
    ((30, 42, 30), (13, 12, 10), (250, 198, 118), 0.48),
    ((38, 38, 52), (13, 11, 11), (250, 200, 130), 0.50),
    ((56, 40, 24), (16, 12, 9), (255, 190, 104), 0.50),
    ((48, 26, 20), (14, 10, 9), (255, 178, 96), 0.48),
    ((46, 46, 46), (13, 12, 11), (248, 206, 142), 0.44),
    ((26, 24, 24), (10, 9, 9), (240, 200, 140), 0.42),
    ((28, 38, 34), (12, 11, 10), (255, 208, 132), 0.52),
]
for i, tint in enumerate(TINTS):
    SCENES['wagon%d' % (i + 1)] = tint


def base_gradient(top, bottom):
    strip = Image.new('RGB', (1, H))
    px = strip.load()
    for y in range(H):
        t = (y / (H - 1)) ** 0.85
        px[0, y] = tuple(int(top[c] + (bottom[c] - top[c]) * t) for c in range(3))
    return strip.resize((W, H))


def glow(color, strength, cx, cy, rx, ry):
    layer = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(layer)
    d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=255)
    layer = layer.filter(ImageFilter.GaussianBlur(radius=180))
    tint = Image.new('RGB', (W, H), color)
    return layer, tint, strength


def vignette(amount=0.72):
    small = Image.new('L', (96, 54), 0)
    px = small.load()
    for y in range(54):
        for x in range(96):
            dx = (x / 95 - 0.5) * 2
            dy = (y / 53 - 0.5) * 2
            r = min(1.0, (dx * dx + dy * dy) ** 0.5)
            px[x, y] = int(255 * amount * max(0.0, r ** 1.6))
    return small.resize((W, H), Image.BICUBIC)


def noise(amount=6):
    small = Image.new('L', (W // 3, H // 3))
    px = small.load()
    rnd = random.Random(7)
    for y in range(H // 3):
        for x in range(W // 3):
            px[x, y] = 128 + rnd.randint(-amount, amount) * 3
    return small.resize((W, H), Image.BICUBIC)


def build(spec):
    top, bottom, glow_color, strength = spec
    im = base_gradient(top, bottom)

    mask, tint, s = glow(glow_color, strength, W // 2, int(H * 0.32), int(W * 0.55), int(H * 0.45))
    im = Image.composite(Image.blend(im, tint, s), im, mask)

    # второй, низкий источник света — «костёр» у нижней кромки
    mask2, tint2, s2 = glow(glow_color, 0.22, int(W * 0.18), int(H * 0.92), int(W * 0.4), int(H * 0.16))
    im = Image.composite(Image.blend(im, tint2, s2), im, mask2)

    # нижняя четверть темнее: туда ляжет текст ведущего
    shade = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(shade)
    for y in range(int(H * 0.6), H):
        a = int(200 * ((y - H * 0.6) / (H * 0.4)) ** 1.4)
        d.line([(0, y), (W, y)], fill=a)
    im = Image.composite(Image.new('RGB', (W, H), (12, 9, 7)), im, shade.filter(ImageFilter.GaussianBlur(40)))

    im = Image.composite(Image.new('RGB', (W, H), (0, 0, 0)), im, vignette())

    n = noise().convert('RGB')
    im = Image.blend(im, Image.blend(im, n, 0.5), 0.16)

    return im


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, spec in SCENES.items():
        im = build(spec)
        path = os.path.join(OUT, name + '.jpg')
        q = 82
        while q > 40:
            im.save(path, 'JPEG', quality=q, optimize=True, progressive=True)
            if os.path.getsize(path) <= 400 * 1024:
                break
            q -= 6
        print('%-12s %6d KB  q=%d' % (name, os.path.getsize(path) // 1024, q))


if __name__ == '__main__':
    main()
