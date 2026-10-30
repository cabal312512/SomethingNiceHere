# 初始内容

2026-10-30 批次含四种语言、四个模块各 60 条，共 960 条。原始 Markdown 保存在 `content/initial-20261030/`，网站读取 `packages/database/src/starter-content.json`。标题选填：缺标题的条目不再提取正文，仅给 24 组补写简短四语标题，见 `title-overrides.txt`；612 条不设标题，原有 252 个标题保留，正文与 Bug/Patch 两段保留原文。活动的时间、预算和出门标记按中文原文整理，四语共用。

标签保留全部 76 个新定义及四语名称，并保留 32 个不重复的旧标签。语义相近的旧名称并入别名，不能把“独处”归为“孤独”。多类别、多情境通过 `categoryTags`、`conditionTags` 参与匹配。

PostgreSQL 与本地文件存储使用 `initial-20261030` 批次一次性替换 `seed=true` 记录；重复启动不会重新添加已经删除的条目。Cloudflare 使用 D1 迁移 `0005_new_starter_content.sql`。用户投稿不在替换范围。

标题修订另用 `initial-optional-titles-20261030-v1` 标记，只对 ID、系统内容标记与旧标题均匹配的记录更新标题及版本，不重建内容或历史记录。PostgreSQL 跳过管理员编辑过的条目；本地文件存储保留已更改标题。D1 使用独立迁移 `0006_starter_titles.sql`，不改已执行的旧迁移。无标题正文不渲染空标题标签，来源标记独立显示；投稿接口缺省标题归一为空字符串，仍限制正文长度。

本地完整剧情保留在可拆卸的 `story-game` 目录。此次 GitHub 与 Cloudflare 发布版本不包含该目录，`optional-experience.ts` 接入 `story-placeholder.tsx`，只展示入口图标与短暂的制作中提示。
