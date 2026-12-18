"""分享卡片用的字体：思源宋体（Noto Serif SC，SIL 开放字体许可）取粗体，只留站内用得到的字。

用法：python scripts/og/subset-font.py <NotoSerifSC-VF.ttf 的路径>
史事里加了新字、卡片上出现方框时重跑一次（单元测试会检查缺字）。
"""
import glob, sys
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset

source = sys.argv[1]
chars = set()
for path in glob.glob('src/eras/*.md') + glob.glob('src/lib/timeline/*.json') + glob.glob('src/lib/timeline/*.ts') + glob.glob('src/pages/**/*.ts', recursive=True):
    chars |= set(open(path, encoding='utf-8').read())
chars |= set('0123456789０１２３４５６７８９ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz·—…「」『』《》〈〉（）：；，。、？！ ')
font = TTFont(source)
if 'fvar' in font:
    font = instancer.instantiateVariableFont(font, {'wght': 700})
options = subset.Options()
options.layout_features = ['*']
options.name_IDs = ['*']
options.notdef_outline = True
sub = subset.Subsetter(options)
sub.populate(text=''.join(sorted(chars)))
sub.subset(font)
font.save('assets/fonts/NotoSerifSC-Bold-subset.ttf')
print(len(chars), 'chars')
