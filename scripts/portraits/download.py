"""人物形象图第四步：下载入选画像的缩略图，压成宽 320 像素以内的 JPEG，存到 public/portraits/<人名>.jpg。

用法：python scripts/portraits/download.py <工作目录>
已下载过的跳过；下载失败的记在 failed.json，可以重跑补齐。
"""
import io, json, os, sys, time, urllib.request, urllib.parse
from PIL import Image

W = sys.argv[1]
OUT = 'public/portraits'
os.makedirs(OUT, exist_ok=True)
selected = json.load(open(f'{W}/selected.json', encoding='utf-8'))
UA = {'User-Agent': 'history-timeline-portraits/0.1'}

def fetch(url, tries=4, raw=False):
    for i in range(tries):
        try:
            data = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90).read()
            return data if raw else json.loads(data)
        except Exception:
            time.sleep(20 + i * 15)
    return None

exclude = set(json.load(open('scripts/portraits/exclude.json', encoding='utf-8'))['names'])
todo = {n: s['file'] for n, s in selected.items() if n not in exclude and not os.path.exists(f'{OUT}/{n}.jpg')}
names = list(todo)
thumbs = {}
for start in range(0, len(names), 40):
    batch = names[start:start + 40]
    r = fetch('https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode({
        'action': 'query', 'titles': '|'.join('File:' + todo[n] for n in batch), 'prop': 'imageinfo',
        'iiprop': 'url', 'iiurlwidth': 330, 'format': 'json'}))
    if not r: continue
    norm = {x['from']: x['to'] for x in r['query'].get('normalized', [])}
    pages = {p['title']: p for p in r['query']['pages'].values()}
    for n in batch:
        p = pages.get(norm.get('File:' + todo[n], 'File:' + todo[n]), {})
        info = (p.get('imageinfo') or [{}])[0]
        if info.get('thumburl'): thumbs[n] = info['thumburl']
failed = []
for i, (n, url) in enumerate(thumbs.items()):
    data = fetch(url, raw=True)
    if not data:
        failed.append(n); continue
    try:
        im = Image.open(io.BytesIO(data)).convert('RGB')
        if im.width > 320: im = im.resize((320, round(im.height * 320 / im.width)), Image.LANCZOS)
        im.save(f'{OUT}/{n}.jpg', quality=80, optimize=True, progressive=True)
    except Exception:
        failed.append(n)
    print(f'{i}/{len(thumbs)} {n}', flush=True)
    time.sleep(2.5)
failed += [n for n in names if n not in thumbs]
json.dump(failed, open(f'{W}/failed.json', 'w', encoding='utf-8'), ensure_ascii=False)
print('完成', len([n for n in selected if os.path.exists(f'{OUT}/{n}.jpg')]), '/', len(selected), '失败', len(failed))
