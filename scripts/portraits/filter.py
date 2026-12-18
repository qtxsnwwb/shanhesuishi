"""人物形象图第三步：到维基共享资源查每张画像的许可、作者、说明和分类，只留公有领域的人物画像。

用法：python scripts/portraits/filter.py <工作目录>
读 candidates.json，写 selected.json（入选）和 rejected.json（落选及原因）。
"""
import json, re, sys, time, urllib.request, urllib.parse

W = sys.argv[1]
cands = json.load(open(f'{W}/candidates.json', encoding='utf-8'))
UA = {'User-Agent': 'history-timeline-portraits/0.1'}

def fetch(url, tries=10):
    for i in range(tries):
        try:
            return json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90))
        except Exception as error:
            time.sleep(4 + i * 4)
    raise SystemExit('请求失败')

pick = {}
for name, c in cands.items():
    if c['status'] in ('ok', 'undated'): pick[name] = c['image']
    elif c['status'] == 'ambiguous': pick[name] = None
files = sorted({f for f in pick.values() if f})
meta = {}
clean = lambda s: re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', s or '')).replace('\u200b', '').strip()
for start in range(0, len(files), 40):
    batch = files[start:start + 40]
    url = 'https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode({
        'action': 'query', 'titles': '|'.join('File:' + f for f in batch), 'prop': 'imageinfo',
        'iiprop': 'extmetadata|size|mime', 'format': 'json'})
    r = fetch(url)
    norm = {x['from']: x['to'] for x in r['query'].get('normalized', [])}
    pages = {p['title']: p for p in r['query']['pages'].values()}
    for f in batch:
        p = pages.get(norm.get('File:' + f, 'File:' + f), {})
        info = (p.get('imageinfo') or [{}])[0]
        m = info.get('extmetadata', {})
        g = lambda k: clean(m.get(k, {}).get('value'))
        meta[f] = {'license': g('LicenseShortName'), 'artist': g('Artist'), 'desc': g('ImageDescription'),
                   'categories': g('Categories'), 'object': g('ObjectName'), 'date': g('DateTimeOriginal'),
                   'mime': info.get('mime', ''), 'width': info.get('width', 0), 'height': info.get('height', 0)}
    print(f'{min(start + 40, len(files))}/{len(files)}'); time.sleep(1.5)

NOT_PORTRAIT = re.compile(r'墓|碑|拓|帖|书法|書法|签名|簽名|印章|雕像|塑像|石像|铜像|銅像|像碑|故居|祠|陵|钱币|錢幣|郵票|邮票|地图|地圖|'
                          r'rubbing|calligraph|signature|seal of|statue|sculpture|tomb|stele|inscription|mausoleum|temple|shrine|coin|stamp|map\b|building|monument|grave|bust',
                          re.I)
selected, rejected = {}, {}
for name, f in pick.items():
    if not f:
        rejected[name] = '候选不止一个'; continue
    m = meta.get(f, {})
    lic = m.get('license', '')
    text = ' '.join([f, m.get('desc', ''), m.get('categories', ''), m.get('object', '')])
    if not re.search(r'public domain|^PD|CC0', lic, re.I):
        rejected[name] = f'许可：{lic or "未知"}'
    elif m.get('mime') not in ('image/jpeg', 'image/png', 'image/tiff', 'image/gif', 'image/webp'):
        rejected[name] = f'格式：{m.get("mime")}'
    elif NOT_PORTRAIT.search(text):
        rejected[name] = '不像画像：' + NOT_PORTRAIT.search(text).group(0)
    elif m.get('height', 0) < 150:
        rejected[name] = '太小'
    else:
        selected[name] = {'file': f, **m, 'item': cands[name].get('item')}
json.dump(selected, open(f'{W}/selected.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
json.dump(rejected, open(f'{W}/rejected.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
from collections import Counter
print('入选', len(selected), '落选', len(rejected))
print(Counter(v.split('：')[0] for v in rejected.values()))
