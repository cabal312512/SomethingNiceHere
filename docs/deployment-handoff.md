# 部署交接：Something Nice Here

这是同一套源码的可迁移部署包，包含已构建的网页、管理后台、Node API 和 Cloudflare API。不是把一个静态目录上传到任意平台就能获得完整服务；部署方须根据平台选择已有入口，配置 PostgreSQL、域名和环境变量。此次未向任何云平台发布。

## 包内入口

| 目标 | 使用方式 |
| --- | --- |
| 阿里云 / VPS / Replit / Node | 项目根目录运行 `node --env-file-if-exists=.env apps/api/dist/server.js`；API 同时托管 `apps/web/dist`，含 `/admin/` |
| Docker | 使用 `docker/Dockerfile`；它从源码重新构建 |
| Vercel | 导入项目根目录，使用 `vercel.json` 和 `api/[...path].ts` |
| Netlify | 导入项目根目录，使用 `netlify.toml` 和 `netlify/functions/api.ts` |
| Cloudflare | Workers + Static Assets，使用 `wrangler.jsonc`；静态资源在 `apps/web/dist`，源入口在 `apps/api/src/adapters/cloudflare.ts`，也附预构建 `apps/api/dist/cloudflare.js` |

Node 运行预构建产物不需要安装项目依赖。保留目录结构并从根目录启动。Node 要求 22.12+，建议使用 24。

源码构建：使用根目录 `package.json` 指定的 pnpm 版本，执行 `pnpm install --frozen-lockfile`、`pnpm build`。不要只发布 `apps/web/dist`：投稿、匿名身份和后台都需要 API。

## 必须重新配置的环境

- `APP_ENV=production`
- `APP_ORIGIN`：实际 HTTPS 网站来源，例如 `https://your-domain.example`。
- `DATABASE_URL`：部署环境可访问的 PostgreSQL 连接串。无数据库时生产服务会拒绝启动。
- `SESSION_SECRET`：至少 32 字符的独立随机密钥；迁移已有站点时保留原值，以保持现有会话校验一致。
- `ADMIN_USERNAME`、`ADMIN_PASSWORD_HASH`：必须成对配置。后者为 Argon2id 哈希，不是明文密码；可在安全环境运行 `pnpm admin:account` 生成，参阅管理员文档。
- Node：按环境配置 `HOST`、`PORT`。仅在可信反向代理后开启 `TRUST_PROXY=true`，Node 端口应限制为代理可访问。
- `ADMIN_TOKEN`：可选的独立命令行管理密钥，不是网页管理员密码，也不是开启网页后台的必要条件。

模板在 `.env.example`。包里没有真实 `.env`、密码、Cookie、恢复凭据或数据库内容。平台变量和 Secret 应由部署方设置，不能写入前端。

## 数据库与路由

新数据库首次初始化自动执行迁移，并填充四语演示投稿；`seed_batches` 防止重启后重新填回已彻底删除的演示内容。也可预先执行 `pnpm db:setup`。已有数据库必须保留迁移历史，不可修改已执行的迁移文件。

若要迁移本机已有真实数据，需要用户另外提供数据库备份，通过 `pg_dump` / `pg_restore` 迁移。此包不包含这些数据，也不包含本机便携 PostgreSQL。

前端与 `/api/*` 使用同一来源；`/admin/` 也要能访问同源 API。Cloudflare 使用可连接的 PostgreSQL，可选 Hyperdrive，不使用 D1。Vercel / Netlify 使用适配云函数的数据库连接方式。部署方按所选平台验证网络、连接池及运行时限制。

## 当前验证与交接范围

本地已构建并检查本次 UI 交互，包括三个点的信息层、关闭行为、表单滚动区域及电脑/手机布局。平台账户、域名、TLS 和远程数据库尚未部署实测。

部署后确认：四语页面和 `/admin/` 可访问，匿名投稿与找回正常，Cookie 和来源校验正常，重启后数据仍存在，回收站可恢复及彻底删除，小游戏正常。自动审核是词库和规则过滤，不是完整 AI 语义审核。

更多说明：[部署](deployment.md)、[数据库](database-workbench.md)、[管理员](admin-guide.md)、[审核](moderation-guide.md)。包根目录的 `RELEASE-MANIFEST.json` 列出了交付文件和 SHA-256 校验值。
