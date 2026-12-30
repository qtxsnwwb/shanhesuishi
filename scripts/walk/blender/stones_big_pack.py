"""把 stones_big.py 捏好的几块大石头装进各自的零件文件：blender -b -P stones_big_pack.py -- only=玲峰,神运峰,桃花洞
玲峰单独一份（stone/lingfeng.bin，只有四十景走近了才下）；神运峰放进 stone/genyue.bin（汴京艮岳那一步才下），并把 marks/bianjing.bin 里原来那块拿掉；
桃花洞换进 marks/sijing-e.bin。换件用 graft.py，别的零件一个字节不动。stones_pack.py 会重写 genyue.bin，跑过它要再跑一遍这里的神运峰。"""
import json
import pickle
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import kit  # noqa: E402
from graft import join, same, split  # noqa: E402
from pack import add, pack  # noqa: E402

HOME = Path('D:/Projects/myProject/虹桥试做/石头二')
names = (kit.args().get('only') or '玲峰,神运峰,桃花洞').split(',')


def put(target, drop=(), take=None, solid=None):
    """target 里拿掉 drop、放进 take 里的全部零件、改挡路的块；核对别的零件没动。"""
    head, bits = split(target)
    old = HOME / 'cache' / ('旧-' + target.name)
    old.write_bytes(target.read_bytes())
    touched = [k for k in drop if k in bits]
    for k in touched:
        head['parts'].pop(k)
        bits.pop(k)
    if take:
        got, more = split(take)
        assert got.get('pack') == head.get('pack'), '两份一份压过、一份没压过'
        for k in got['parts']:
            head['parts'][k], bits[k] = got['parts'][k], more[k]
            touched.append(k)
    if solid:
        head.setdefault('solid', {}).update(solid)
    join(target, head, bits)
    bad = same(old, target, touched)
    kit.say(target.name, old.stat().st_size, '→', target.stat().st_size, '动了', touched, '别的零件', '一字不差' if not bad else f'!!不一样 {bad}')
    if bad:
        target.write_bytes(old.read_bytes())
        raise SystemExit('换坏了，已还原')


for name in names:
    got = pickle.loads((HOME / '大' / f'{name}.pkl').read_bytes())
    if name == '玲峰':
        file = kit.OUT / 'stone/lingfeng.bin'
        kit.write(file, got['parts'])
        pack(file)
        add(file, {'solid': {'玲峰': got['solid']}})
        continue
    file = HOME / 'cache' / f'{name}.bin'
    kit.write(file, got['parts'])
    pack(file)
    if name == '神运峰':
        put(kit.OUT / 'stone/genyue.bin', ('神运峰|q-taihu', '神运峰~far|q-taihu'), file)
        city = kit.OUT / 'marks/bianjing.bin'
        solid = split(city)[0]['solid']['神运峰']
        rock = next(s for s in solid if s.get('box', [1])[:2] == [0.0, 0.0] and s['top'] > 5)  # 石头自己那块：别的都是台子、栏杆、柱子
        rock['box'], rock['top'] = [0.0, 0.0, 6.6, 5.0], 13.2
        put(city, ('神运峰|tint', '神运峰~far|tint'), None, {'神运峰': solid})
    else:
        put(kit.OUT / 'marks/sijing-e.bin', ('桃花洞|q-taihu', '桃花洞~far|q-taihu', '桃花洞|q-qing', '桃花洞~far|q-qing'), file, {'桃花洞': got['solid']})
        late = Path(__file__).resolve().parents[3] / 'src/lib/timeline/walk-sijing-late5.json'
        data = json.loads(late.read_text(encoding='utf8'))
        data['solid']['桃花洞'] = got['solid']
        late.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf8', newline='')
