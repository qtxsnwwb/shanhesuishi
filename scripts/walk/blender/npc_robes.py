"""街头男装。Blender -b --factory-startup -t 3 -P npc_robes.py -- only=duan
在仓库根目录依次执行（只重做部分衣服就只列对应的名字）：
python scripts/walk/mend.py people/man-npc-duan
python scripts/walk/blender/pack.py public/walk/people/man-npc-duan.bin
女装由 npc_forms.cjs 和 npc_drape.py 按朝代生成。男装外搭由 npc_coats.py 生成。chang、ru 和 shan 仅供复现旧版。
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import people as p
import cloth

# 复用已经垂落成形的裁片，替换滚边、束带、鞋履与头巾，不带职业道具。
MODELS = {
    'duan': ('man', dict(p.OTHERS['farmer'], hat='wrap', hoe=0, feet='shoes',
                         trim=0x9d8968, trouser=0x4c5153, sash_c=0x503929)),
    'chang': ('man', dict(p.MEN['han'], hat=None, uptoe=0, trim=0x475558,
                          sash_c=0x66453b, band=.021)),
    'ru': ('woman', dict(p.WOMEN['han'], trim=0xf1e1c5, sash_c=0x864139,
                         skirt_c=0x709292, hemband=1)),
    'shan': ('woman', dict(p.WOMEN['jin'], trim=0x764340, skirt_c=0xd0af80,
                           sash_c=0x465d5f, hemband=1)),
}

if __name__ == '__main__':
    options = p.args()
    if 'cache' in options:
        cloth.WORK = Path(options['cache'])
    for key in options.get('only', 'duan').split(','):
        kind, pattern = MODELS[key]
        (p.WOMEN if kind == 'woman' else p.MEN)['npc-'+key] = pattern
        p.main(f'{kind}-npc-{key}', {})
