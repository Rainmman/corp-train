"""Генерация одного фона через Codex CLI.

Склеивает prompts/base.txt и prompts/<имя>.txt, гоняет codex exec через
лончер с прокси, находит картинку в папке СВОЕЙ сессии
(~/.codex/generated_images/<session id>) и копирует её в img/raw/<имя>.png.

    py -3.10 tools\\gen-image.py wagon1 --quality medium
    py -3.10 tools\\gen-image.py final --quality high --force

Важно: stdin закрываем (DEVNULL). Иначе codex exec читает «дополнительный
ввод» из пайпа и висит после генерации, не завершаясь.
"""
import argparse
import glob
import os
import re
import shutil
import subprocess
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROMPTS = os.path.join(ROOT, 'prompts')
RAW = os.path.join(ROOT, 'img', 'raw')
GEN_DIR = os.path.join(os.path.expanduser('~'), '.codex', 'generated_images')
LAUNCHER = os.path.join(os.path.expanduser('~'), '.codex', 'launchers', 'codex-exec-proxy.cmd')

NAMES = ['start', 'map'] + ['wagon%d' % i for i in range(1, 9)] + ['final']


def read(path):
    with open(path, encoding='utf-8') as f:
        return f.read()


def build_prompt(name, quality, out):
    text = read(os.path.join(PROMPTS, 'base.txt')).strip()
    text += '\n\n' + read(os.path.join(PROMPTS, name + '.txt')).strip()
    text += (
        '\n\nTASK: use your image generation tool once, with quality %s and the '
        'widest landscape aspect ratio it accepts. Do not try to save or copy '
        'the file yourself, do not run any shell command. Just generate exactly '
        'one image and stop.' % quality
    )
    # cmd.exe безопаснее с одной строкой без двойных кавычек
    return ' '.join(text.split())


def pngs_in(session):
    if not session:
        return []
    return glob.glob(os.path.join(GEN_DIR, session, '*.png'))


def newest(paths):
    if not paths:
        return None
    paths = sorted(paths, key=os.path.getmtime)
    return paths[-1]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('name', choices=NAMES)
    ap.add_argument('--quality', default='medium', choices=['low', 'medium', 'high'])
    ap.add_argument('--force', action='store_true', help='перезаписать готовый кадр')
    args = ap.parse_args()

    os.makedirs(RAW, exist_ok=True)
    out = os.path.join(RAW, args.name + '.png')
    if os.path.exists(out) and not args.force:
        print('уже есть: %s (--force чтобы перегенерить)' % out)
        return 0

    prompt = build_prompt(args.name, args.quality, out)
    started = time.time()
    print('генерация %s (%s)…' % (args.name, args.quality))
    sys.stdout.flush()

    res = subprocess.run(
        ['cmd', '/c', LAUNCHER, prompt],
        stdin=subprocess.DEVNULL,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        timeout=2400,
        text=True,
        encoding='utf-8',
        errors='replace',
    )
    log = res.stdout or ''
    print('codex завершился за %d с, код %s' % (time.time() - started, res.returncode))

    m = re.search(r'session id:\s*([0-9a-fA-F-]{8,})', log)
    session = m.group(1) if m else None
    found = newest(pngs_in(session))

    if not found:
        print('в папке сессии %s картинки нет, беру самый свежий файл вообще' % session,
              file=sys.stderr)
        found = newest(glob.glob(os.path.join(GEN_DIR, '*', '*.png')))

    if not found:
        print('Codex не сгенерировал ничего', file=sys.stderr)
        print(log[-1200:], file=sys.stderr)
        return 1

    shutil.copy2(found, out)
    print('скопировано: %s -> %s' % (found, out))
    return 0


if __name__ == '__main__':
    sys.exit(main())
