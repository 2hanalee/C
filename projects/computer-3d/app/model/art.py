"""키 글자, 스티커, 기판 무늬를 그림으로 만든다. 상표는 모두 가상의 것이다."""
import json, random, subprocess, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = Path(__file__).parent
OUT = HERE.parent / 'src/assets'
FONTS = HERE.parent / 'node_modules/pretendard/dist/public/static'
font = lambda size, weight='SemiBold': ImageFont.truetype(str(FONTS / f'Pretendard-{weight}.otf'), size)

rows = json.loads(subprocess.check_output(
    ['node', '--input-type=module', '-e',
     "import('./src/layout.js').then(m=>console.log(JSON.stringify(m.ROWS)))"], cwd=HERE.parent))

CELL = 144


def keycaps():
    img = Image.new('RGB', (14 * CELL, 5 * CELL), '#17181a')
    d = ImageDraw.Draw(img)
    ink, soft = '#f1f1ee', '#c9ccd0'
    for r, row in enumerate(rows):
        u = 0
        for k in row:
            x, y, w = u * CELL, r * CELL, k['w'] * CELL
            if 'label' in k:
                d.text((x + w / 2, y + CELL * .47), k['label'], ink, font(34 if len(k['label']) > 1 else 50), 'mm')
            elif k.get('ko'):
                d.text((x + 50, y + 48), k['shift'], ink, font(46), 'mm')
                d.text((x + CELL - 48, y + CELL - 54), k['ko'], ink, font(46), 'mm')
                if k['koShift'] != k['ko']:
                    d.text((x + CELL - 46, y + 44), k['koShift'], soft, font(30), 'mm')
            else:
                d.text((x + w / 2, y + 44), k['shift'], ink, font(38), 'mm')
                d.text((x + w / 2, y + CELL - 56), k['en'], ink, font(44), 'mm')
            u += k['w']
    img.save(OUT / 'keycaps.webp', quality=90)


# 스티커 한 장에 모은 글자들: 이름 -> (x, y, w, h), 1024 기준
DECALS = {
    'brand': (0, 0, 400, 100), 'badge': (420, 0, 200, 200), 'psu': (0, 220, 500, 300),
    'gpu': (0, 540, 600, 120), 'ports': (640, 0, 380, 100), 'disc': (640, 120, 380, 70),
    'ssd': (520, 220, 480, 130), 'fan': (640, 540, 200, 200), 'power': (860, 540, 110, 110),
    'model': (0, 680, 600, 70), 'chip': (520, 370, 160, 160), 'leds': (0, 770, 480, 60),
}


