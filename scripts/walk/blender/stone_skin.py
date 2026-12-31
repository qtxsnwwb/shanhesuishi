"""大石头用的石皮（scripts/walk/stone_skins.py 生成）放在总图的哪儿、怎么贴。总图尺寸不变，占的是原来空着的下半张。
四边各多铺一圈，三角形跨过接缝也不会贴到别处去。"""
import numpy as np

# at 左上角，size 占多大，pad 四边多铺多少点，metres 一整张是几米
SKIN = {'taihu': dict(sheet=(2048, 4096), at=(0, 3072), size=(2048, 1024), pad=(96, 64), metres=(8., 4.)),
        'qing': dict(sheet=(2048, 2048), at=(0, 1280), size=(2048, 768), pad=(96, 64), metres=(8., 3.))}


def wrap(which, u, v, scale=1.):
    """u、v 是每个三角形三个角在石面上的横竖位置（米，v 朝上），形状 (n, 3)；返回总图上的坐标。"""
    s = SKIN[which]
    (W, H), (x, y), (w, h), (a, b), (mu, mv) = s['sheet'], s['at'], s['size'], s['pad'], s['metres']
    u, v = u / (mu * scale), v / (mv * scale)
    u, v = u - np.floor(u.mean(1, keepdims=True)), v - np.floor(v.mean(1, keepdims=True))
    iw, ih = w - 2 * a, h - 2 * b
    px, py = np.clip(x + a + u * iw, x + 2, x + w - 2), np.clip(y + b + (1 - v) * ih, y + 2, y + h - 2)
    return np.stack([px / W, 1 - py / H], -1)


def spread(got, which):
    """把一整张石皮缩到位、四边接着铺满，拼图时用。返回同样几张。"""
    from PIL import Image
    s = SKIN[which]
    (w, h), (a, b) = s['size'], s['pad']
    out = {}
    for k in ('d', 'n', 'ao'):
        v = got[k] if got[k].ndim == 3 else got[k][..., None]
        small = np.dstack([np.asarray(Image.fromarray(v[..., i].astype('f4')).resize((w - 2 * a, h - 2 * b), Image.LANCZOS)) for i in range(v.shape[2])])
        big = np.pad(small, ((b, b), (a, a), (0, 0)), mode='wrap')
        out[k] = big if got[k].ndim == 3 else big[..., 0]
    return out
