"""颐和园各处说明末尾的出处。逐条网址在 资料.md；《日下旧闻考》卷八十四逐个名字核过原文（2026-12-31）。
layout_city.py 写数据前叫 cite(marks)；单独跑一遍就直接补进 src/cities/颐和园.json，补过的不重补。"""
import json, pathlib, re

RX, BR, BJ, WIKI, LV, NEW, MAP = '见《日下旧闻考》卷八十四。', '据今人介绍。', '见北京日报。', '见维基百科。', '见北京旅游网。', '见新京报。', '位置照公开地图。'
# 只在清漪园那一步的
OLD = {**{name: RX for name in '乐寿堂 水木自亲 宜芸馆 玉澜堂 柳桥 玉带桥 镜桥 练桥 界湖桥 北楼门 宿云檐 须弥灵境 香岩宗印之阁 多宝琉璃塔 载时堂 就云楼 澹碧斋 水乐亭 勤政殿 怡春堂 大报恩延寿寺牌楼 天王殿 大雄宝殿 多宝殿 慈福楼 罗汉堂 望蟾阁 文昌阁'.split()},
       **{name: BR for name in '霞芬室 勤政殿北配殿 朝房 宫门外的牌楼 荇桥 慈福牌楼 南赡部洲 四色塔 鼓楼 钟楼 真如殿 妙觉殿'.split()}}
# 1896 年那一步和两步都有的
NOW = {**{name: BR for name in '二宫门 德晖殿 转轮藏 石丈亭 水木自亲 宜芸馆 玉澜堂 霞芬室 藕香榭 九卿房 东宫门 东宫门牌楼 颐乐殿 德和园门 玉带桥 涵虚堂 庙前的牌楼 凤凰墩 二龙闸 半壁桥 北宫门 宿云檐 香岩宗印之阁 四色塔 多宝琉璃塔 花承阁旧址 乐农轩 瞩新楼'.split()},
       **{name: BJ for name in '邀月门 清遥亭 寄澜亭 留佳亭 十七孔桥 廓如亭 后山大庙的残迹 苏州街旧址'.split()}, **{name: WIKI for name in '排云殿 众香界 智慧海 乐寿堂 文昌阁 清晏舫'.split()},
       **{name: LV for name in '佛香阁石台 德和园大戏楼 绣漪桥'.split()}, **{name: NEW for name in '宝云阁铜亭 配殿残基 须弥灵境残基 东胜身洲残台 西牛货洲残台 北俱卢洲残台 谐趣园'.split()}, **{name: MAP for name in '耶律楚材祠 寅辉'.split()}}


def cite(marks, era=None):
    """era 不写就看每条自己的 to：只到 0 的是清漪园。返回补了几条、哪几条超过 90 字。"""
    done, long = 0, []
    for mark in marks:
        name, text = mark.get('name'), mark.get('text')
        if not text: continue
        tail = (OLD if (mark.get('to') == 0 if era is None else era == 0 and mark.get('to') == 0) else NOW).get(name)
        if not tail or text.endswith(tail): continue
        mark['text'] = text + tail; done += 1
        if len(mark['text']) > 90: long.append((name, len(mark['text'])))
    return done, long


if __name__ == '__main__':
    path = pathlib.Path(__file__).parents[2] / 'src/cities/颐和园.json'; raw = path.read_bytes().decode('utf-8'); city = json.loads(raw); before = {id(m): m.get('text') for m in city['walk']['marks']}
    print(cite(city['walk']['marks']))
    for mark in city['walk']['marks']:
        old, new = before[id(mark)], mark.get('text')
        if old != new:  # 只动这一条的文字，别的排版不变；同一句话两步都有的，一次换一处
            raw = raw.replace(json.dumps(old, ensure_ascii=False), json.dumps(new, ensure_ascii=False), 1)
    assert json.loads(raw) == city, '换错了地方'; path.write_bytes(raw.encode('utf-8'))
