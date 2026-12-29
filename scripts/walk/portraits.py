"""选人物用的六张半身像：把 people.py look=p 渲出来的透明底图配上暖色底，存成网页用的小图。
先 blender … -P people.py -- only=man-song look=p head=scholar dye=5f7d86 hat=0（六个人各一次），再跑这个。"""
from pathlib import Path

import numpy as np
from PIL import Image

WORK = Path('D:/Projects/myProject/虹桥试做/work')
OUT = Path(__file__).resolve().parents[2] / 'public' / 'walk' / 'heads'
IDS = ['scholar', 'ranger', 'noble', 'lady', 'swords', 'girl']
sheet = Image.new('RGB', (1350, 1200))
for i, who in enumerate(IDS):
    one = Image.open(WORK / f'hero-{who}.png').convert('RGBA')
    y, x = np.mgrid[0:one.height, 0:one.width] / np.array([one.height, one.width])[:, None, None]
    glow = np.exp(-(((x - .5) / .55) ** 2 + ((y - .36) / .5) ** 2))[..., None]
    back = np.array([112, 84, 62]) * (1 - glow) + np.array([222, 200, 164]) * glow
    pic = Image.alpha_composite(Image.fromarray(np.dstack([back, np.full(back.shape[:2], 255)]).astype('u1'), 'RGBA'), one).convert('RGB')
    pic = pic.crop((75, 55, 525, 655))
    pic.resize((300, 400), Image.LANCZOS).save(OUT / f'{who}.webp', quality=84, method=6)
    sheet.paste(pic, (i % 3 * 450, i // 3 * 600))
sheet.save(WORK / 'heroes.jpg', quality=90)
