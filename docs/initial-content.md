# 初始内容

2026-10-30 批次含四种语言、四个模块各 60 条，共 960 条。原始 Markdown 保存在 `content/initial-20261030/`，网站读取 `packages/database/src/starter-content.json`。只对缺少标题的条目提取正文开头作为标题，正文与 Bug/Patch 两段保留原文。活动的时间、预算和出门标记按中文原文整理，四语共用。

标签保留全部 76 个新定义及四语名称，并保留 32 个不重复的旧标签。语义相近的旧名称并入别名，不能把“独处”归为“孤独”。多类别、多情境通过 `categoryTags`、`conditionTags` 参与匹配。

PostgreSQL 与本地文件存储使用 `initial-20261030` 批次一次性替换 `seed=true` 记录；重复启动不会重新添加已经删除的条目。Cloudflare 使用 D1 迁移 `0005_new_starter_content.sql`。用户投稿不在替换范围。

本地完整剧情保留在可拆卸的 `story-game` 目录。此次 GitHub 与 Cloudflare 发布版本不包含该目录，`optional-experience.ts` 接入 `story-placeholder.tsx`，只展示入口图标与短暂的制作中提示。
