window.SNH_CHAPTERS = window.SNH_CHAPTERS || [];
window.SNH_CHAPTERS.push(
  {
    id: 'backup-recovery',
    order: 90,
    title: '备份恢复：把“能导出”变成“敢恢复”',
    subtitle: '从压缩文件、校验与预览，到数据库事务和多实例边界',
    minutes: 24,
    level: '核心',
    tags: ['备份', '事务', '校验', '恢复', '运维边界'],
    sources: [
      { path: 'apps/api/src/backup.ts', label: '导出、预览令牌、大小限制与恢复协调' },
      { path: 'apps/api/src/app.ts', label: '应用实例、请求大小与来源检查' },
      { path: 'packages/contracts/src/backup.ts', label: '严格的备份文档与确认请求契约' },
      { path: 'packages/database/src/backup-postgres.ts', label: '14 张业务表、结构指纹与 PostgreSQL 事务' },
      { path: 'packages/database/src/backup-validation.ts', label: '结构、唯一性和外键校验' },
      { path: 'packages/database/src/backup-memory.ts', label: '本地快照与失败回退' },
      { path: 'apps/admin/src/Backup.tsx', label: '先下载、再预览、再确认的界面' },
      { path: 'apps/api/src/security.ts', label: 'SHA-256 与随机令牌实现' },
      { path: 'apps/api/src/adapters/cloudflare.ts', label: '逐请求创建应用的部署边界' },
      { path: 'apps/api/src/adapters/serverless.ts', label: '温实例复用与初始化生命周期' },
      { path: 'scripts/backup-database.mjs', label: '独立的 pg_dump 数据库备份' }
    ],
    sections: [
      {
        id: 'backup-meaning', title: '先认清你手里是哪一种备份', level: '必须理解',
        html: `<p>想象你要搬一家小店。Git 保存的是装修图纸，数据库保存的是订单和客户记录，服务器配置保存的是钥匙与地址。拿着图纸搬家，柜台里的账本不会自己出现。这个项目里也有三种容易被叫成“备份”的东西，恢复范围并不相同。</p>
        <table><thead><tr><th>东西</th><th>保存什么</th><th>不能据此承诺什么</th></tr></thead><tbody><tr><td>个人小口袋导出</td><td>个人副本及找回相关信息，走个人接口</td><td>不能恢复其他用户、全站后台设置或整库</td></tr><tr><td>后台全站 .json.gz</td><td>应用约定的 14 张业务表快照</td><td>不含数据库结构、迁移账本、环境配置、图片文件和浏览器本地数据</td></tr><tr><td>数据库 .dump</td><td>脚本调用 pg_dump 生成的 PostgreSQL 自定义格式备份</td><td>不能直接上传到后台的 gzip JSON 导入入口；具体恢复由数据库工具承担</td></tr></tbody></table>
        <p>后台备份表包括 <code>sessions</code>、<code>credentials</code>、<code>accounts</code>、<code>content</code>、<code>borrows</code>、<code>receipts</code>、<code>reports</code>、<code>auth_sessions</code>、<code>admin_sessions</code>、<code>admin_audit</code>、<code>site_controls</code>、<code>seed_batches</code>、<code>rate_limits</code> 和 <code>tags</code>。这里 sessions 更接近长期数据身份；登录态另有自己的表，不能看到 session 一词就一概当成“登录”。</p>
        <aside class="callout"><strong>负责人的判断：</strong>恢复是完整替换，不是把缺少的数据补进去。备份之后的新投稿、账号修改和设置可能被覆盖；先确认恢复时间点，再考虑按钮怎么点。</aside>`
      },
      {
        id: 'backup-envelope', title: 'gzip、哈希、签名、加密分别解决什么', level: '必须理解',
        html: `<p>本站导出可以理解为“把账本装进信封，再压缩”：外层包含固定格式标记 <code>snh-site-backup</code>、格式版本 1、导出时间、快照和校验值。快照内有存储类型、结构指纹和各表行数据。gzip 缩小文件体积；它不要求密码，拿到文件的人可以解压读取。</p>
        <pre><code>{
  "format": "snh-site-backup",
  "formatVersion": 1,
  "createdAt":  /* 导出时间戳 */,
  "snapshot": { "storage": "postgres", "schema": "结构指纹", "tables": [] },
  "checksum": "对其余指定字段计算的 SHA-256"
}</code></pre>
        <p>这是一段结构示意，注释和省略值使它不能当成实际 JSON 文件上传。代码对格式、版本、时间与整个 snapshot 的序列化结果计算 SHA-256，因此这些元信息也参与校验。文件损坏或内容变化后，旧校验值通常就不匹配。</p>
        <table><thead><tr><th>概念</th><th>白话解释</th><th>当前备份</th></tr></thead><tbody><tr><td>压缩</td><td>把相同信息装得更紧</td><td>有 gzip</td></tr><tr><td>哈希校验</td><td>为内容算一张摘要，检查是否变化</td><td>有 SHA-256</td></tr><tr><td>加密</td><td>没有钥匙就难以读出内容</td><td>备份文件本身没有加密</td></tr><tr><td>带密钥认证或签名</td><td>校验内容，并证明它来自持有特定密钥的一方</td><td>备份 checksum 不是这种认证</td></tr></tbody></table>
        <p>攻击者若能重写文件，也能重算普通 SHA-256。所以通过 checksum 只是一道完整性检查，后面仍须检查权限、格式和数据关系。备份包含联系邮箱、密码哈希和恢复凭据哈希等私密信息；密码哈希也不是适合公开的数据。不要把压缩包当作普通演示素材提交仓库或传给 AI。</p>`
      },
      {
        id: 'backup-preview', title: '为什么要先预览，再拿一次性令牌确认', level: '必须理解',
        html: `<div class="flow"><span>先下载当前数据</span><span>→ 上传文件</span><span>→ 校验并生成预览</span><span>→ 查看表数量与覆盖警告</span><span>→ 明确确认</span><span>→ 服务端恢复</span></div>
        <p>前端 <code>Backup.tsx</code> 记住本次下载动作后才开放导入，并在最后要求勾选覆盖确认。这帮助人避免误操作，但浏览器只能知道“发起了下载”，不能证明文件已经完整保存。服务端也没有要求提供一张“已下载证明”，因此这道门槛属于交互流程，真正的权限判断仍在后端。</p>
        <p>上传预览不会执行表数据替换。服务端解压、解析、检查 checksum 和仓库兼容性，返回导入记录数、当前记录数、警告和随机 token。token 与发起预览的<strong>这一次管理员登录</strong>绑定，而不是仅与用户名绑定；同一个管理员另开一次登录也不能直接借用。</p>
        <p>预览有效期是十分钟。同一登录重新预览会替换旧预览，取消会删除暂存。确认接口要求 <code>{ token, confirm: true }</code>，在等待数据库恢复之前先删除 token，降低并发重放机会。恢复失败后也应重新预览，而不是期待旧 token 一直有效。表数量对比只是辅助决策，不会证明每条业务内容都符合你的恢复意图。</p>
        <aside class="callout"><strong>“预览不改数据”的准确范围：</strong>预览不替换业务快照；一次 API 请求仍可能更新限流等运行记录。讨论副作用时要说清你指的是业务数据还是所有物理行。</aside>`
      },
      {
        id: 'backup-validation', title: '导入文件是数据，不能变成任意 SQL', level: '面试重点',
        html: `<p>你在 MySQL 里见过外键和唯一约束，这里思想相同：账号引用的身份应存在，同一个唯一字段不能出现冲突。导入不仅需要“JSON 能解析”，还需要结构、字段、类型和关系都符合当前仓库。</p>
        <p>外层上传上限是 <strong>32 MiB</strong>，解压后上限是 <strong>128 MiB</strong>。MiB 以 1024 为单位，所以不能简单和厂商页面的十进制 MB 视作完全一致。压缩后很小的文件也可能解开后非常大；分开限制两个阶段是为了控制这种风险，不代表整个进程的峰值内存只会占 128 MiB，解析对象、复制和临时缓冲还需要空间。</p>
        <p>仓库的 <code>schema</code> 是根据受控结构描述算出的指纹。PostgreSQL 版本结合表、列、约束与数据形状；local 仓库有自己的结构描述。存储类型或结构指纹不匹配会拒绝导入，因此 local 备份不能因为“同样是 JSON”就直接恢复到 PostgreSQL。这里的兼容性指纹也不是 <code>fingerprint.ts</code> 中投稿去重用的内容指纹，名字相近、用途不同。</p>
        <p>PostgreSQL 导入只遍历代码里的表白名单。上传的表名和列名不拿来拼成可执行 SQL，值使用参数传入。校验还会拒绝缺表、重复表、未知字段、错误类型、唯一键冲突和悬空外键。即使有人重算了 checksum，也不能因此让任意表或任意字段获得信任。</p>`
      },
      {
        id: 'backup-atomicity', title: '事务保证“全成或全退”，它的边界在哪里', level: '面试重点',
        html: `<p>数据库事务像一次盖章：把相互依赖的步骤合成一个提交单位。PostgreSQL 快照在 repeatable read 的只读事务中逐表导出，避免前后读取到不相容的时间切片。恢复先复制并验证输入，再在一个事务中锁定这 14 张表，按依赖的反方向删除，按正方向插入，最后撤销登录会话。</p>
        <div class="flow"><span>验证快照</span><span>→ 开事务与加表锁</span><span>→ 删除旧行</span><span>→ 分批插入</span><span>→ 清登录会话</span><span>→ 一次提交</span></div>
        <p>某一步失败时，数据库回滚这个事务，不把“删掉一半、插入一半”当作成功结果留下。<code>auth_sessions</code> 和 <code>admin_sessions</code> 在同一次提交中清空，所以恢复后的账号和后台需要重新登录。匿名身份、浏览器与恢复凭据、账号密码哈希仍保留；“注销登录”并不等于“删除全部身份”。如果数据库已提交、响应却在网络中丢失，前端报错不证明已经回滚，应重新核对状态，不能盲目重复恢复。</p>
        <p>local 路径通过替换内存状态并持久化，持久化失败则换回旧状态；本地文件写入使用临时文件再重命名。它有自己的恢复策略，不能直接称为 PostgreSQL 事务。两种实现共享业务接口，不代表底层并发与崩溃保证完全相同。</p>
        <p>API 还有应用实例内的恢复标记：恢复时拒绝新请求，等待已有请求退出，等待超过十五秒则报忙。这减少同一实例的冲突；数据库锁保护表替换。它们都不是跨所有实例的一套完整维护模式，其他实例的请求、外部服务和浏览器本地状态仍须单独考虑。</p>`
      },
      {
        id: 'backup-runtime', title: '一个容易被忽略的上线限制：预览只在内存里', level: '选读',
        html: `<p>预览存在 <code>createBackupFeature</code> 创建的 Map 中，最多保留两个预览，暂存的展开字节总量也受 128 MiB 限制。它不是数据库表，更不是共享缓存。进程重启会丢失，负载均衡把下一步请求送到另一个实例也可能找不到。</p>
        <p>从当前代码推导，Node 单实例长期持有同一个应用，符合这套预览流程的基本前提。serverless 入口在温实例中复用应用，但不能保证两次请求落到同一实例。Cloudflare 入口则在每个 API 请求里创建应用，预览 Map 不会自动跨请求保留；不能仅凭存在适配器就承诺这条恢复流程在那里可用。</p>
        <aside class="callout"><strong>这是源码分析结论，不是云端实测结果。</strong>若要支持多实例，需要设计共享暂存、会话绑定、到期清理、一次消费和恢复协调，并在目标平台验证。把 Map 换成一个共享对象名称并不能自动补齐这些语义。</aside>
        <p>备份文件大时还应实际测量导出耗时、压缩开销、服务器内存、上传网关限制和锁表时间。仓库里没有这些规模的生产测量结果，面试中不要凭空补上“支撑百万数据秒级恢复”。</p>`
      },
      {
        id: 'backup-ai', title: '你决定恢复目标，AI 帮你铺好验证路线', level: '交给 AI',
        html: `<p>可以让 AI 画调用链、比对表名单、找遗漏约束、设计故障注入和恢复演练清单。负责人必须明确目标环境、允许丢失的时间范围、停写窗口、兼容版本，以及恢复后如何判断业务正确。RPO 可理解为“最多接受丢多少时间内的数据”，RTO 是“多久恢复服务”；当前项目没有给这两个指标作保证。</p>
        <pre><code>请只读分析备份流程，不连接真实数据库、不执行恢复。
分别列出：文件校验、权限校验、事务边界、登录失效和多实例限制。
为每条结论标注源码位置，区分已实现、已有测试、仍需演练。
给出独立测试环境的演练方案，包含失败回滚与恢复后抽样核对。</code></pre>
        <p>你应能亲自解释：为什么这次需要整站回到昨天，而不是只恢复一条误删投稿；为什么导出成功还要做恢复演练；为什么一份含账号资料的备份应保存在受控位置。会说出这些取舍，比背下 gzip 调用语法更能体现掌控。</p>`
      }
    ],
    questions: [
      { q: '用一分钟介绍全站备份恢复的设计。', a: '后台把14张业务表序列化为带格式版本、时间、仓库结构指纹和SHA-256校验值的gzip JSON。导入先检查大小、结构与关系，再生成绑定当前管理员登录、十分钟过期的一次性预览令牌。确认后PostgreSQL在事务里完整替换业务数据，并撤销账号和后台登录态。它不包含服务器配置和迁移账本，也不是加密文件；预览暂存在实例内存，多实例部署还需要补齐。', followup: '如果恢复中途插入失败，哪些变化会一起回滚？' },
      { q: '有 SHA-256 校验就能证明备份没有被恶意修改吗？', a: '不能。普通哈希能发现内容和原校验值不一致，但修改者也能重算。它不提供保密性，也不证明文件来源。这个项目继续通过权限、结构和关系校验限制导入；若需要来源认证，应另行设计带密钥认证或签名。', followup: 'gzip、加密、哈希和数字签名各自解决什么问题？' },
      { q: '为什么先下载再导入仍不能算服务端安全保证？', a: '这是前端防误操作流程：界面记录已发起下载，再开放导入，但不能证明用户保存成功，也没有服务端下载凭据校验。服务端真正强制的是权限、来源、CSRF、输入验证和确认令牌。', followup: '如果有人直接调用恢复 API，哪些保护仍然生效？' },
      { q: '恢复后为什么账号要重登录，匿名内容却还在？', a: '永久数据身份、匿名凭据和登录会话不是同一层。恢复保留身份与账号哈希、匿名浏览器与恢复凭据，但在事务里删除 auth_sessions 和 admin_sessions，避免旧备份带回可用登录会话。', followup: '为什么删除登录会话不等于删除账号？' }
    ]
  },
  {
    id: 'testing-debugging',
    order: 100,
    title: '测试与调试：让“应该能用”变成有边界的证据',
    subtitle: '知道每类检查证明了什么，也知道绿灯没有证明什么',
    minutes: 23,
    level: '核心',
    tags: ['Vitest', 'Playwright', 'CI', '调试', '证据'],
    sources: [
      { path: 'package.json', label: '实际检查与构建脚本' },
      { path: 'vitest.config.ts', label: 'Node 环境与单元测试目录配置' },
      { path: 'playwright.config.ts', label: '浏览器、失败追踪和隔离服务器配置' },
      { path: '.github/workflows/ci.yml', label: 'CI 流水线及其环境配置' },
      { path: 'tests/unit/backup.test.ts', label: '6 个备份行为测试与故障注入' },
      { path: 'tests/unit/postgres.test.ts', label: '需要 TEST_DATABASE_URL 的真实数据库测试' },
      { path: 'tests/unit/api.test.ts', label: 'API 行为测试与回执断言案例' },
      { path: 'packages/database/src/memory.ts', label: '独立回执 ID、审核与公开过滤' },
      { path: 'tests/e2e/garden.spec.ts', label: '浏览器投稿、互动、找回和布局流程' },
      { path: 'scripts/dev.mjs', label: '浏览器测试避免继承真实数据库的处理' }
    ],
    sections: [
      {
        id: 'testing-levels', title: '先问“我想证明什么”，再选工具', level: '必须理解',
        html: `<p>“代码不报红”和“用户能完成操作”是两件不同的事。你以前写 Spring Boot 时，编译成功也不会自动证明数据库连通；这里 TypeScript、Vitest 和 Playwright 同样各有观察范围。测试不是一颗万能绿灯，而是一组针对具体风险的证据。</p>
        <table><thead><tr><th>检查</th><th>本项目入口</th><th>能提供的证据</th><th>主要遗漏</th></tr></thead><tbody><tr><td>静态规则</td><td>pnpm lint</td><td>检查代码模式与约定</td><td>不真正执行业务流程</td></tr><tr><td>类型检查</td><td>pnpm typecheck</td><td>TypeScript 和 Astro 层的类型一致性</td><td>网络数据和数据库仍可能在运行时出错</td></tr><tr><td>Vitest</td><td>pnpm test</td><td>函数、仓库和进程内 API 的行为</td><td>内存替身不能证明 PostgreSQL 锁和 SQL 行为</td></tr><tr><td>构建</td><td>pnpm build</td><td>前后台及服务端能生成产物</td><td>不证明线上配置和域名有效</td></tr><tr><td>Playwright</td><td>pnpm test:e2e</td><td>真实浏览器里点击、表单、路由与界面反馈</td><td>不覆盖所有设备、全部数据规模和部署平台</td></tr></tbody></table>
        <p>“单元”“集成”“端到端”按边界区分。纯函数单元测试只看局部；把路由、校验、领域和仓库接起来，已具有集成测试性质。本项目有些 API 测试虽然放在 <code>tests/unit</code>，仍通过 <code>app.request</code> 执行完整的进程内请求链。目录名字不能替代对测试实际边界的判断。</p>`
      },
      {
        id: 'testing-backup', title: '用备份测试理解“例子、断言、故障注入”', level: '必须理解',
        html: `<p>测试用例先造一个已知世界，做一件事，再对结果作断言。<code>backup.test.ts</code> 构造带身份、账号、投稿、标签和设置的测试仓库，并通过管理 API 操作它。测试中的生产模式配置用于检查规则；仓库依然是 <code>MemoryRepository</code> 的派生类，不会因为写了 production 就变成真实生产数据库。</p>
        <p>当前文件有六个 <code>it</code> 用例：鉴权与上传限制；完整导出、预览和恢复并撤销登录；拒绝损坏、不兼容和超大输入；令牌绑定及取消；十分钟过期；持久化失败回退。一个用例可能有很多断言，因此“六个用例”不是“只测试了六个字段”，也不是全项目测试总数。</p>
        <p>故障注入的意思是有意让依赖在指定位置失败。测试仓库在恢复特定标记后让 persist 抛错，断言业务状态回到原值且原后台登录仍有效。这比只测试正常恢复更能检查失败路径。不过它证明的是内存仓库的回退和 API 行为，不能代替真实 PostgreSQL 恢复事务的异常测试。</p>
        <aside class="callout"><strong>别把测试名字当覆盖率：</strong>名为“拒绝超大文件”的用例不代表各种解压炸弹、网关限制和内存峰值都测过。阅读输入、断言和运行报告，才能知道具体覆盖了哪些条件。</aside>`
      },
      {
        id: 'testing-postgres', title: '真实数据库测试为什么可能被跳过', level: '面试重点',
        html: `<p><code>postgres.test.ts</code> 从 <code>TEST_DATABASE_URL</code> 读取连接，并使用 <code>describe.skipIf(!url)</code>。没有这个变量，测试集合会跳过，不会自动去连接普通 DATABASE_URL。该组测试涵盖初始化与种子幂等、身份和导入、举报与反馈、标签并发等场景；不能把它概括成“覆盖所有 PostgreSQL 功能”。</p>
        <pre><code>const url = process.env.TEST_DATABASE_URL;
describe.skipIf(!url)('real PostgreSQL lifecycle', () =&gt; {
  // 只有提供专用测试数据库连接时才运行
});</code></pre>
        <p>当前 CI 会启动一次性的 PostgreSQL 17 服务，并把 <code>TEST_DATABASE_URL</code> 只传给 Vitest 步骤，因此账号合并、数据库管理、语言写入和事务等真实数据库测试也会执行。使用 <code>--no-file-parallelism</code> 顺序运行共享数据库的测试文件，避免测试数据互相干扰。本机直接运行 <code>pnpm test</code> 而未配置测试连接时，这些用例仍会跳过；不要把真实用户数据库当作测试库。浏览器测试另外使用隔离的本地数据，测试访客也各有独立地址，网站的实际限流规则仍然启用。</p>
        <p>如果将来补 CI，应准备可丢弃的专用库，明确迁移、初始化和清理方式，再确认报告中用例确实执行。真实数据库测试会写入数据，不能为了快速点亮绿灯把变量指到自己的日常库。对于本手册，不连接数据库、不运行恢复来“证明文档正确”；结论来自源码核对。</p>`
      },
      {
        id: 'testing-browser', title: '浏览器测试能看见用户路径，也会受环境影响', level: '必须理解',
        html: `<p>Playwright 像按脚本操作浏览器的验收员，打开页面、按按钮、填文字，再检查可访问名称、界面内容或布局。现有 garden 用例覆盖匿名入口、借用、完成与回执、投稿管理、语言切换、窄屏、口袋导出找回等。它比单看 React 函数更接近用户操作，但截图好看不等于服务端权限一定正确。</p>
        <p>配置默认桌面项目为 1440×1000，部分用例另切手机宽度。Windows 上检测到指定位置的 Edge 就使用它，否则按默认浏览器启动配置运行；CI 安装 Chromium。不能由此宣称 Safari、Firefox 或所有手机都经过实测。</p>
        <p>测试设置一个 worker、关闭完全并行，CI 失败允许重试一次，并保留失败 trace 和截图。trace 是操作、页面状态和相关请求的时间线，适合追查“按钮点到了哪里、请求何时失败”，不是修复本身。一次重试通过也值得关注：先看是否有竞争、动画时序、旧数据或选择器问题。</p>
        <p>测试服务器用 <code>pnpm dev</code> 独立启动，<code>reuseExistingServer: false</code> 避免复用可能连接真实数据的旧服务。传入 APP_ENV=test 与独立 DATA_DIR 后，开发脚本会删除继承来的 DATABASE_URL，使浏览器流程走隔离的本地数据路径。独立路径不等于每次都自动清空，仍要让用例处理自己创建的数据和固定标题冲突。</p>`
      },
      {
        id: 'testing-debugging-method', title: '调试从一条失败证据开始，别让 AI 猜一大片', level: '必须理解',
        html: `<div class="flow"><span>稳定复现</span><span>→ 找第一条相关失败</span><span>→ 定位请求与状态</span><span>→ 提出最小假设</span><span>→ 改一处验证</span><span>→ 检查相邻影响</span></div>
        <p>例如点“保存”后没有反馈，先在浏览器 Network 看请求是否发出，再看状态码和响应里的 error.code、requestId。没有请求，检查事件与表单校验；403 要区分会话、来源和 CSRF；400 查字段契约；409 查业务状态冲突；500 才继续结合 requestId 查服务端异常。别把“服务端拒绝”统称成“前端按钮坏了”。</p>
        <p>这些状态码只是定位入口，具体含义以错误码和实现为准。看服务器日志时保留必要的时间、请求 ID 和错误码，去掉 Cookie、令牌、连接串和个人资料。定位数据库差异时，先确认运行的仓库类型，避免拿内存实现的结果解释 SQL 行为。</p>
        <pre><code>复现：进入后台，完成预览，再点击确认。
观察：响应 409，error.code 为 BACKUP_EXPIRED。
待验证假设：令牌过期／登录已变／请求进入另一个实例。
下一步：核对预览时间、会话连续性及实例路由，不直接延长期限。</code></pre>
        <p>最小复现是保留导致问题所必需的步骤与数据。把整个项目扔给 AI 并说“全修好”，容易混入无关改动；给出复现、预期、实际、相关代码和限制，才更容易获得可以审查的修复。</p>`
      },
      {
        id: 'testing-obsolete-assertion', title: '真实代码阅读练习：绿灯也可能漏掉审核行为', level: '面试重点',
        html: `<p>在当前 <code>api.test.ts</code> 的回执用例中，提交一条普通回执后已经断言公开回执数量为 1。随后测试调用 <code>moderate(repo.state.borrows[0].id, 'receipt', 'published')</code>，再断言数量仍为 1。</p>
        <p>这里有个可核对的盲点：当前实现创建独立的 receipt.id，<code>moderate</code> 按这张回执表的 id 查找，找不到返回 false。测试却把互动 borrows 的 id 传进去，也没有断言 moderate 返回值。普通回执本来已经自动通过，数量保持 1 就算审核调用没有成功也能满足。因此这两次“数量是 1”不能证明手动审核动作发生。</p>
        <aside class="callout"><strong>证据表述：</strong>这是对现有源码断言强度的分析，不是假称本轮运行发现了失败。当前代码也不是“所有回执都先待审”；把普通回执的预期随意改成 0，会把旧业务假设重新写进测试。</aside>
        <p>更有说服力的测试设计是创建确实处于 pending 的回执，取它自己的 id，先确认公开接口看不到它，再执行审核并断言返回成功、状态改变和公开可见；若使用风险内容夹具，也应避免在报告里直接传播原文。本章只说明设计，不修改现有测试。</p>`
      },
      {
        id: 'testing-ci', title: 'CI 是自动检查流水线，不是自动质量认证', level: '面试重点',
        html: `<p>CI 是持续集成：每次 push 或 pull request 触发同一套可重复检查，尽早发现把代码合到一起后出现的问题。当前工作流依次安装锁定依赖、lint、typecheck、Vitest、build、安装浏览器、Playwright；失败时上传 test-results。它没有部署步骤，所以 CI 通过不会把网站自动发布。</p>
        <p>理解锁文件也很重要：<code>pnpm install --frozen-lockfile</code> 按提交的依赖解算结果安装，不让 CI 悄悄改锁文件。否则“我电脑能跑”可能只是恰好安装了另一批依赖。流水线绿灯还依赖触发是否发生、检查是否完整执行、环境变量是否正确、测试是否跳过以及断言是否有效。</p>
        <p>Vitest 配置里写了 coverage reporter，不等于日常 <code>pnpm test</code> 已开启覆盖率采集，更不代表已有某个百分比。没有本次运行报告就不要写“覆盖率 95%”“全部 200 项通过”。比较可靠的记录是：命令、代码版本、环境、通过或失败数量、跳过项和主要边界。</p>
        <p>变更验证从相关范围开始：改文案看页面与排版，改回执行为跑相关 API 和浏览器路径，改数据库恢复则需要相应仓库与失败路径。检查通过后，只有新变化或未解决风险才继续扩大验证，不必为了显得认真反复运行完全相同的命令。</p>`
      },
      {
        id: 'testing-ai', title: '给 AI 的不是“消灭红色”，而是验收标准', level: '交给 AI',
        html: `<pre><code>请诊断这条失败，不删除断言、不跳过用例，也不要改动业务规则凑结果。
先列出现行规则与测试假设哪里不一致，并引用相关源码。
提出最小修复，说明它会让什么真正行为改变。
运行与变化直接相关的检查，报告通过、失败、跳过和未验证范围。
如果需要真实数据库，只设计步骤，等待专用测试环境。</code></pre>
        <p>AI 适合缩小代码搜索范围、构造边界用例、分析 trace、补充错误定位线索。负责人决定测试的预期是否代表产品需求，审查修复是否只是放宽条件，并判断剩余风险能否接受。理解断言背后的业务承诺，比背下每个 expect 方法更重要。</p>`
      }
    ],
    questions: [
      { q: '用一分钟介绍项目的测试策略。', a: '项目用 lint 和类型检查尽早发现静态问题，Vitest 验证函数、仓库与进程内 API，Playwright 验证浏览器流程，CI 把这些检查与构建串起来。CI 还启动临时 PostgreSQL 并配置 TEST_DATABASE_URL，顺序执行真实数据库测试；本机没配这个变量时会跳过相关用例。浏览器测试使用隔离数据和独立访客地址，内容断言对照实际抽到的投稿，界面语言另行验证。仍不能因此声称真实数据库恢复的所有故障、所有云平台和所有设备都已覆盖。', followup: '为什么文件在 unit 目录里，也可能是集成测试？' },
      { q: '测试绿了，还会有什么问题？', a: '可能跳过了需要环境的用例，也可能断言只检查表面现象。回执测试里数量原本就是1，审核时即便传错了互动ID，数量仍可能不变；应断言正确回执的状态转换与审核返回值。绿灯证明执行到的断言成立，不能替代对断言质量的审查。', followup: '你会怎样设计一条能证明 pending 到 published 的用例？' },
      { q: '页面报错时你如何调试？', a: '先稳定复现，看请求是否发出、状态码和具体错误码，再用requestId对应服务端信息，确认运行环境和仓库类型。一次只验证一个假设，做最小修复，再检查相关路径。我会让AI帮助搜代码和解释日志，但不会把完整Cookie、密钥或真实数据交给它。', followup: '一个403为什么不能直接归因于未登录？' },
      { q: '覆盖率高为什么仍可能不可靠？', a: '覆盖率主要描述代码是否执行到，不证明断言有效，也不证明所有业务状态和并发时序都出现过。当前仓库仅配置了报告器，没有依据写出具体覆盖率。比数字更有用的是明确关键失败路径、真实环境差异和跳过范围。', followup: '备份恢复最应该测试的失败路径有哪些？' }
    ]
  },
  {
    id: 'deployment-git',
    order: 110,
    title: '部署、运维与 Git：代码之外，还有运行中的系统',
    subtitle: '分清开发与生产，守住配置、数据、版本和平台适配的边界',
    minutes: 24,
    level: '核心',
    tags: ['部署', 'Docker', '配置', '迁移', 'Git', '反向代理'],
    sources: [
      { path: 'package.json', label: 'Node、pnpm 与构建启动命令' },
      { path: 'scripts/dev.mjs', label: '三个开发进程与本地数据选择' },
      { path: 'scripts/build-api.mjs', label: '打包 Node 和 Worker 服务端产物' },
      { path: 'scripts/assemble-admin.mjs', label: '后台产物合入静态站点' },
      { path: 'apps/api/src/server.ts', label: 'Node 同源服务与可信代理配置' },
      { path: 'packages/config/src/env.ts', label: '生产环境强制条件' },
      { path: 'packages/database/src/initialize.ts', label: '事务锁、迁移账本与种子幂等' },
      { path: 'docker/Dockerfile', label: '多阶段构建和非 root 运行' },
      { path: 'compose.yaml', label: '数据库持久目录、端口与健康检查' },
      { path: 'docker/Caddyfile.example', label: '域名到 Node 的反向代理示例' },
      { path: 'apps/admin/vite.config.ts', label: '后台固定 /admin/ 基础路径' },
      { path: '.gitignore', label: '私密信息与运行数据排除规则' },
      { path: '.dockerignore', label: '构建上下文排除规则' },
      { path: 'docs/deployment-handoff.md', label: '部署交接说明与未实测范围' }
    ],
    sections: [
      {
        id: 'deployment-dev-prod', title: '开发服务器和生产服务分别在干什么', level: '必须理解',
        html: `<p>你以前可能用 Vue 开发服务配 Spring Boot，再把打包后的前端交给 Nginx。这个项目也分“边改边看”和“运行构建产物”，只是技术名称不同。<code>pnpm dev</code> 同时启动 Astro 前台、Vite 后台和监听源码变化的 Node API：默认访问 4321，后台开发端口是 4323，API 是 8787，由开发代理把路径接起来。</p>
        <p><code>pnpm build</code> 先生成前台静态文件，再构建管理后台，把后台复制到 <code>apps/web/dist/admin</code>，最后打包服务端。<code>pnpm start</code> 从根目录运行 <code>apps/api/dist/server.js</code>。Node 入口处理 /api/*，其余路径提供 apps/web/dist 静态文件，因此生产可用同一个来源访问页面、后台与 API。</p>
        <div class="flow"><span>源码与依赖</span><span>→ 构建</span><span>→ 静态页面＋后台＋API产物</span><span>→ 配置环境</span><span>→ 生产进程</span><span>→ HTTPS代理</span></div>
        <p>本仓库声明 Node 至少 22.12.0，锁定 pnpm 11.19.0；CI 和 Docker 使用 Node 24。这是仓库当前约定，不是关于所有项目的普遍版本建议。API 构建使用 esbuild 打包，运行镜像只复制服务端和静态产物；启动时仍要保留目录层级并使用正确工作目录。</p>
        <aside class="callout"><strong>容易漏的点：</strong>start 这个脚本本身没有替你把 APP_ENV 设成 production。生产模式必须由环境配置提供。只复制静态 dist 会有页面，却缺少投稿、账号、匿名身份和后台 API。</aside>`
      },
      {
        id: 'deployment-config', title: '配置告诉程序“住在哪里”，密钥告诉它“信谁”', level: '必须理解',
        html: `<table><thead><tr><th>变量</th><th>意义</th><th>负责人要核对</th></tr></thead><tbody><tr><td>APP_ENV</td><td>区分 development、test、production</td><td>生产不能误用开发默认值</td></tr><tr><td>APP_ORIGIN</td><td>浏览器访问站点的协议、主机与端口</td><td>与真实 HTTPS 来源一致，不是服务器内网地址</td></tr><tr><td>DATABASE_URL</td><td>后端连接 PostgreSQL 的地址和凭据</td><td>目标库、网络、连接方式与权限正确</td></tr><tr><td>SESSION_SECRET</td><td>服务端签名所用秘密</td><td>独立随机值，至少32字符，安全保存</td></tr><tr><td>ADMIN_USERNAME / ADMIN_PASSWORD_HASH</td><td>后台账户配置</td><td>必须成对，密码项是Argon2id哈希</td></tr><tr><td>HOST / PORT / TRUST_PROXY</td><td>监听地址、端口与代理信任</td><td>按部署拓扑设置，不随意信任外部转发头</td></tr></tbody></table>
        <p><code>parseEnv</code> 在生产环境要求数据库连接和 HTTPS 来源，管理员独立来源若配置也必须使用 HTTPS。不满足就拒绝启动，防止生产悄悄降级到本地 JSON。这里“有 DATABASE_URL 字符串”只通过配置门槛，真实连通仍要靠初始化与运行验证。</p>
        <p>密钥放后端运行环境或平台的秘密配置中。不要为方便在前端常量里写连接串，也不要给变量加一个公开前缀就认为仍然保密。<code>ADMIN_TOKEN</code> 是可选命令行管理密钥，与网页后台密码不同。向 AI 讨论配置时提供变量名、脱敏结构和错误码，不需要提供真实值。</p>`
      },
      {
        id: 'deployment-proxy', title: '反向代理、HTTPS、同源和路径要一起理解', level: '面试重点',
        html: `<p>反向代理像店门口的接待台：用户访问公开域名，它把请求转给内部应用。示例 Caddy 配置把域名请求转到 <code>127.0.0.1:8787</code>。HTTPS 连接在代理等入口终止，内部可用受保护的本地连接；还需要正确传递请求路径和来源信息。</p>
        <p>“同源”比较协议、主机与端口。例如网页与 /api 通过同一公开域名访问，即使代理后面是不同进程，浏览器仍视为同源。这样更容易处理 Cookie、CSRF 和来源检查。当前客户端多处使用绝对路径 <code>/api/...</code>，后台基础路径是 <code>/admin/</code>。</p>
        <p>因此将站点直接塞到 <code>https://example.test/garden/</code> 并不等于开箱即用：/api 仍指域名根部，/admin/ 与静态资源路径也要配合。调整代理重写时，应检查页面链接、静态文件、API、后台深链接和 Cookie 路径。修改 APP_ORIGIN 也不会设置基础路径，配置解析只保留 URL 的 origin 部分。</p>
        <p>Node 默认不相信 <code>X-Forwarded-For</code>。开启 TRUST_PROXY 后会采用其第一项作为来源地址；如果攻击者能绕过代理直接请求 Node，就可能伪造转发头，影响按来源进行的限流判断。这个开关应与“Node 只接受可信代理访问”的网络条件一起设置，不能仅为解决日志里地址不对就开启。</p>`
      },
      {
        id: 'deployment-docker', title: 'Docker 打包环境，数据仍需要独立管理', level: '必须理解',
        html: `<p>镜像是运行环境和程序产物的模板，容器是按模板启动的进程。当前 Dockerfile 先在构建阶段安装依赖并 build，再把产物复制到运行阶段；运行阶段使用 node 用户。多阶段构建使运行部分不必携带整套前端开发依赖，但不代表任何 Docker 环境都已实测成功。</p>
        <p>Compose 中 PostgreSQL 使用 17-alpine，数据库目录挂载到 <code>.data/docker-postgres</code>；web 属于 production profile，等待数据库 healthcheck 通过后启动。数据库和 Node 对宿主机只绑定回环端口，正式对外入口仍由反向代理承担。容器内的数据库主机名是服务名 postgres，宿主机连接地址则是另一回事。</p>
        <p>重建应用容器不应顺手清理数据库持久目录。镜像能重建，不等于数据也能重建；本地便携 PostgreSQL 目录和 Docker 数据目录也不能靠随意复制混用。需要跨环境搬数据时，应选择兼容的数据库备份恢复方式，并在独立环境演练。</p>
        <p><code>.dockerignore</code> 排除了 .env、.data、pgsql、backups、缓存和 .git，避免把本地私密文件与巨大运行目录送入构建上下文。这与 .gitignore 是两条不同的过滤链：一个控制构建传什么，一个控制 Git 默认忽略什么。</p>`
      },
      {
        id: 'deployment-migrations', title: '迁移改结构，种子填起点，幂等避免重复', level: '面试重点',
        html: `<p>迁移是数据库结构的版本变更，例如增加回执表或版本列。种子数据是让新环境有内容可用的初始数据。幂等可以理解为“同一初始化多做几次，不应重复插入同一批起始数据”。它不表示所有业务写接口都能任意重放。</p>
        <p>当前初始化在数据库事务里先拿 advisory transaction lock，让不同进程的初始化排队。它维护 Drizzle 迁移账本，比较已执行迁移的时间和哈希，发现历史迁移文件变了就报错。新增结构应该形成新迁移，不能为了让新电脑跑起来偷偷改掉已执行的老 SQL。</p>
        <p>种子批次通过 <code>seed_batches</code> 和冲突处理记录已填充状态。已完成的批次不会每次重启都补回；这使管理员删除演示内容后不会因重启又长出来。事务锁、批次记录和唯一约束共同支撑这件事，单纯写一句“若为空就插入”在并发初始化下未必足够。</p>
        <p>Node 运行时初始化会执行迁移与种子，也可提前运行 db:setup。当前 db:seed 脚本分支同样调用 initialize，所以不能只凭命令名认定它完全不碰迁移。执行数据库命令前先确认目标和备份。代码版本回退也不会自动倒转已提交的数据库结构，发布前需要考虑前后版本是否兼容。</p>`
      },
      {
        id: 'deployment-adapters', title: '有平台入口，距离生产可用还有一次验证', level: '选读',
        html: `<p>仓库提供 Node、Docker、Vercel、Netlify、Cloudflare 等部署相关入口。适配器主要把平台请求接到共享 API，保留业务与存储逻辑。它减少迁移平台时的重复工作，但平台拥有不同的连接生命周期、上传限制、超时、冷启动和实例调度方式。</p>
        <p>已有代码可以证明“为平台准备了入口和配置”；要声称“该平台生产验证通过”，还需要域名、TLS、Secret、数据库网络、连接池、会话、限流、重启持久性和关键功能的实测。部署交接文档明确保留了远程部署的未验证范围，不能把它改写成上线成绩。</p>
        <p>备份预览是一个具体例子：它依赖应用实例内存，Cloudflare 当前入口每个请求新建应用，因此跨请求的预览 token 不会自动保留。另一个例子是本地磁盘：本地文件仓库能保存不代表云函数磁盘可作长期数据库。选平台要检验这些假设，而不仅是确认首页返回 200。</p>
        <aside class="callout"><strong>面试表达：</strong>可以说“核心基于标准请求响应和仓库接口，提供多平台入口；我能指出需要目标平台验证的状态、连接与文件边界”。没有压测或部署记录时，不添加访问量、可用率和吞吐数字。</aside>`
      },
      {
        id: 'deployment-git-basics', title: 'Git 管源码历史，备份管运行数据', level: '必须理解',
        html: `<p>Git 的工作区是正在编辑的文件，暂存区是下次提交的候选内容，commit 是一份可追溯的版本，branch 是沿着提交推进的工作线，remote 是远端仓库。暂存不等于提交，提交也不等于推送，更不等于发布。理解这四层，比记一长串命令更有用。</p>
        <table><thead><tr><th>通常提交</th><th>通常不提交</th></tr></thead><tbody><tr><td>源码、测试、迁移 SQL、构建脚本、锁文件、脱敏配置模板</td><td>真实 .env、密码与密钥、数据库目录、用户数据备份</td></tr><tr><td>可复现部署所需的 Docker 与平台配置</td><td>node_modules、pgsql 本机工具目录、缓存、日志、浏览器测试产物</td></tr></tbody></table>
        <p>本项目 .gitignore 已排除 node_modules、pgsql、.data、backups、.env 和多种数据库或私钥文件。忽略规则不等于秘密扫描：已经被追踪的文件仍可能进入提交，后台下载的 .json.gz 若被放在未排除的目录也不能假定会自动忽略。提交前必须看具体文件列表与 diff。</p>
        <pre><code>git status --short
git diff --stat
git diff --cached --stat</code></pre>
        <p>这三个只读命令分别帮你看工作状态、未暂存变更规模和已暂存变更规模。查看详细 diff 时仍应避免把潜在秘密复制到聊天。若密钥曾推送，删除最新文件不会消除历史泄漏，应先轮换密钥，再处理仓库历史与访问范围。</p>
        <p>一次提交围绕一个可解释的变化，例如“补齐恢复预览过期提示”；先检查已有改动属于谁，避免整仓库 add 覆盖他人的准备。数据回滚、代码回滚和配置回滚也应分别计划：恢复旧 commit 不会把数据库记录和服务器 Secret 一起带回过去。</p>`
      },
      {
        id: 'deployment-ai', title: '把部署委托给 AI 时，保留关键判断', level: '交给 AI',
        html: `<p>AI 可以核对构建入口、列变量清单、审查代理路径、生成脱敏部署步骤和回滚检查表；你确认公开域名、目标环境、费用和权限、维护时间、数据备份位置与发布边界。不要把“帮我整理部署文档”当成已经授权连接生产并执行数据库迁移。</p>
        <pre><code>请按当前源码准备 Node + 反向代理部署方案，暂不发布。
列出构建产物、工作目录、必需变量与网络路径，不读取真实密钥。
标明迁移会在何时发生，如何判断种子不会重复写入。
区分源码可确认、已执行验证、目标环境仍需验证的事项。
列出发布后检查和回退条件，特别检查 /api/、/admin/ 与备份预览。</code></pre>
        <p>发布后的核对要贴近实际业务：页面和静态资源可用、后台能登录、匿名身份与投稿正常、重启后数据仍在、错误码与请求 ID 可定位、备份可在独立环境恢复。运维是持续确认这些承诺，不是第一次看到首页就宣布全部完成。</p>`
      }
    ],
    questions: [
      { q: '用一分钟解释这个项目如何部署。', a: '开发时前台、后台和API分别运行，由开发代理接起来；生产先构建前台、后台和打包后的Node API，再由Node同源提供静态资源和/api。公开域名通过HTTPS反向代理访问，后端配置数据库和密钥。初始化负责迁移与种子幂等。Docker和云平台入口已经准备，但真实平台配置、关键流程和多实例状态仍需要验证，不能只凭首页能打开就认定全部生产可用。', followup: '为什么只上传前端 dist 无法支持完整功能？' },
      { q: '迁移和种子为什么不应该每次启动都重复写？', a: '迁移对应结构版本，种子对应初始化批次。当前实现用事务级咨询锁串行化初始化，迁移账本记录哈希与时间，seed_batches记录填充状态。这样并发启动不会重复执行已完成步骤，也不会把管理员删除的演示内容在重启后自动补回。', followup: '改了已经执行的迁移文件，为什么比新增迁移危险？' },
      { q: 'Git 回滚能否恢复误删的数据？', a: '通常不能。Git管理源码和配置模板的历史，真实数据库内容在运行系统中。恢复误删数据需要数据库或应用备份；回退代码还要检查它是否能兼容当前数据库结构。数据库、代码和密钥配置是三种不同的恢复对象。', followup: '为什么忽略文件里的 .env 规则不能保证历史里没有密钥？' },
      { q: '为什么不应随便打开 TRUST_PROXY？', a: '它会影响服务端如何相信转发来的客户端地址。当前Node实现开启后取X-Forwarded-For的第一项；如果Node还能被外部直接访问，就可能接受伪造头。应确保只有可信代理能接触应用端口，再正确配置代理传递方式。', followup: '浏览器看到的同源和代理后面的不同服务端口冲突吗？' },
      { q: '你如何区分“支持某平台”和“已在某平台生产验证”？', a: '有适配器和配置只能证明准备了入口。生产验证还需要真实域名与TLS、数据库连接、会话、冷启动、多实例状态和关键流程。当前备份预览是实例内Map，Cloudflare逐请求新建应用，这就是需要额外设计的明确边界。我会如实列出已实现和未验证部分，不编造流量数据。', followup: '多实例下如何设计共享的一次性预览令牌？' }
    ]
  }
);