def decals():
    img = Image.new('RGBA', (1024, 1024), (255, 255, 255, 0))
    d = ImageDraw.Draw(img)
    white, grey = (236, 238, 240, 255), (170, 175, 180, 255)
    d.text((200, 50), '한글자', white, font(76, 'Bold'), 'mm')
    x, y, w, h = DECALS['badge']
    d.rounded_rectangle((x + 4, y + 4, x + w - 4, y + h - 4), 16, '#1c4fa3')
    d.rectangle((x + 4, y + 128, x + w - 4, y + 160), fill='#d8dde4')
    d.text((x + w / 2, y + 66), '글', '#ffffff', font(92, 'Bold'), 'mm')
    d.text((x + w / 2, y + 144), 'PROCESSOR', '#16325f', font(25, 'Bold'), 'mm')
    x, y, w, h = DECALS['psu']
    d.rectangle((x, y, x + w - 1, y + h - 1), fill='#e4e5e2')
    d.rectangle((x, y, x + w - 1, y + 62), fill='#1b1d20')
    d.text((x + 20, y + 31), '전원 장치  500W', '#ffffff', font(34, 'Bold'), 'lm')
    for i, (a, b) in enumerate([('입력', 'AC 220V  60Hz'), ('+12V', '38A'), ('+5V', '20A'), ('+3.3V', '20A')]):
        yy = y + 92 + i * 44
        d.text((x + 20, yy), a, '#1b1d20', font(28, 'Bold'), 'lm')
        d.text((x + 150, yy), b, '#1b1d20', font(28, 'Medium'), 'lm')
        d.line((x + 14, yy + 22, x + w - 14, yy + 22), fill='#8d9094', width=2)
    d.text((300, 600), '한글자  GRAPHICS', white, font(58, 'Bold'), 'mm')
    x, y, w, h = DECALS['ports']
    for i, label in enumerate(['USB', 'USB', 'MIC', 'EAR']):
        d.text((x + 48 + i * 95, y + 50), label, white, font(32), 'mm')
    d.text((830, 155), 'DVD  MULTI  RECORDER', white, font(34, 'Bold'), 'mm')
    x, y, w, h = DECALS['ssd']
    d.rectangle((x, y, x + w - 1, y + h - 1), fill='#e9e9e6')
    d.rectangle((x, y, x + 120, y + h - 1), fill='#2a59c4')
    d.text((x + 60, y + 65), 'SSD', '#fff', font(44, 'Bold'), 'mm')
    d.text((x + 140, y + 44), '저장장치 512GB', '#1b1d20', font(40, 'Bold'), 'lm')
    d.text((x + 140, y + 92), 'NVMe  M.2 2280', '#44484d', font(28, 'Medium'), 'lm')
    d.ellipse((642, 542, 838, 738), fill='#1d2024', outline='#8c9196', width=4)
    d.text((740, 640), '한글자', white, font(48, 'Bold'), 'mm')
    d.arc((880, 560, 950, 630), -60, 240, fill=white, width=10)
    d.line((915, 550, 915, 592), fill=white, width=10)
    d.text((300, 715), 'HG-24  FULL HD', grey, font(34, 'Medium'), 'mm')
    x, y, w, h = DECALS['chip']
    for i, t in enumerate(['HANGEULJA', 'HC-770', '2652 KR']):
        d.text((x + 80, y + 45 + i * 34), t, grey, font(23, 'Medium'), 'mm')
    for i, t in enumerate(['Caps', '한글', '전원']):
        d.text((80 + i * 160, 800), t, white, font(36), 'mm')
    img.save(OUT / 'decals.webp', quality=92, exact=True)


def pcb():
    """기판: 45도로 꺾이는 배선 다발, 비아, 부품 번호"""
    random.seed(7)
    S = 1024
    img = Image.new('RGB', (S, S), '#0f2a26')
    d = ImageDraw.Draw(img)
    for _ in range(95):
        n, gap = random.randint(3, 11), random.choice([5, 6, 7])
        x, y = random.randrange(-60, S), random.randrange(-60, S)
        horizontal = random.random() < .5
        a, b, c = random.randint(50, 240), random.randint(20, 110), random.randint(50, 240)
        s = random.choice([-1, 1])
        for i in range(n):
            o = i * gap
            pts = [(0, o), (a - s * o * .41, o), (a - s * o * .41 + b, o + s * b), (a + b + c, o + s * b)]
            pts = [(x + p, y + q) if horizontal else (x + q, y + p) for p, q in pts]
            d.line(pts, fill=random.choice(['#17403a', '#1a4740', '#153a35']), width=2)
            for p in (pts[0], pts[-1]):
                d.ellipse((p[0] - 3, p[1] - 3, p[0] + 3, p[1] + 3), fill='#8a8462')
    for _ in range(260):
        x, y = random.randrange(S), random.randrange(S)
        d.ellipse((x - 2, y - 2, x + 2, y + 2), fill='#7d795a')
    for _ in range(120):
        x, y = random.randrange(S), random.randrange(S)
        d.text((x, y), random.choice('RCLQUJ') + str(random.randint(1, 480)), '#a9b9b2', font(13, 'Medium'))
        d.rectangle((x, y + 17, x + 20, y + 27), outline='#8fa39b')
    img.save(OUT / 'pcb.webp', quality=86)


def subset_font():
    chars = ''.join(map(chr, range(32, 127))) + '·“”‘’…←→↑↓×' + ''.join(map(chr, range(0x3131, 0x3164)))
    # 모델에서 어떤 글자든 칠 수 있도록 한글 전체를 넣는다
    subprocess.check_call([sys.executable, '-m', 'fontTools.subset', str(FONTS / 'Pretendard-SemiBold.otf'),
                           f'--text={chars}', '--unicodes=AC00-D7A3', '--flavor=woff2', '--layout-features=kern',
                           f'--output-file={OUT / "pretendard.woff2"}'])


if __name__ == '__main__':
    keycaps(); decals(); pcb(); subset_font()
