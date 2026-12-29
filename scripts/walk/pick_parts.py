"""从一份零件库里挑出几件，另存一份小的：别的城只借用一两件时，不必下载整份。
用法：python scripts/walk/pick_parts.py public/walk/marks/gongwangfu.bin public/walk/marks/gongwangfu-city.bin 王府小院 滴翠岩 一宫门 银安殿 五间配殿 西洋门 蝠厅 后罩楼中
点、面、颜色原样照搬，一个字节不改；「名字~far」跟着一起挑。源文件重新导出后要再跑一遍。"""
import gzip, json, struct, sys

source, target, *names = sys.argv[1:]
raw = open(source, 'rb').read(); raw = gzip.decompress(raw) if raw[:2] == b'\x1f\x8b' else raw
long = struct.unpack_from('<I', raw)[0]; head = json.loads(raw[4:4 + long]); base = 4 + long
own = lambda name: name.split('|')[0].removesuffix('~far') in names
# 斗拱这类成百攒一样的，文件里只存一份样子（名字带点）和一串位置，样子也要一起带上
stamps = {name: rows for name, rows in head.get('stamps', {}).items() if own(name)}; shapes = {f'·{row[0]}|·' for rows in stamps.values() for row in rows}
parts = {name: item for name, item in head['parts'].items() if own(name) or name in shapes}; assert {name.split('|')[0].removesuffix('~far') for name in [*parts, *stamps]} >= set(names), '有的零件没找到'
pack = head.get('pack'); body = bytearray(); moved = {}


def take(at, size):
    """搬一段，四个字节对齐；几件共用的只搬一次。"""
    if (at, size) not in moved:
        body.extend(b'\0' * (-len(body) % 4)); moved[at, size] = len(body); body.extend(raw[base + at:base + at + size])
    return moved[at, size]


for item in parts.values():
    n, i = item['n'], item['i']
    for spot in item['at'].values(): spot[0] = take(spot[0], n * len(spot[1]) * 2 if len(spot) > 1 else n * 4)
    item['index'] = take(item['index'], i * 3 if pack else i * (2 if n < 65536 else 4))
for key in ('solid', 'lamps', 'box'):
    if isinstance(head.get(key), dict): head[key] = {name: value for name, value in head[key].items() if name.removesuffix('~far') in names}
if 'stamps' in head: head['stamps'] = stamps
head['parts'] = parts; text = json.dumps(head, ensure_ascii=False, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
out = gzip.compress(struct.pack('<I', len(text)) + text + bytes(body), 9, mtime=0); open(target, 'wb').write(out); print(target, len(parts), '件', len(out), '字节')
