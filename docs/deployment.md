# 平台迁移说明（尚未部署）

业务代码、数据契约与 Drizzle schema 共用。前端是标准静态文件，API 基于标准 Request/Response，平台代码集中在入口。部署文件已经写好；账户、域名、数据库与平台实测留到选定服务时完成。

## 所有正式部署共用

「一起画」的实时连接由常驻 Node 服务提供，目前按一个 Node 进程部署。下方列出的普通 HTTP Serverless 入口不会自动提供这个 WebSocket 服务；需要完整使用此功能时选择 Node / Docker 部署，详情见 [一起画部署条件](shared-canvas.md#部署条件)。

```dotenv
APP_ENV=production
APP_ORIGIN=https://your-domain.example
DATABASE_URL=postgresql://user:password@host:5432/database
SESSION_SECRET=至少32字符的独立随机密钥
ADMIN_TOKEN=另一条至少32字符的随机管理密钥
```

请使用密码管理器或 `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` 创建随机值，不要照抄文字占位符。管理密钥可暂时不配置，此时管理接口关闭。

先创建数据库，再在有连接权限的环境运行：

```sh
pnpm db:setup
pnpm build
```

迁移使用 Drizzle 的 SQL/journal，并自动打包进入服务端。Node 启动或云端实例首次初始化自动建表和填充种子，也可通过 db:setup 提前完成。事务锁防止并发重复初始化，seed 不覆盖已有内容；普通请求不重复运行初始化。日后修改 schema 后用 `pnpm db:generate` 创建新迁移，不删除旧迁移。

## 平台对应

| 平台                    | 静态页面                           | API 入口                                   | 需要配置                                                        |
| ----------------------- | ---------------------------------- | ------------------------------------------ | --------------------------------------------------------------- |
| Node / 阿里云 ECS / VPS | Node 同源托管 `apps/web/dist`      | `apps/api/dist/server.js`                  | HTTPS 反向代理、PostgreSQL、环境变量                            |
| Docker                  | 多阶段镜像复制静态文件             | 同上                                       | `docker/Dockerfile`、数据库、域名与 TLS                         |
| Vercel                  | `vercel.json` 指向 `apps/web/dist` | `api/[...path].ts`，标准 fetch 函数        | 项目根目录、环境变量、数据库连接池                              |
| Netlify                 | `netlify.toml` 的 publish 目录     | `netlify/functions/api.ts`，Node Functions | 环境变量、数据库连接池；不是 Deno Edge Function                 |
| Cloudflare Workers      | Worker Static Assets               | `apps/api/src/adapters/cloudflare.ts`      | `wrangler.jsonc`、nodejs_compat、PostgreSQL/Hyperdrive、Secrets |
| Replit                  | 生产 Node 进程同源托管             | `.replit` production run                   | Secrets、PostgreSQL、端口映射                                   |

平台 CLI 没有预装，选定平台后再添加到本项目开发依赖。不必为了“兼容”现在就安装每家平台的 SDK。

### 普通 Node 与阿里云

在项目根目录运行 `pnpm start`。生产环境设置 `APP_ENV=production`、`HOST=0.0.0.0` 或绑定仅反向代理可访问的地址。对公网提供 HTTPS，由 Caddy/Nginx 转发到 8787，示例见 `docker/Caddyfile.example`。只暴露反向代理端口，数据库端口不开放公网。

只需传输 `apps/api/dist` 与 `apps/web/dist` 即可运行构建后的单文件 API，不需要在运行服务器安装前端开发工具。始终保持上述相对目录与工作目录。

### Docker

本机没有安装或启动 Docker。以后选用时：

```sh
docker compose up -d postgres
pnpm db:migrate
pnpm db:seed
docker compose --profile production up -d --build
```

`.env` 需要 `POSTGRES_PASSWORD`。在宿主机迁移时，`DATABASE_URL` 指向 localhost；Compose 网站容器会改成内部 `postgres` 服务地址。Docker 数据绑定在 `.data/docker-postgres`，与本机 Windows 版 `.data/postgres` 分开，不能直接混用。Docker 镜像由 Docker 自己管理，镜像存储位置需在 Docker 设置中决定，这里未改动系统 Docker 设置。

### Vercel / Netlify

选择项目根目录，安装命令使用 pnpm，静态产物为 `apps/web/dist`。根目录平台配置已经包含入口。不要只上传 dist 后期待投稿工作：API 函数也需要一起部署。

同一域名通过 `/api/*` 访问后端，避免跨站 Cookie 与复杂 CORS。预览环境应使用独立数据库、独立密钥和匹配的 `APP_ORIGIN`。静态 HTML 的 CSP hash 已包含；Netlify 同时使用生成的 `_headers`。

### Cloudflare

选择 Workers + Static Assets，而非仅上传 Pages 静态目录。构建后按 `wrangler.jsonc` 发布。绑定名 `ASSETS`，API 路径先进入 Worker。

在平台保存 `APP_ORIGIN`，把数据库连接和密钥作为 Secret。可配置 `HYPERDRIVE` binding：入口优先使用其 `connectionString`，否则使用 `DATABASE_URL`。每个请求创建短连接客户端并在 `waitUntil` 关闭，不跨请求复用 Worker 的 socket；核心 Domain 不知道 Hyperdrive 的存在。

选定 Cloudflare 后再根据所用数据库的网络可达性、TLS 和平台当前额度做实际部署验证。没有把 PostgreSQL 擅自替换成 D1，因此离开 Cloudflare 不需要重新写 schema。

## 本地模式数据迁往 PostgreSQL

本机已使用 PostgreSQL 18.6，JSON 数据通过 scripts/import-local-data.ts 在事务中迁入，身份和原记录均保留。新机器仍可用 pnpm db:import-local 导入自己的旧本地文件，但应先备份并确认连接目标。跨服务器迁移现在应使用兼容版本的 pg_dump/pg_restore，不复制运行中的数据库目录。个人 JSON 副本不能取代整库迁移。详见 [数据说明](data-guide.md)。

## 本次验证边界

类型检查、构建、安全测试和浏览器流程已在本机执行；真实 PostgreSQL 的初始化、并发操作、恢复凭证和保存已测试。云平台尚未发布，Docker 与远程连接也不能仅凭本机通过就宣称已验证；选择平台后还需要验证 Cookie、安全头、连接池、迁移、冷启动和持久化。不会在未配置数据库时将生产服务降级为本地 JSON。

参考的官方接口：[Astro React](https://docs.astro.build/en/guides/integrations-guide/react/)、[Hono Node](https://hono.dev/docs/getting-started/nodejs)、[Vercel Node fetch 入口](https://vercel.com/docs/functions/runtimes/node-js)、[Netlify Functions API](https://docs.netlify.com/build/functions/api/)、[Cloudflare Postgres.js](https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/postgres-drivers-and-libraries/postgres-js/)。
