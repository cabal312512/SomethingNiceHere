# 架构与扩展约定

## 边界

```text
Astro page → React island → typed API client → Hono route
                                            ↓
                                       GardenService
                                            ↓
                                    Repository interface
                                       ↙           ↘
                              Local JSON         Drizzle → PostgreSQL
```

Astro 构建五个静态文档：中文、英文、日文、韩文与 404。页面外壳和首次扉页可直接呈现；工作台是一个需要共享布局状态的 React island。投稿、小口袋、水面互动独立代码分包，主界面不加载游戏引擎。没有额外状态库、Redis、消息队列或云厂商客户端。

`packages/domain` 只依赖类型契约，不引用 Hono、React、Drizzle 或环境变量。真正需要隔离的是 Repository；没有给每个函数加无意义的 service/factory 层。

HTTP 层检查来源、匿名身份、CSRF、大小和限速；Zod 负责输入校验；Domain 决定匹配、审核状态和可见性；Repository 负责持久化与原子操作。前端只通过 `@snh/api-client` 调用 API，`AppType` 由 Hono 链式路由推导。

## 数据模型

- `sessions`：永久匿名身份，数据库只保存最初凭证的 SHA-256，Cookie 保存高熵原始凭证；profile/geo 保存词条与来源设置。旧 expires_at 字段不再决定有效性或删帖。
- `credentials`：浏览器别名凭证与恢复钥匙的哈希，关联原身份，支持多个浏览器及私有备份找回。
- `content`：四类内容共用表。可检索属性有独立列；特定内容字段在有类型约束的 JSONB 中。状态、时间与所有者不接受客户端指定。
- `borrows`：内容与匿名身份组合唯一，完成状态只能前进。再次借走不会重复计数，也不会清除已完成状态。
- `reports`：同一匿名身份对同一内容只能贡献一次举报。
- `rate_limits`：所有生产实例共用的原子计数，带过期索引；不依赖单个函数实例内存。

内容状态：`pending → published/rejected`。三名不同匿名访客举报后暂时 `hidden`，等待重新审核。匿名身份不是实名身份，因此该阈值仅用于暂时隐藏，不作永久封禁。

内容展示按语言、时间和硬性约束筛选；不会为了给出结果而放宽花费或出门限制。初始内容所有语言独立，用户投稿不伪造翻译。当前查询候选上限 200 条；规模增大时可把过滤字段提升为有索引的列，并在 Repository 内执行更完整的条件查询。

## 扩展一个模块

1. 在 contracts 添加数据契约，而不是在两端手写重复类型。
2. 在 domain 添加业务规则；只有存储能力确实增加时才扩展 Repository。
3. 同步实现本地与 PostgreSQL 适配器，补上业务/权限测试。
4. Hono route 调用业务服务，前端通过 RPC 客户端使用。
5. 在 web/features 下实现交互并提供中、英、日、韩文。较大模块使用 `React.lazy`。

样式由 CSS tokens 与 Tailwind 4 管线管理。扉页与主页共用用户指定的天空草地全屏背景；界面使用蓝绿透明玻璃、边缘高光与分层投影。CSS 绘制钟面、透镜和信封等装饰，Motion 负责短距离位置过渡、轻微指针倾斜和物件动画。进入主页后停止背景指针位移，避免持续重算大面积玻璃。根视口固定，只有模块或弹窗内部滚动。首页只保留模块名称和必要操作，内容在展开后呈现。减少动态效果设置会关闭视差和倾斜，触屏不使用悬停动效。没有外部字体、统计代码、CDN 图片或自动播放声音。

## 本地文件适配器的范围

开发 JSON 使用顺序写入和临时文件原子重命名，适合单进程、少量本地数据。不支持多进程共享写入。正式环境缺少 PostgreSQL 会直接拒绝启动，不会悄悄退回开发存储。

Node 启动、Serverless 冷启动、Worker isolate 首次初始化会自动检查迁移及种子；也可提前执行 db:setup。SQL 随服务端打包，通过 PostgreSQL 事务锁串行初始化；不在每个普通 HTTP 请求重复初始化。初始内容 ID 固定，重复 seed 不会覆盖运营内容或重新发布已隐藏内容。

具体表字段、迁移与身份恢复参见 [数据说明](data-guide.md)。本机已迁入真正的 PostgreSQL，JSON 适配器保留用于无数据库开发。

## 体积策略

只有一张本地图像；系统字体；交互按需分包；水面用浏览器原生 Canvas；Node API 用 esbuild 打成一个 ESM 文件。Docker 运行层只复制生产产物。开发依赖、源码提示词、测试缓存和包存储都不放进运行层。

浏览器可选支持一个 WebMCP 导航工具 `open_garden_corner`，只打开现有模块，不会投稿或执行删除。普通浏览器没有该接口时没有影响。
