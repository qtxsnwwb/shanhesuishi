"""往压好的零件文件里换几件，别的零件的数据一个字节不动。用系统的 python 就行：
python graft.py 目标.bin [take=来源.bin:名字|料子,…] [drop=名字|料子,…] [solid=来源.json]
也给别的脚本用：split 拆成 头 + 每件的原始字节，join 再合上。"""
import gzip
import json
import struct
import sys
from pathlib import Path


def split(path):
    raw = gzip.decompress(Path(path).read_bytes())
    long = struct.unpack('<I', raw[:4])[0]
    head, b, bits = json.loads(raw[4:4 + long]), raw[4 + long:], {}
    packed = head.get('pack') == 1  # 没压过的（kit.write 直接写出来的）也认：序号两个或四个字节，每段补齐到四的倍数
    for name, item in head['parts'].items():
        n = item['n']
        assert set(item['at']) <= {'position', 'uv', 'normal', 'color'}, name
        one = {k: b[spot[0]:spot[0] + n * (2 * len(spot[1]) if len(spot) > 1 else 4)] for k, spot in item['at'].items()}
        one['index'] = b[item['index']:item['index'] + item['i'] * (3 if packed else 2 if n < 65536 else 4)]
        bits[name] = one
    return head, bits


def join(path, head, bits):
    """件的次序照 head['parts']。"""
    body, size, packed = [], 0, head.get('pack') == 1

    def push(raw):
        nonlocal size
        body.append(raw if packed else raw + b'\0' * (-len(raw) % 4))
        size += len(body[-1])
        return size - len(body[-1])
    for name, item in head['parts'].items():
        for k, spot in item['at'].items():
            spot[0] = push(bits[name][k])
        item['index'] = push(bits[name]['index'])
    text = json.dumps(head, ensure_ascii=False, separators=(',', ':')).encode()
    text += b'' if packed else b' ' * (-len(text) % 4)
    Path(path).write_bytes(gzip.compress(struct.pack('<I', len(text)) + text + b''.join(body), 9, mtime=0))


def same(a, b, skip=()):
    """两个文件里除了 skip，别的零件是不是一字不差。返回不一样的名字。"""
    (ha, ba), (hb, bb) = split(a), split(b)
    bare = lambda item: {**{k: v for k, v in item.items() if k not in ('at', 'index')}, 'at': {k: v[1:] for k, v in item['at'].items()}}
    names = (set(ba) | set(bb)) - set(skip)
    return sorted(k for k in names if ba.get(k) != bb.get(k) or bare(ha['parts'][k]) != bare(hb['parts'][k]))


if __name__ == '__main__':
    target = Path(sys.argv[1])
    how = dict(a.split('=', 1) for a in sys.argv[2:])
    old = target.read_bytes()
    head, bits = split(target)
    for name in filter(None, how.get('drop', '').split(',')):
        head['parts'].pop(name)
        bits.pop(name)
    touched = [n for n in how.get('drop', '').split(',') if n]
    if 'take' in how:
        file, names = how['take'].rsplit('.bin:', 1)
        got, more = split(file + '.bin')
        assert got.get('pack') == head.get('pack'), '两份一份压过、一份没压过，不能互换'
        for name in names.split(','):
            head['parts'][name], bits[name] = got['parts'][name], more[name]
            touched.append(name)
    if 'solid' in how:
        head.setdefault('solid', {}).update(json.loads(Path(how['solid']).read_text(encoding='utf8')))
    join(target, head, bits)
    before = target.with_suffix('.旧')
    before.write_bytes(old)
    try:
        bad = same(before, target, touched)
    finally:
        before.unlink()
    print(target.name, len(old), '→', target.stat().st_size, '换了', touched, '别的零件', '一字不差' if not bad else f'!!不一样 {bad}')
