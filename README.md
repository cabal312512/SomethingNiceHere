# Something Nice Here

一个温馨、通透的小网站，留住日常的小事，分享一点善意。

- 四个角落：借我十分钟、今天捡到了什么、快乐补丁、以后有人会遇见。
- 小广场作为新主页，四个体验收进「小功能」；「下一句」支持三天期限的私密随机接力、匿名或昵称、长期参与记录与完整故事后台管理。
- 液态玻璃界面与解压小游戏，适配电脑和手机，支持中、英、日、韩四种语言。
- 匿名使用与可选注册登录并存；支持小口袋合并、个人数据备份和账号恢复码。
- 独立管理后台，包含自动审核、举报处理、数据库管理和可恢复的回收站。
- 投稿语言自动识别；后台可调整各语言内容的展示概率，并导出或恢复整站数据。
- 一起画：通过 WebSocket 同步的大画布、创意画笔、便签和摆件；后台可冻结、保存和恢复。

## 本地启动

需要 Node.js 22.12+。Windows 双击 `启动网站.cmd`，按提示配置后访问 **http://127.0.0.1:4321/**。

也可以使用命令行：

```sh
pnpm install --frozen-lockfile
pnpm dev
```

配置参考 `.env.example`。正式环境使用 PostgreSQL；首次初始化自动建表并填充演示内容。代码按前端、API 和数据库分层，提供 Node、Cloudflare、Netlify、Vercel 等部署入口，具体配置见部署说明。

## 维护

- [产品与设计取舍](docs/product-principles.md) · [视觉与交互](docs/design.md)
- [小广场与下一句：玩法、后台和数据实现](docs/plaza-relay.md)
- [心情小记：画纸、物理积木、私人记录和后台](docs/mood-journal.md)
- [一起画：工具、实时同步、后台和部署条件](docs/shared-canvas.md)
- [部署与架构](docs/deployment.md)
- [数据保存与身份找回](docs/data-guide.md)
- [后台与审核](docs/admin-guide.md) · [自动审核规则](docs/moderation-guide.md)
- [数据库启动、管理与备份](docs/database-workbench.md)
- [中文项目学习手册](项目学习手册/index.html)（下载后用浏览器打开）

仓库只保存源码及必要资源，不包含密钥、真实用户数据、数据库程序、依赖或本地备份。GitHub 代码备份不能代替数据库备份。
