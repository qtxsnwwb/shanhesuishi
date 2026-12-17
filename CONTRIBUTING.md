# 参与山河岁时

欢迎补充史事、指出错误或改进网站。这份文档写给想动手修改内容或代码的人；只想阅读的话，请直接访问 <https://shanhesuishi.pages.dev>。

- **发现史实错误、出处不对**：最简单的办法是[提一个议题](https://github.com/qtxsnwwb/shanhesuishi/issues)，写明是哪件事、哪里不对、依据是什么。
- **想直接修改**：按下面的说明改好后发合并请求。内容采用 CC BY 4.0、代码采用 MIT 许可，提交即表示同意以相同许可发布你的修改。

## 本地运行

需要 Node.js 22。

```powershell
npm.cmd install
npm.cmd run dev        # 开发服务器（边改边看，首次打开每页较慢）
npm.cmd run build      # 构建到 dist/
npm.cmd run preview    # 预览构建结果（与线上速度一致）
```

## 测试

```powershell
npx.cmd tsc --noEmit -p .   # 类型检查
npm.cmd run test:unit        # 单元测试（含内容规则：出处写法、地名、年份区间、因果等）
npm.cmd run test:e2e         # 端到端测试（Playwright，桌面与手机两种视口）
```

## 目录结构

```
src/eras/                 每个时期一个 Markdown 文件，全部史事都在这里
src/lib/timeline/         时空柱、舆图、检索、因果、人物与地点等逻辑
  catalog.ts              时期名称与起始年份
  themes.json             专题线：名称、导语、事件标题
  people-aliases.json     人物别名（本名、庙号、不同称呼合成一条人物线）
  source-link.ts          出处 → 维基文库原文的链接规则
src/pages/                首页、事件页、人物页、地点页、朝代页、专题页、目录
public/data/              地名表（places.json）、政权（polities.json）、势力范围（territories.json）、地形阴影图
public/geo/               陆地与河流底图（Natural Earth）
scripts/relief/           地形阴影图的生成脚本（裁切、按舆图投影重投影、编码）
tests/                    单元测试与端到端测试
```

## 怎么添加一件史事

在对应时期的文件（如 `src/eras/唐.md`）里，按年份写到相应的 `## 公元 X 年` 下：

```md
## 公元 755 年

### 安史之乱爆发

- 类型：军事、政治、社会
- 人物：安禄山、唐玄宗
- 地点：范阳
- 路线：范阳→定州→滑台→汴州→荥阳→洛阳（行军）
- 重要度：1
- 出处：《资治通鉴》卷二百一十七
- 前因：设十节度经略使；安禄山兼范阳节度使；李林甫去世

#### 背景

……

#### 事件经过

……

#### 历史影响

……
```

- **类型**：政治、军事、经济、文化、科技、社会、外交，选 1–3 个。
- **重要度**：1 在全景就显示，2 从朝代级起，3 只在逐年级显示；同一年的第一件必须是该年重要度最高的。
- **地点**、**路线**：地名必须在 `public/data/places.json` 里（写明今地和经纬度）；路线写「甲→乙→丙（行军）」，括号里可用行军、出使、逃亡、航海、迁徙。
- **前因**：直接促成这件事的已有事件标题，多条用「；」分隔，最多 3 条；重名标题写「标题（年份）」。后果由前因自动反推，不用手写。
- 公元前写「## 公元前 X 年」，约数写「## 约公元前 X 年」；同一年可以同时有约数和确切两个标题。
- 事件年份必须落在所属时期的区间内（见 `catalog.ts`）。

写好后跑一遍单元测试，内容规则会检查出处写法、地名、年份和因果是否成立。

## 部署

托管在 Cloudflare Pages。代码合进 `main` 后，自动检查（`.github/workflows/ci.yml`）通过即由 `.github/workflows/deploy.yml` 构建并发布，约 10 分钟上线；也可以在 GitHub 的 Actions 页面手动运行「部署」。

需要的仓库密钥：`CLOUDFLARE_API_TOKEN`（权限只需 Cloudflare Pages · 编辑）、`CLOUDFLARE_ACCOUNT_ID`。可选仓库变量 `SITE_URL` 用来更改网站地址（网站地图和 robots.txt 会随之生成）。
