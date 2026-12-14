# 山河岁时

面向中文用户的中国历史时空柱。首版为纯静态 Astro 站点，内容由 `src/eras/` 中的朝代 Markdown 文档维护。

## 本地运行

```powershell
npm.cmd install
npm.cmd run dev
```

## 内容格式

每个阶段对应一个 Markdown 文件，文件名必须与 `src/lib/timeline/catalog.ts` 中的阶段名称一致。文件包含年份、同年事件及每条事件的三个必填章节：`背景`、`事件经过`、`历史影响`。

```md
# 唐

## 公元 755 年

### 安史之乱爆发

- 类型：军事、政治
- 人物：安禄山、唐玄宗
- 重要度：1
- 出处：《资治通鉴》卷二百一十七

#### 背景

……

#### 事件经过

……

#### 历史影响

……
```

`公元前`年份会自动按负数参与排序；同一年内事件的文档顺序即 A/B/C 展示顺序。

`出处` 可选，写明史料来源（如《资治通鉴》卷数），会显示在事件详情底部。`重要度` 决定事件从哪一级缩放开始出现：1 在全景级即可见，2 从朝代级起，3 只在年份级出现；不写按 3 处理。同一年的第一件事件必须是该年重要度最高的事件，否则构建失败。朝代起止年份在 `src/lib/timeline/catalog.ts` 的 `dynastyStartYears` 中维护，事件年份必须落在所属朝代区间内。

## 验证与构建

```powershell
npm.cmd run test:unit
npm.cmd run test:e2e
npm.cmd run build
```

## Cloudflare Pages

连接 GitHub 仓库后，选择生产分支 `main`，设置：

- Build command：`npm run build`
- Build output directory：`dist`
- Node.js：使用 Cloudflare Pages 当前支持的 LTS 版本

Pages 仅发布静态资源，不使用 SSR、Pages Functions 或数据库。上线后仍需在中国大陆不同地区、不同运营商网络下实际测试加载、朝代索引、搜索、筛选和同年展开；未完成实测前不应承诺访问稳定性。
