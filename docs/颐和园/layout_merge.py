# 把两步各自算好的合成一份：两步一样的写一遍，只有一步有的写上 from、to。由 layout_yihe.py 最后跑。
get = lambda kind, era: json.loads((TEMP / f'{kind}-{era}.json').read_text(encoding='utf-8'))
key = lambda v: json.dumps(v, ensure_ascii=False, sort_keys=True)
def both(new, old):
    """new 是 1896—1898 年的，old 是清漪园的。"""
    had = {key(v) for v in old}; now = {key(v) for v in new}
    return [{**v, 'from': 0 if key(v) in had else 1} for v in new] + [{**v, 'from': 0, 'to': 0} for v in old if key(v) not in now]
city, was = get('city', 1), get('city', 0)
city['zones'] = both(city['zones'], was['zones']); city['walls'] = city['walls']
for k in ('marks', 'views'): city['walk'][k] = both(city['walk'][k], was['walk'][k])
new, old = get('plan', 1), get('plan', 0); early = {}
for k in new:
    if new[k] == old[k]: continue
    if isinstance(new[k], list):
        had, now = {key(v) for v in old[k]}, {key(v) for v in new[k]}
        early[k] = {'cut': [i for i, v in enumerate(new[k]) if key(v) not in had], 'add': [v for v in old[k] if key(v) not in now]}; print('清漪园', k, '去', len(early[k]['cut']), '添', len(early[k]['add']))
    else: print('!! 两步不一样', k); early[k] = {'all': old[k]}
new['early'] = early
REPO = HERE.parent.parent; flat_ = lambda m: re.sub(r'\s+', '', m[0]).replace(',', ', ')
(REPO / 'src/cities/颐和园.json').write_text(re.sub(r'\[[\s\d.,\-\[\]]*\]', flat_, json.dumps(city, ensure_ascii=False, indent=1)), encoding='utf-8', newline='\n')
(REPO / 'src/lib/timeline/walk-yihe-plan.json').write_text(json.dumps(new, ensure_ascii=False, separators=(',', ':')), encoding='utf-8', newline='\n')
print('房子', len(city['walk']['marks']), '名胜', len(city['walk']['views']), '平面图', round((REPO / 'src/lib/timeline/walk-yihe-plan.json').stat().st_size / 1024), 'KB')
