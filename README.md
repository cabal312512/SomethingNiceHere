# Something Nice Here

一个温馨、通透的小网站，留住日常的小事，分享一点善意。

- 四个角落：借我十分钟、今天捡到了什么、快乐补丁、以后有人会遇见。
- 液态玻璃界面与解压小游戏，适配电脑和手机，支持中、英、日、韩四种语言。
- 匿名使用与可选注册登录并存；支持小口袋合并、个人数据备份和账号恢复码。
- 独立管理后台，包含自动审核、举报处理、数据库管理和可恢复的回收站。

## 本地启动

需要 Node.js 22.12+。Windows 双击 `启动网站.cmd`，按提示配置后访问 **http://127.0.0.1:4321/**。

也可以使用命令行：

```sh
pnpm install --frozen-lockfile
pnpm dev
```

配置参考 `.env.example`。正式环境使用 PostgreSQL；首次初始化自动建表并填充演示内容。代码按前端、API 和数据库分层，提供 Node、Cloudflare、Netlify、Vercel 等部署入口，具体配置见部署说明。

## 维护

- [部署与架构](docs/deployment.md)
- [数据保存与身份找回](docs/data-guide.md)
- [后台与审核](docs/admin-guide.md) · [自动审核规则](docs/moderation-guide.md)
- [数据库启动、管理与备份](docs/database-workbench.md)

仓库只保存源码及必要资源，不包含密钥、真实用户数据、数据库程序、依赖或本地备份。GitHub 代码备份不能代替数据库备份。
