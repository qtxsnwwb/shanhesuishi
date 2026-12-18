"""人物形象图第二步：在维基数据里按中文名（含别名）查人物的生卒年和画像，按本站年代核对，挑出同一个人。

用法：python scripts/portraits/candidates.py <工作目录>
读 people.json，写 candidates.json：每人一条，含维基数据编号、生卒年、画像文件名，以及是否需要人工复核。
"""
import json, sys, time, urllib.request, urllib.parse

W = sys.argv[1]
people = json.load(open(f'{W}/people.json', encoding='utf-8'))
UA = {'User-Agent': 'history-timeline-portraits/0.1', 'Accept': 'application/sparql-results+json'}

def sparql(query, tries=10):
    body = urllib.parse.urlencode({'query': query, 'format': 'json'}).encode()
    headers = {**UA, 'Content-Type': 'application/x-www-form-urlencoded'}
    for i in range(tries):
        try:
            return json.load(urllib.request.urlopen(urllib.request.Request('https://query.wikidata.org/sparql', data=body, headers=headers), timeout=120))
        except Exception as error:
            print('  重试', i + 1, str(error)[:60]); time.sleep(5 + i * 5)
    raise SystemExit('查询失败')

def year(value):
    if not value or not (value[0].isdigit() or value[0] == '-'): return None   # 「未知」等占位值
    text = value.split('T')[0]
    negative = text.startswith('-')
    number = int(text.lstrip('-').split('-')[0])
    return -number if negative else number

names = sorted({n for p in people if not p['modern'] for n in [p['name'], *p['aliases']]})
found = {}
for start in range(0, len(names), 40):
    batch = names[start:start + 40]
    values = ' '.join(f'"{n}"@{lang}' for n in batch for lang in ('zh', 'zh-hans', 'zh-cn'))
    query = f'''SELECT ?label ?item ?birth ?death ?img WHERE {{
      VALUES ?label {{ {values} }}
      ?item rdfs:label|skos:altLabel ?label . ?item wdt:P31 wd:Q5 .
      OPTIONAL {{ ?item wdt:P569 ?birth }} OPTIONAL {{ ?item wdt:P570 ?death }} OPTIONAL {{ ?item wdt:P18 ?img }}
    }}'''
    result = sparql(query)
    for row in result['results']['bindings']:
        name = row['label']['value']; item = row['item']['value'].rsplit('/', 1)[-1]
        entry = found.setdefault(name, {}).setdefault(item, {'birth': None, 'death': None, 'images': set()})
        entry['birth'] = entry['birth'] or year(row.get('birth', {}).get('value'))
        entry['death'] = entry['death'] or year(row.get('death', {}).get('value'))
        if row.get('img'): entry['images'].add(urllib.parse.unquote(row['img']['value'].rsplit('/', 1)[-1]))
    print(f'{min(start + 40, len(names))}/{len(names)}')
    time.sleep(2)

out = {}
for person in people:
    if person['modern']:
        out[person['name']] = {'status': 'modern'}; continue
    candidates = {}
    for name in [person['name'], *person['aliases']]:
        for item, info in found.get(name, {}).items():
            candidates.setdefault(item, info)
    lo, hi = person['first'], person['last']
    def fits(info):
        b, d = info['birth'], info['death']
        if b is None and d is None: return None            # 无生卒年，无法核对
        if b is not None and b > hi + 5: return False      # 生于本站最晚一件事之后
        if d is not None and d < lo - 5: return False      # 死于本站最早一件事之前
        if b is not None and d is None and b < lo - 110: return False
        return True
    matched = [(item, info) for item, info in candidates.items() if fits(info)]
    undated = [(item, info) for item, info in candidates.items() if fits(info) is None]
    with_image = [(item, info) for item, info in matched if info['images']]
    if len(with_image) == 1:
        item, info = with_image[0]
        out[person['name']] = {'status': 'ok', 'item': item, 'birth': info['birth'], 'death': info['death'], 'image': sorted(info['images'])[0]}
    elif len(with_image) > 1:
        out[person['name']] = {'status': 'ambiguous', 'options': [[i, x['birth'], x['death'], sorted(x['images'])[0]] for i, x in with_image]}
    elif not matched and len(undated) == 1 and undated[0][1]['images']:
        item, info = undated[0]
        out[person['name']] = {'status': 'undated', 'item': item, 'image': sorted(info['images'])[0]}
    else:
        out[person['name']] = {'status': 'none', 'candidates': len(candidates)}
json.dump(out, open(f'{W}/candidates.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
from collections import Counter
print(Counter(v['status'] for v in out.values()))
