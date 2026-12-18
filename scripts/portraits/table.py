"""人物形象图第五步：为已下载的画像写中文来源说明，生成 src/lib/timeline/portraits.json。

用法：python scripts/portraits/table.py <工作目录>
"""
import json, os, re, sys

W = sys.argv[1]
selected = json.load(open(f'{W}/selected.json', encoding='utf-8'))
lists = json.load(open('scripts/portraits/exclude.json', encoding='utf-8'))
exclude, photos = set(lists['names']), set(lists['photos'])
RULES = [
    (r'南薰殿|Nanxun', '南薰殿旧藏画像'),
    (r'歷代帝王圖|历代帝王图|Yan ?Li-?pen|閻立本|阎立本|Thirteen Emperors', '唐·阎立本《历代帝王图》'),
    (r'三才圖會|三才图会|Sancai', '明《三才图会》木刻'),
    (r'晚笑堂|Wanxiaotang', '清《晚笑堂画传》'),
    (r'歷代古人像贊|历代古人像赞', '明《历代古人像赞》'),
    (r'聖君賢臣|圣君贤臣', '《圣君贤臣全身像册》'),
    (r'演義|演义|Romance|繡像|绣像|小說|小说|novel|後傳|后传', '明清小说绣像'),
    (r'朝服|Court Dress|Palace Painter|宮廷|宫廷|Imperial|official portrait|Portrait officiel', '宫廷画像'),
    (r'woodblock|木刻|版畫|版画|刻本', '古籍版画'),
]
table = {}
for name, s in selected.items():
    path = f'public/portraits/{name}.jpg'
    if name in exclude:
        if os.path.exists(path): os.remove(path)
        continue
    if not os.path.exists(path):
        continue
    text = ' '.join([s['file'], s.get('desc', ''), s.get('artist', ''), s.get('categories', ''), s.get('object', '')])
    source = '清末老照片' if name in photos else next((label for pattern, label in RULES if re.search(pattern, text, re.I)), '历代画像')
    from PIL import Image
    w, h = Image.open(path).size
    # 高宽比：全身像细长，做小头像时要放大取上半身
    table[name] = {'source': source, 'file': s['file'], 'ratio': round(h / w, 2)}
json.dump(dict(sorted(table.items())), open('src/lib/timeline/portraits.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
from collections import Counter
print('画像', len(table), Counter(v['source'] for v in table.values()).most_common())
