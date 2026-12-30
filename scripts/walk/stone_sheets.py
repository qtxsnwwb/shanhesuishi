"""石头的总图：python scripts/walk/stone_sheets.py taihu|qing 。每种一张颜色、一张法线（红绿朝向、蓝是凹处多暗）。"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

sys.path.insert(0, str(Path(__file__).resolve().parent / 'blender'))
from stone_skin import SKIN, spread  # noqa: E402

CACHE = Path('D:/Projects/myProject/虹桥试做/石头二/cache')
OUT = Path(__file__).resolve().parents[2] / 'public/walk/stone'
for which in sys.argv[1:]:
    plan = json.loads((CACHE / f'{which}.json').read_text(encoding='utf8'))
    w, h = plan['w'], plan['h']
    d, n = np.zeros((h, w, 3), 'f4'), np.full((h, w, 3), .5, 'f4')
    fill = np.zeros((h, w), bool)
    lead = None
    for name, (x, y, s) in plan['where'].items():
        got = np.load(CACHE / f'{name}.npz')
        at = np.s_[y:y + s, x:x + s]
        ao = np.clip(got['ao'], 0, 1)
        c = got['d'] * (.62 + .38 * ao)[..., None]
        on = got['d'].sum(-1) > 1e-4
        mean = c[on].mean(0)
        lead = mean if lead is None else lead  # 一套里头都压到第一块（太湖石是独乐峰）的深浅，摆在一起不会这块亮那块暗
        d[at] = c * (lead / mean)
        n[at] = np.dstack([got['n'][..., 0], got['n'][..., 1], ao])
        fill[at] = got['d'].sum(-1) > 1e-4
    # 大石头用的石皮，也压到同样深浅
    got, (x, y), (sw, sh) = spread(np.load(CACHE / f'皮-{which}.npz'), which), SKIN[which]['at'], SKIN[which]['size']
    ao = np.clip(got['ao'], 0, 1)
    c, at = np.clip(got['d'], 0, 1) * (.62 + .38 * ao)[..., None], np.s_[y:y + sh, x:x + sw]
    d[at] = c * (lead / c.mean((0, 1)))
    n[at] = np.dstack([got['n'][..., 0], got['n'][..., 1], ao])
    fill[at] = True
    # 空白处填平均色，缩小看不出黑边
    d[~fill] = d[fill].mean(0)
    n[~fill] = (.5, .5, .8)
    c = np.where(d <= .0031308, d * 12.92, 1.055 * np.maximum(d, 1e-6) ** (1 / 2.4) - .055)
    byte = lambda a: Image.fromarray(np.clip(np.round(a * 255), 0, 255).astype('u1'))
    # 石皮的麻点太碎，压不小又看不出来，朝向图先柔一点；两张都压到七十几，省一兆多下载
    towards = byte(n)
    towards.paste(towards.crop((x, y, x + sw, y + sh)).filter(ImageFilter.GaussianBlur(.9)), (x, y))
    byte(c).save(OUT / f'{which}_d.webp', quality=74, method=6)
    towards.save(OUT / f'{which}_n.webp', quality=66, method=6)
    print(which, w, h, f'占用 {fill.mean():.0%}', {p.name: p.stat().st_size // 1024 for p in OUT.glob(f'{which}*')})
