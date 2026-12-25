# 内容许可

山河岁时的**内容**采用 [知识共享署名 4.0 国际许可协议（CC BY 4.0）](https://creativecommons.org/licenses/by/4.0/deed.zh-hans)。
**程序代码**采用 MIT 许可证，见 [LICENSE](LICENSE)。

## 哪些算「内容」

- 全部史事：`src/eras/` 下各时期的文件（标题、背景、经过、影响、人物、地点、出处、前因等）
- 专题线的选目与导语：`src/lib/timeline/themes.json`
- 人物别名表：`src/lib/timeline/people-aliases.json`
- 地名表、政权与势力范围数据：`public/data/places.json`、`public/data/polities.json`、`public/data/territories.json`
- 网站上由以上内容生成的页面文字

## 你可以

- **分享**：以任何媒介或格式复制、转载这些内容；
- **改编**：混合、转换、在此基础上再创作，包括用于商业目的。

## 只需要做到

- **署名**：注明来源，并附上许可协议的链接；如有修改，请说明。例如：

  > 内容来自山河岁时（https://shanhesuishi.pages.dev），采用 CC BY 4.0 许可。

完整的法律条款见 [CC BY 4.0 法律文本](https://creativecommons.org/licenses/by/4.0/legalcode.zh-hans)。

## 不在此列的第三方材料

- **底图与地形**：`public/geo/` 下的陆地、河流数据，以及 `public/data/relief.jpg` 地形阴影图，以及 `rivers-detail.json`、`lakes.json` 细河流与湖泊（1:1000 万，由 `scripts/geo/extract.mjs` 提取，已排除今天的水库），取自 [Natural Earth](https://www.naturalearthdata.com/)，属公有领域，按其原有条款使用。
- **战役沙盘的精细地形**：`public/data/relief/battles/` 下的山体阴影图，由 `scripts/relief/battle-relief.mjs` 按各战役视野生成，高程取自 [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)（Terrarium 格式，由 SRTM、GMTED2010、ETOPO1 等公开高程数据拼成，按其原有条款使用）。
- **人物画像**：`public/portraits/` 下的古画与清末老照片取自[维基共享资源](https://commons.wikimedia.org/)，只选公有领域或 CC0 的图片，每张在人物页上注明来源并链接到原图页面，按其原有条款使用。没有古画的人物用网站自绘的名章，名章随本站内容按 CC BY 4.0 授权。
- **字体**：分享卡片图用的 `assets/fonts/NotoSerifSC-Bold-subset.ttf` 是思源宋体（Noto Serif SC）的子集，按 SIL 开放字体许可 1.1 使用，许可全文见同目录 `OFL.txt`。
- **3D 世界的人物**：`public/walk/heads/`、`public/walk/people/` 里的脸和手，由 [MakeHuman](https://static.makehumancommunity.org/) 的底模和皮肤贴图（CC0）改成，衣服、头发和其余模型都是自己用 Blender 做的。人物是虚构的，不照着哪个真人。
- **3D 世界的扫描材质**：`public/walk/scan/` 里的地面、砖石、墙皮、木头、草顶等贴图，由 [Poly Haven](https://polyhaven.com/textures) 的扫描材质（CC0）调色、压缩而成，做法见 `scripts/walk/scan.py`。
- **帝王年号表**：`src/lib/timeline/reigns.json` 据中文维基百科「中国年号列表」（该列表据李崇智《中国历代年号考》整理）提取年号、起讫年与帝号，只取正统一系；年号与纪年是史实，整理方式由本站负责。
- **史书原文**：史事据《资治通鉴》《史记》等古籍与学界通说改写；古籍原文本身属公有领域，网站上的出处链接指向[维基文库](https://zh.wikisource.org/)，那里的文字按维基文库的条款使用。
- **舆图示意**：势力范围按控制城池推算，只作示意，不表示疆界，不能作为任何疆域主张的依据。
