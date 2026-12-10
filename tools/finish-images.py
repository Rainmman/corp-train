"""Приводит img/raw/*.png к контракту: 1920x1080 JPEG, до 400 КБ.

Центральный кроп до 16:9, масштабирование LANCZOS, подбор качества.
    py -3.10 tools\\finish-images.py
    py -3.10 tools\\finish-images.py wagon3 wagon7
"""
import os
import sys
from PIL import Image

W, H = 1920, 1080
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'img', 'raw')
IMG = os.path.join(ROOT, 'img')
NAMES = ['start', 'map'] + ['wagon%d' % i for i in range(1, 9)] + ['final']


def fit(im):
    tw, th = W, H
    src_ratio = im.width / im.height
    dst_ratio = tw / th
    if src_ratio > dst_ratio:
        new_h = im.height
        new_w = int(round(new_h * dst_ratio))
    else:
        new_w = im.width
        new_h = int(round(new_w / dst_ratio))
    left = (im.width - new_w) // 2
    top = (im.height - new_h) // 2
    im = im.crop((left, top, left + new_w, top + new_h))
    return im.resize((tw, th), Image.LANCZOS)


def main():
    names = sys.argv[1:] or NAMES
    total = 0
    for name in names:
        src = os.path.join(RAW, name + '.png')
        if not os.path.exists(src):
            print('%-8s пропуск: нет %s' % (name, src))
            continue
        im = Image.open(src).convert('RGB')
        im = fit(im)
        dst = os.path.join(IMG, name + '.jpg')
        q = 88
        while q >= 45:
            im.save(dst, 'JPEG', quality=q, optimize=True, progressive=True)
            size = os.path.getsize(dst)
            if size <= 385 * 1024:
                break
            q -= 5
        total += os.path.getsize(dst)
        print('%-8s %4dx%d  %4d KB  q=%d' % (name, W, H, size // 1024, q))
    print('img/: %.2f МБ' % (total / 1048576.0))


if __name__ == '__main__':
    main()
