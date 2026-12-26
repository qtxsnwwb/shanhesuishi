"""远处竹篱用的一小块镂空贴图：斜编的竹片，1 米见方，左右接得上。自己画的，没有用照片。近处的竹篱是真的一根根编的（marks_sijing.py 的 hedge_fence），编法两边一样。
用法：python scripts/walk/ymy_fence.py  写出 public/walk/beijing/fence_d.webp（带透明）"""
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parents[2] / 'public' / 'walk' / 'beijing'
N, K = 256, 4
im = Image.new('RGBA', (N * K, N * K), (0, 0, 0, 0))
d = ImageDraw.Draw(im)


def strip(a, b, w, c):
    """一根竹片：中间亮、两边暗，隔一段一个竹节。"""
    L = math.dist(a, b)
    u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
    def bar(t0, t1, w, c):
        p, q = [(a[0] + u[0] * t, a[1] + u[1] * t) for t in (t0, t1)]
        n = (-u[1] * w / 2, u[0] * w / 2)
        d.polygon([(x * N * K, (1 - y) * N * K) for x, y in ((p[0] + n[0], p[1] + n[1]), (q[0] + n[0], q[1] + n[1]), (q[0] - n[0], q[1] - n[1]), (p[0] - n[0], p[1] - n[1]))], fill=(*[int(v) for v in c], 255))
    bar(0, L, w, [v * .62 for v in c])
    bar(0, L, w * .74, c)
    bar(0, L, w * .26, [min(255, v * 1.16) for v in c])
    for t in np.arange(.13, L, .27):
        bar(t, t + .012, w * 1.05, [v * .55 for v in c])


for way in (1, -1):
    for i in range(-5, 6):
        x = i * .25 + (0 if way > 0 else .125)
        strip((x, 0), (x + way, 1), .052, [v * (1 + .16 * math.sin((i % 4) * 2.3 + way)) for v in (142, 122, 70)])
for y in (.10, .52, .93):
    strip((-.27, y), (1.27, y), .060, (128, 108, 62))
m = np.asarray(im, np.float32)
A = (m[..., 3:] / 255).reshape(N, K, N, K, 1).mean((1, 3))
rgb = (m[..., :3] * m[..., 3:] / 255).reshape(N, K, N, K, 3).mean((1, 3)) / np.maximum(A, 1e-3)
rgb = np.where(A > .02, rgb, np.array([104, 88, 50]))  # 空的地方也填竹色，缩小时边上不发黑
Image.fromarray(np.concatenate([np.clip(rgb, 0, 255), A * 255], -1).astype(np.uint8), 'RGBA').save(OUT / 'fence_d.webp', quality=82, method=6, exact=True)
print('字节', (OUT / 'fence_d.webp').stat().st_size, '竹子占', round(float(A.mean()), 2))
