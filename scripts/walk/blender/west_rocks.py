"""把西洋楼水池里那些圆疙瘩石头（marks_yuanmingyuan.py 的 rocks、marks_ymy_garden.py 的 rocks_，车出来的九棱球）换成 stones_big.py 的「西石」。
只动近处那一档里的这二十几块（大水法池那十三块整个在水底下，看不见，没有换），同一件里别的点一个数都不变，远处的不动。python west_rocks.py [只查不写]。重做西洋楼的零件以后要再跑一遍。"""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from graft import join, same, split  # noqa: E402
from mesh_bits import pieces, read, real, write  # noqa: E402

A = np.array
MARKS = Path(__file__).resolve().parents[3] / 'public/walk/marks'
CACHE = Path('D:/Projects/myProject/虹桥试做/石头二/cache')
WHERE = {'yuanmingyuan-b.bin': {'海晏堂前|lime': (108, 3), '生肖池|lime': (108, 8)}, 'yuanmingyuan.bin': {'谐奇趣池|lime': (45, 12)}}
got = np.load(CACHE / '西石.npz')
kinds = [{k: got[f'{k}{i}'] for k in ('co', 'n', 'tri', 'dark')} for i in range(5)]
TURN = A(((1, 0, 0), (0, 0, 1), (0, -1, 0.)))  # z 朝上改成 y 朝上

for file, parts in WHERE.items():
    head, bits = split(MARKS / file)
    old = (MARKS / file).read_bytes()
    for name, (faces, many) in parts.items():
        item = head['parts'][name]
        at, tri = read(item, bits[name])
        co, uv = real(item, at, 'position'), real(item, at, 'uv')
        which = pieces(co, tri)
        spots = []
        for k, c in zip(*np.unique(which, return_counts=True)):
            p = co[np.unique(tri[which == k])]
            s = np.ptp(p, 0)
            if c == faces and .5 < s[0] < 2.2 and .5 < s[1] < 1.6 and .5 < s[2] < 2.2 and p[:, 1].max() < 1.6:
                spots.append((k, (p.min(0) + p.max(0)) / 2, s))
        if len(spots) != many:
            raise SystemExit(f'{file} {name} 该有 {many} 块，找到 {len(spots)}（换过了？）')
        # 石料贴图一米铺多少：量别处平面上的三角形
        e = tri[~np.isin(which, [k for k, *_ in spots])]
        long, flat = np.linalg.norm(co[e[:, 0]] - co[e[:, 1]], axis=1), np.linalg.norm(uv[e[:, 0]] - uv[e[:, 1]], axis=1)
        per = float(np.median((flat / long)[long > .3]))
        q = np.random.default_rng(len(name) + many)
        lo, size = (A(v) for v in item['at']['position'][1:])
        ulo, usize = (A(v) for v in item['at']['uv'][1:])
        keep, new, n = tri[~np.isin(which, [k for k, *_ in spots])], {k: [v] for k, v in at.items()}, len(co)
        T, last = [keep], -1
        for i, (k, mid, s) in enumerate(spots):
            old_i = np.unique(tri[which == k])
            kind = kinds[(i * 2 + i // 5) % 5]
            a, big = q.uniform(0, 6.28), float((s[0] + s[2]) / 2) * q.uniform(1.04, 1.24)
            grow = A((big * q.uniform(.92, 1.1), float(np.clip(s[1], .7, 1.2)) * q.uniform(.95, 1.12), big * q.uniform(.92, 1.1)))
            r = A(((np.cos(a), 0, np.sin(a)), (0, 1, 0), (-np.sin(a), 0, np.cos(a))))
            p = (kind['co'] @ TURN.T * grow) @ r.T + (mid[0], mid[1] + .13, mid[2])  # 抬高一点，石尖露出水面，鱼和贝壳才像搁在石头上
            m = (kind['n'] @ TURN.T / grow) @ r.T
            m /= np.linalg.norm(m, axis=1, keepdims=True)
            p = np.clip(p, lo, lo + size)
            t = kind['tri']
            axis = np.argmax(np.abs(m[t].sum(1)), axis=1)
            # 三面贴图，朝向不同的面各用各的点
            P, M, D, U, F = [], [], [], [], []
            for ax, (u, v) in enumerate(((2, 1), (0, 2), (0, 1))):
                f = t[axis == ax]
                if not len(f):
                    continue
                use, f = np.unique(f, return_inverse=True)
                w = p[use][:, [u, v]] * per
                w = w - w.min(0) + ulo + (usize - np.ptp(w, 0)) * q.random(w.shape[1])[:2] * .9
                F.append(f.reshape(-1, 3) + sum(len(x) for x in P))
                P.append(p[use]), M.append(m[use]), D.append(kind['dark'][use]), U.append(np.clip(w, ulo, ulo + usize) if len(ulo) == 2 else w)
            P, M, D, U = np.concatenate(P), np.concatenate(M), np.concatenate(D), np.concatenate(U)
            if usize.max() < 1e-3:  # 这套石料按位置铺贴图，用不着坐标
                U = np.repeat(ulo[None], len(P), 0)
            tone = at['color'][old_i].astype(float).mean(0)
            tone[:3] *= 1.18 * q.uniform(.92, 1.08)
            c = np.clip(np.round(tone[None] * np.where(np.arange(4) < 3, D[:, None] ** .8 * 1.12, 1) / 4) * 4, 0, 255)
            new['position'].append(np.round((P - lo) / np.maximum(size, 1e-9) * 65535).astype('i4'))
            new['uv'].append(np.round((U - ulo) / np.maximum(usize, 1e-9) * 65535).astype('i4'))
            new['normal'].append(np.concatenate([np.round(M * 127).astype('i4') & 255, np.repeat(at['normal'][old_i[:1], 3:], len(M), 0)], 1))
            new['color'].append(c.astype('i4'))
            T.append(np.concatenate(F) + n)
            n += len(P)
        full = {k: np.concatenate(v) for k, v in new.items()}
        done = write(item, full, np.concatenate(T))
        # 核对：留下的三角形，每个角的数和原来一样
        back, t2 = read(item, done)
        mine = np.concatenate([full[k][np.concatenate(T)].reshape(-1, full[k].shape[1] * 3) for k in full], 1)
        now = np.concatenate([back[k][t2].reshape(-1, back[k].shape[1] * 3) for k in full], 1)
        assert (mine == now).all() and (mine[:len(keep)] == np.concatenate([at[k][keep].reshape(-1, at[k].shape[1] * 3) for k in full], 1)).all()
        bits[name] = done
        print(file, name, '换', len(spots), '块', '面', len(tri), '→', item['i'] // 3, '贴图一米', round(per, 3), '其余的面一个数没变')
    if len(sys.argv) < 2:
        join(MARKS / file, head, bits)
        tmp = CACHE / '旧西洋楼.bin'
        tmp.write_bytes(old)
        bad = same(tmp, MARKS / file, parts)
        tmp.unlink()
        print(file, len(old), '→', (MARKS / file).stat().st_size, '别的零件', '一字不差' if not bad else f'!!{bad}')
