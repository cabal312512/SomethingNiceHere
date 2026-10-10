window.SNH_CHAPTERS = window.SNH_CHAPTERS || [];
window.SNH_CHAPTERS.push(...[
  {
    id: 'stack-map',
    order: 20,
    title: '技术栈翻译：把熟悉的三件套接回来',
    subtitle: '从 Vue、Spring Boot、MySQL 的旧知识出发，读懂这个仓库的边界与数据路线。',
    minutes: 28,
    level: '核心',
    tags: ['架构', 'TypeScript', 'Astro', 'React', 'Hono', '契约'],
    sources: [
      { path: 'package.json', label: '根命令、Node 与 pnpm 要求' },
      { path: 'pnpm-workspace.yaml', label: '工作区边界' },
      { path: 'apps/web/astro.config.mjs', label: '静态构建、React 与开发代理' },
      { path: 'apps/web/src/layouts/Page.astro', label: '页面外壳与 client:load' },
      { path: 'apps/api/src/app.ts', label: 'Hono 路由、注入服务与输入校验' },
      { path: 'packages/contracts/src/index.ts', label: 'Schema 与共享类型' },
      { path: 'packages/api-client/src/index.ts', label: '浏览器请求客户端' },
      { path: 'packages/domain/src/index.ts', label: '业务服务与 Repository 接口' },
      { path: 'packages/database/src/schema.ts', label: 'PostgreSQL 表结构' }
    ],
    sections: [
      {
        id: 'stack-old-new', title: '你丢掉的是语法熟练度，旧概念仍然有用', level: '必须理解',
        html: `<p>先把项目想成一家小店：浏览器是顾客看到的橱窗，API 是接单窗口，业务规则决定订单能否执行，数据库负责保存结果。更换语言与框架并没有消灭这些分工。你以前学过的组件、HTTP 请求、控制器、服务、数据库表，今天仍然适用。</p>
        <table><thead><tr><th>以前的知识</th><th>本项目对应位置</th><th>需要修正的理解</th></tr></thead><tbody>
        <tr><td>Vue 组件、响应式数据</td><td>React 函数组件、state、props</td><td>都把数据映射成界面；React 通过设置状态触发下一次渲染，不能把普通变量当响应式数据。</td></tr>
        <tr><td>前端页面入口</td><td>Astro 页面 + React Site</td><td>Astro 生成页面外壳；React 管理主要交互。二者并非二选一。</td></tr>
        <tr><td>Spring Controller / Service</td><td>Hono 路由 / GardenService</td><td>角色可类比，但没有照搬 Spring 的注解、依赖注入容器与全部能力。</td></tr>
        <tr><td>MyBatis / JPA 与 MySQL</td><td>Drizzle / postgres 驱动与 PostgreSQL</td><td>SQL、索引、事务仍重要；数据库方言、JSONB 与迁移方式需要重新核对。</td></tr>
        <tr><td>DTO + Bean Validation</td><td>contracts 中的类型与 Zod Schema</td><td>类型辅助写代码，Schema 在程序运行时检查真实输入。</td></tr>
        </tbody></table>
        <p>这张表用于找回方向，不表示技术完全等价。面试时说“我用熟悉的分层思想理解新栈”，比说“Hono 就是 TypeScript 版 Spring Boot”准确。</p>`
      },
      {
        id: 'stack-repo-map', title: '一个仓库不等于一个程序', level: '必须理解',
        html: `<p><strong>Monorepo（单仓库多项目）</strong>指把多个应用与共享包放进同一个版本仓库。本项目的 <code>apps/web</code> 是公众网站，<code>apps/admin</code> 是独立构建的 React 管理界面，<code>apps/api</code> 提供后端接口。<code>packages</code> 则保存可复用的契约、请求客户端、业务规则、数据库实现和配置。</p>
        <div class="flow">公众网页 / 管理界面 → HTTP → Hono API → 业务服务 → Repository 接口 → PostgreSQL 实现</div>
        <p><code>pnpm-workspace.yaml</code> 把 <code>apps/*</code> 与 <code>packages/*</code> 纳入工作区；依赖里的 <code>workspace:*</code> 表示引用本仓库的包。pnpm 负责安装依赖和调度命令，不承担浏览器渲染，也不是后端服务器。根 <code>build</code> 依次构建网站、管理界面，组装管理产物，再构建 API。</p>
        <p><strong>共享源码不等于共享运行环境。</strong>浏览器没有后端数据库连接能力，前端也不应该把服务器配置打包进去。<code>api-client</code> 用 <code>import type</code> 引入 <code>AppType</code>，目的是取得路由类型提示；类型导入会在生成 JavaScript 时被移除，不代表整个服务器被发送给浏览器。</p>
        <aside class="callout"><strong>你要守住的边界：</strong>需求涉及新增字段时，追踪“契约 → 输入检查 → 服务 → 存储 → API → 界面”；需求仅改按钮外观时，通常不必惊动数据库。让 AI 先说明改动跨越哪些边界。</aside>`
      },
      {
        id: 'stack-astro-react', title: 'Astro 与 React 分别在什么时候工作', level: '面试重点',
        html: `<p>源码给出了明确答案：<code>astro.config.mjs</code> 设置 <code>output: 'static'</code>；中文入口和英语、日语、韩语入口在构建时生成页面；<code>Page.astro</code> 负责标题、语言、描述、样式、背景图预加载，再放入 <code>&lt;Site locale={locale} client:load /&gt;</code>。</p>
        <div class="flow">构建机器生成 HTML → 浏览器收到 HTML/CSS → 加载 React 代码 → hydration 接上事件与状态 → 用户交互、请求 API</div>
        <p><strong>Hydration（水合）</strong>可以理解为给已有的 HTML 接上可交互的控制线路。本项目主要是一整棵 Site React 组件树，不是每个按钮各有一个独立岛。不要把“用了 Astro”直接讲成“页面完全不用 JavaScript”，也不要把构建期渲染误称为每次访问都由服务器重新 SSR。</p>
        <p>Site 初始 <code>ready=false</code>，在 effect 中读取 URL 参数并设为 ready；外层 <code>inert={!ready}</code> 在接管前阻止交互。这样，构建时不需要知道访问者当前的 <code>location.search</code>。互动内容仍然依赖浏览器运行与 API。后台则使用 Vite 构建并由 <code>createRoot</code> 启动 React，入口机制与公众站不同。</p>
        <p>这里的取舍是：静态外壳容易分发，主要体验仍可保持丰富交互；代价是核心交互需要下载、执行 JavaScript。首屏快慢还受网络、图片、脚本与设备影响，单凭框架名称无法断言。</p>`
      },
      {
        id: 'stack-types-schema', title: 'TypeScript 与 Zod：写代码时看图纸，收货时验实物', level: '必须理解',
        html: `<p><strong>TypeScript</strong>在开发阶段检查“按声明使用的数据”是否一致；浏览器真正执行的是 JavaScript。<strong>Zod Schema</strong>是运行时校验规则，能面对真实网络输入做判断。陌生客户端完全可以绕过你的表单，所以“前端写了类型”不能成为后端信任请求的理由。</p>
        <pre><code>// 与项目结构一致的缩略示意
const contributionSchema = z.object({
  title: z.string().trim().min(2).max(80)
});
type Contribution = z.infer&lt;typeof contributionSchema&gt;;

const result = contributionSchema.safeParse(realInput);
if (!result.success) { /* 显示输入错误 */ }</code></pre>
        <p>实际契约还检查正文长度、枚举值、控制字符、未知字段，以及 patch 类型必须填写问题描述等跨字段条件。Composer 提交前调用 <code>safeParse</code>，Hono 的 <code>zValidator</code> 在接口入口再检查一次。两次校验分别服务于及时提示与服务端可信边界，互相不能替代。</p>
        <p>还要分清 <code>as SomeType</code> 与校验：类型断言相当于告诉编译器“请相信我”，它没有检查数据。项目客户端的 JSON 读取包含类型断言，因此不能宣称所有 API 响应都经过 Zod 解析。这是读代码时必须保留的准确度。</p>
        <aside class="callout"><strong>检查 AI：</strong>它为“修复类型报错”添加 <code>any</code> 或大量 <code>as</code> 时，要求解释真正的数据来源与约束。能够通过编译不等于能够处理缺失字段、恶意输入与旧版本响应。</aside>`
      },
      {
        id: 'stack-backend-analogy', title: '把 Controller、Service、DAO 的直觉迁移过来', level: '必须理解',
        html: `<p><code>createApp({ repo, config })</code> 把 Repository 与配置显式传进应用，再创建 <code>GardenService(repo)</code>。这是一种依赖注入：调用方提供依赖，而不是业务代码自己寻找全局数据库。它没有依靠 Spring 容器，却保留了“更换实现不用重写业务”的价值。</p>
        <p>Hono 路由负责 HTTP 层：接收请求、校验参数、应用安全与站点控制、调用服务、返回状态码和 JSON。domain 负责业务行为；Repository 声明业务所需的读写能力；database 给出 PostgreSQL 等实现。不是每条路由都只经过同一个服务，管理、账号、备份也有自己的模块，应按真实调用链阅读。</p>
        <p>你熟悉的 SQL 思维仍然有用：主键识别一条记录，索引帮助定位，事务把一组读写组织成一致的结果。Drizzle 让代码描述表与查询，但不会自动解决所有数据一致性问题。本项目使用 <code>drizzle-orm/pg-core</code>、<code>jsonb</code> 等 PostgreSQL 能力；不要直接粘贴 MySQL 语法并期待兼容。</p>
        <p><strong>增加一个“内容收藏”需求的思考顺序：</strong>先定义谁能收藏、能否重复、删除内容后怎么办，再决定契约、接口、表或关系以及界面状态。让 AI 先写按钮，往往会把最关键的数据规则留空。</p>`
      },
      {
        id: 'stack-dependencies-ai', title: '看到依赖清单后，知道自己要学什么', level: '交给 AI',
        html: `<p>按当前各 <code>package.json</code>：公众站声明 Astro 7、React 19、Motion 13 与 Tailwind 4；API 声明 Hono 4；契约使用 Zod 4；数据包使用 Drizzle 与 postgres 驱动。根要求 Node ≥22.12，并声明 pnpm 11.19.0。版本号来自仓库声明，实际解析版本应查锁文件，不能把 <code>^</code> 开头的范围当作唯一安装版本。</p>
        <p>Motion 处理过渡、弹簧和偏移；Tailwind 被接入构建，但仓库仍有大量自定义 CSS。Vite 属于开发与构建工具，TypeScript 属于静态检查；Vitest 与 Playwright 分别承担当下仓库的单元/接口类测试和浏览器测试。这些名字先按职责归类，无须今天同时掌握所有 API。</p>
        <ul><li><strong>必须自己会：</strong>画出请求路线，区分浏览器与服务端，解释类型与运行时检查，找到某个字段经过的层。</li><li><strong>可以让 AI 起草：</strong>组件语法、类型定义、重复表单、SQL 迁移草案、测试骨架。</li><li><strong>必须自己验收：</strong>是否改错边界、是否漏后端校验、是否把测试环境当生产环境、是否用断言掩盖错误。</li></ul>
        <p>给 AI 的有效任务是：“阅读契约、路由、服务和存储，列出新增字段的影响；保持现有验证与错误码，给出可审核的变更。”你负责界定结果，AI 帮助完成机械工作。</p>`
      },
      {
        id: 'stack-sixty-seconds', title: '练一次 60 秒架构介绍', level: '面试重点',
        html: `<blockquote><p>这是一个提供四类轻量内容体验、个人小口袋和解压小游戏的网站。我用 pnpm 工作区组织公众站、管理端、API 与共享包。公众站由 Astro 构建静态页面，React 在浏览器接管交互；API 使用 Hono，业务规则与存储接口分离，实际数据通过 PostgreSQL 保存。前后端共享 TypeScript 类型与 Zod 契约，但后端仍独立检查输入与权限。我的关注点是让边界清楚：状态放在合适的位置，旧请求不能覆盖新选择，游戏生命周期能完整释放，AI 生成的代码要经过这些边界检查。</p></blockquote>
        <p>不要逐字背诵。拿纸写出上述箭头，再选一个真实功能沿箭头走完。如果被问“为什么选这个栈”，可解释当前实现带来的组织方式与取舍；没有决策记录时，不要虚构选型会议、性能对比或生产流量。</p>`
      }
    ],
    questions: [
      { q: '这个项目用了 Astro，为什么还需要 React？', a: 'Astro 在构建时生成多语言页面与外壳，React Site 用 client:load 接管主要交互。两者负责不同阶段；当前是一棵主要 React 树，不是完全静态体验。', followup: '用浏览器 Network 区分初始 HTML、脚本资源和后续 API 请求。' },
      { q: '前后端共享 TypeScript 类型之后，能删除后端输入校验吗？', a: '不能。类型在编译后消失，外部请求不受前端类型约束。Zod 的运行时规则必须在后端边界执行；前端校验主要改善反馈速度。', followup: '指出 Composer.safeParse 与 Hono.zValidator 的各自位置。' },
      { q: 'Repository 接口有什么实际价值？', a: '它把业务需要的存取能力与具体数据库实现分开。服务接受依赖，测试或不同运行环境可以提供匹配接口的实现；仍需核对各实现是否保持同一业务语义。', followup: '如果唯一性和事务行为不同，仅仅方法名相同够不够？' },
      { q: 'AI 能写整套代码，你作为开发者负责什么？', a: '负责定义需求、数据与权限边界、解释取舍、检查失败情况、验证真实行为，并且能追踪一条请求。代码生成能力不能替代对正确结果的判断。', followup: '用新增收藏功能说明你会先澄清哪三个业务规则。' }
    ]
  },
  {
    id: 'frontend-flow',
    order: 30,
    title: '前端不是页面截图：状态、请求与用户动作',
    subtitle: '读懂一次点击怎样变成界面变化，以及慢网络、切换页面和代码加载失败时发生什么。',
    minutes: 32,
    level: '核心',
    tags: ['React', '状态', '异步请求', '懒加载', '多语言'],
    sources: [
      { path: 'apps/web/src/components/Site.tsx', label: '顶层状态、URL 同步与懒加载' },
      { path: 'apps/web/src/features/garden/FeaturePanel.tsx', label: '四类体验的共同入口' },
      { path: 'apps/web/src/features/garden/use-discovery.ts', label: '发现内容与请求序号' },
      { path: 'packages/api-client/src/index.ts', label: '请求、会话与有限重试' },
      { path: 'apps/web/src/lib/site-controls.ts', label: '站点开关轮询与取消请求' },
      { path: 'apps/web/src/lib/use-tags.ts', label: '标签缓存与并发去重' },
      { path: 'apps/web/src/components/ChunkBoundary.tsx', label: '代码块加载错误的退路' },
      { path: 'apps/web/src/components/Dialog.tsx', label: '弹窗、焦点与清理' },
      { path: 'apps/web/src/lib/i18n.ts', label: '四语言文案字典' },
      { path: 'apps/web/src/lib/errors.ts', label: '错误码到界面文案' }
    ],
    sections: [
      {
        id: 'front-state-props', title: '从 Vue 迁移：先分清 state、props、ref', level: '必须理解',
        html: `<p>React 函数组件可先理解为“根据当前输入，描述这次界面应该是什么”。<strong>props</strong> 是父组件传下来的输入；<strong>state</strong> 是组件记住且会影响显示的数据；<strong>ref</strong> 是跨渲染保留的盒子，修改它通常不会触发界面更新。它们不是三个可以随意互换的变量写法。</p>
        <p>Site 用 <code>entered</code>、<code>playing</code>、<code>active</code>、<code>dialog</code> 决定入口、花园、小游戏和弹窗。Workshop 接收 <code>locale</code> 与 <code>suspended</code> 作为 props；游戏引擎放在 <code>useRef</code>，因为逐帧物理数据不应推动整个 React 组件反复渲染。</p>
        <pre><code>const [active, setActive] = useState(null);
// 请求下一次渲染；当前执行中的 active 仍是这次渲染的快照
setActive('borrow');

const requests = useRef(0);
requests.current += 1; // 记录请求序号，本身不要求更新画面</code></pre>
        <p>“快照”解释了一个常见错误：刚调用 <code>setQuery(next)</code>，随后就用旧闭包中的 <code>query</code> 发请求。当前 <code>choose</code> 明确把 <code>next</code> 传给 <code>discover(next, null)</code>，避开了这一点。需要基于旧值递增时，项目也使用 <code>setRevision(value =&gt; value + 1)</code> 这样的函数更新。</p>`
      },
      {
        id: 'front-one-click', title: '沿着“借我十分钟”追踪一次点击', level: '必须理解',
        html: `<ol><li>用户选中花园里的 borrow。Site 更新 active，同时用 <code>history.pushState</code> 写入 <code>?place=garden&amp;corner=borrow</code>。</li><li>对应卡片呈现 FeaturePanel；它调用 <code>useDiscovery</code>，管理筛选、结果、统计、busy 与 error。</li><li>组件挂载后的 effect 发起 discover。客户端把参数送到 API，服务端返回可展示的内容。</li><li>结果写入 item 后，React 根据新状态渲染借阅体验；borrow、patch 类型还会继续获取内容统计。</li><li>用户选择新条件，choose 形成新的查询对象并重新发请求；用户借用或完成，则进入反馈接口与相应步骤。</li></ol>
        <div class="flow">用户动作 → 状态 / URL → 请求 → 服务端结果 → 状态 → 新界面</div>
        <p><strong>URL 状态</strong>让刷新、分享与浏览器前进后退有可恢复的入口。Site 监听 <code>popstate</code>，从查询参数恢复 place 与 corner；不是另装一个路由库实现的。浏览器前进后退触发监听，主动调用 pushState 则由代码同时更新 React 状态。</p>
        <p>因此，排查“按钮点了没有变化”时要分层问：事件有没有执行？状态是否进入正确分支？请求是否发出？响应是否成功？结果是否被后来的状态覆盖？只盯着 CSS 往往找不到原因。</p>`
      },
      {
        id: 'front-effects-cleanup', title: 'Effect 是与外部世界建立联系，也要负责拆线', level: '必须理解',
        html: `<p><code>useEffect</code> 用来在组件提交到界面后同步外部事物，例如监听浏览器事件、拉取数据、设置计时器、创建游戏引擎。不要把它机械理解成 Vue 所有生命周期钩子的替代品，也不要把每次点击都绕进 effect：点击直接触发提交请求通常更容易追踪。</p>
        <p>effect 返回的函数是 <strong>cleanup（清理）</strong>：相关依赖改变、旧 effect 需要替换，或组件卸载时，用它撤销监听、定时器、请求或引擎。Site 注册 popstate 后移除监听，通知计时器结束前可取消，Dialog 关闭时恢复原先的 body overflow 和焦点。</p>
        <p>依赖数组表达“这段同步依赖哪些渲染值”。空数组对应一次挂载周期内建立关系，不是“此程序永远只执行一次”。组件退出后再进入会重新挂载。不要为了消除循环随手删依赖；先查回调是否反复创建、状态是否不必要地参与同步、真正需要的是哪一个生命周期。</p>
        <aside class="callout"><strong>给 AI 的验收问题：</strong>打开、关闭、再打开后，是否多出第二个监听器或动画循环？请求晚到时，旧组件是否还能改变当前界面？“第一次能用”只覆盖了生命周期的一部分。</aside>`
      },
      {
        id: 'front-stale-requests', title: '慢请求为什么会把新选择改回旧结果', level: '面试重点',
        html: `<p>你先选“疲惫”，立即改成“好奇”。请求 A 先发却慢，B 后发先返回。如果每个响应都无条件 <code>setItem</code>，A 最后到达会覆盖 B。这叫<strong>竞态条件</strong>：结果取决于任务完成顺序，而这个顺序并不由你完全控制。</p>
        <pre><code>// useDiscovery 的关键模式，略去业务字段
const request = ++requests.current;
const result = await api.discover(next);
if (request !== requests.current) return;
setItem(result.item);
// 统计、异常与 finally 也要确认是否仍是当前请求</code></pre>
        <p>当前实现用递增序号识别“最后一次请求”。discover 写结果、统计、错误与 busy 时均检查序号；卸载时再递增，使已经发出的结果失效。feedback 也保存当时序号再判断。这里是<strong>忽略过期结果</strong>，网络请求可能依然完成，并没有因此节省全部网络或服务端工作。</p>
        <p><code>AbortController</code> 则能把取消信号交给 fetch。<code>useSiteControls</code> 在刷新前取消上一请求，卸载时也取消；游戏里用同名 API 批量撤销事件监听。只看到 abort 这个词，不能直接断言它取消的是 HTTP。</p>
        <p><strong>当前边界：</strong>不能说项目所有异步函数都有统一取消保护；例如 report 分支没有沿用相同序号判定。未来若支持更多并发交互，应逐条检查。取消浏览器等待也不保证服务器尚未执行写操作，所以写请求超时不能一律重试。</p>`
      },
      {
        id: 'front-client-errors', title: '加载、空结果与错误，是三种不同产品状态', level: '必须理解',
        html: `<p>“没有内容”可能是还在加载、查询成功但没有匹配项，也可能是请求失败。把它们都显示为一块空白，会让用户不知道该等待、换条件还是重试。useDiscovery 分别保存 <code>busy</code>、<code>item</code>、<code>error</code>；组件依据这些值呈现结果与反馈。</p>
        <p>请求客户端检查 HTTP 成功状态，不成功时构造带 code 与 status 的 <code>ApiError</code>。<code>errorText</code> 再把业务错误映射成当前语言：例如模块关闭、暂停投稿、会话过期、输入不合法或触发频率限制。业务错误码适合跨前后端沟通；界面文字服务于用户，不必暴露内部异常堆栈。</p>
        <p>写操作先取得会话相关的 CSRF 令牌。客户端只在会话过期或 CSRF 拒绝这类明确发生于修改之前的错误上刷新并重试一次；源码特别说明不能自动重试超时或结果不明确的写入，否则可能重复投稿。共享的 session Promise 还能让同一时刻的多个调用等待同一次初始化。</p>
        <p>页面禁用按钮可以减少误操作，但“busy=true”不是数据库锁，也不是服务端权限控制。网络延迟期间状态可能变化，用户也可以直接调用接口。站点开关即使暂时沿用上次有效值，后端仍检查能否操作。</p>`
      },
      {
        id: 'front-lazy-boundary', title: '懒加载省下什么，失败后又由谁接住', level: '面试重点',
        html: `<p>Site 用 <code>lazy(() =&gt; import(...))</code> 引入 Composer、Pocket、Workshop。用户没有打开这些功能时，不必立即执行对应的大块功能代码。动态 import 让构建工具有机会拆成独立 <strong>chunk（代码块）</strong>；具体体积与请求安排要以构建产物和网络记录为准。</p>
        <p><strong>Suspense</strong>显示“组件代码还没准备好”时的 fallback。<strong>ChunkBoundary</strong>是错误边界：子组件渲染或懒加载失败时，显示错误与重试按钮；当前重试会刷新整页。两者分别回答“等一会儿显示什么”和“加载失败还能做什么”。</p>
        <p>错误边界不是万能 try/catch。普通异步请求、点击处理函数里的异常仍需要自己的处理流程，本项目业务请求用 try/catch 和 error 状态。不要把 Suspense 的代码加载等待与 useDiscovery 的业务数据 busy 混成一个概念。</p>
        <aside class="callout"><strong>可复现的验证建议：</strong>打开网络面板，先进入花园，再打开小游戏，观察新增脚本请求；在测试环境阻断该脚本，检查是否出现可恢复的错误界面。此建议不代表本次已测量加载收益。</aside>`
      },
      {
        id: 'front-locale-cache-dialog', title: '多语言、缓存、弹窗：三个容易被“差不多”带过的细节', level: '必须理解',
        html: `<p><strong>多语言：</strong>界面 locale 来自页面入口，文案通过 <code>copy[locale]</code> 等字典取得，仍只有中英日韩四种；投稿语言单独用 <code>ContentLocale</code> 表示，还有“其他”一类。投稿表单不让用户选语言，也不把当前界面语言当成投稿语言；服务端集中用 <code>detectContentLocale</code> 离线识别，优先看正文。就像你用中文菜单点了一道意大利菜，菜单文字不能证明菜本身来自哪里。新增按钮仍要补全四语文案，aria-label、错误提示和空状态也算文案。</p>
        <p>传给 discover 的 locale 只表达当前阅读偏好，不是“只能看这一种语言”。后台 <code>sameLanguagePercent</code> 默认 80：80% 抽当前语言组，20% 在其余有候选的语言类别间均分，再在类别内抽投稿；某组为空会回退。四种界面都能遇见全部语言，用户自己使用浏览器翻译也不改变数据库里的原文或语言字段。</p>
        <p><strong>缓存：</strong>useTags 在模块级保存 catalog、加载时间和 pending Promise。30 秒内可复用已加载结果，正在请求时多个组件共用 pending；订阅者在更新后重新渲染。缓存回答“可否复用旧数据”，去重回答“同一时刻可否共用请求”，二者不是同一件事。打开标签选择面板时还存在强制刷新路径。</p>
        <p><strong>弹窗：</strong>Dialog 使用原生 <code>&lt;dialog&gt;</code> 和 <code>showModal()</code>，配合标题关联、Escape 关闭、恢复焦点。GlassChoice 通过 portal 把选择面板放到 document.body，再计算相对触发按钮的位置，避开卡片内部裁切。这里的 portal 只是改变 DOM 挂载位置，React 数据关系仍然存在。</p>
        <p>需要自己把关的是行为：键盘能否走完操作；关闭后焦点有没有回到入口；窄屏、长文案和页面缩放时能否继续使用。AI 可以补字典和事件代码，不能仅靠“看起来像弹窗”完成验收。</p>`
      },
      {
        id: 'front-debug-practice', title: '一次有效的前端排查，不从重写开始', level: '交给 AI',
        html: `<p>假设用户报告“快速切换标签后卡片不对”。给 AI 的任务应包含：复现步骤、实际结果、预期结果、相关文件、允许改动范围。要求先追踪 choose → discover → setItem，说明能否由响应乱序解释，再决定是否修改。没有复现证据时，先给假设和验证办法。</p>
        <ul><li>用慢网络与快速连续选择检查过期结果，分别观察成功、失败与 finally。</li><li>打开模块、返回、再次进入，检查 effect 是否重复订阅与旧状态是否泄漏。</li><li>测试无匹配内容、429、会话过期、站点关闭，检查文案与可继续的动作。</li><li>对修改过的具体行为选相应测试；别为了一个文案调整重建整套业务测试。</li></ul>
        <p>当前源码存在防乱序与清理设计，这可作为解释依据；不能把未经核实的经历包装成“我曾定位某次线上事故”的故事。面试可以说“这一实现防范了什么问题”，并准确说明你的理解与实际验证范围。</p>`
      }
    ],
    questions: [
      { q: 'setState 后立刻读取为什么可能还是旧值？', a: '当前函数使用的是这次渲染的状态快照，更新安排下一次渲染。应直接使用算出的 next，或在依赖旧值时使用函数更新；项目 choose 就把 next 传给 discover。', followup: '说明 ref.current 与 state 的更新为什么不会产生相同的重渲染效果。' },
      { q: '请求序号与 AbortController 有什么区别？', a: '序号判断结果是否还有资格更新界面，通常不停止网络；AbortController 把取消信号交给支持它的请求或监听。两者可按需要配合，取消客户端也不等于撤销服务端写入。', followup: '为什么 finally 里的 setBusy(false) 也需要过期判断？' },
      { q: 'Suspense 和错误边界能替代 API 的 try/catch 吗？', a: '不能。这里 Suspense 处理懒组件等待，ChunkBoundary 处理子树渲染/懒加载失败；普通业务请求仍用 try/catch、错误码与状态显示结果。', followup: '当前 ChunkBoundary 的重试具体执行什么？代价是什么？' },
      { q: '弹窗关闭后恢复焦点有什么实际意义？', a: '键盘或辅助技术用户需要知道从哪里继续操作。恢复到入口能保持导航连续性；还应处理 Escape、标题关联和背景交互。', followup: '为什么把选择面板放进 portal 后仍要处理尺寸、位置与清理？' }
    ]
  },
  {
    id: 'visual-game',
    order: 40,
    title: '玻璃界面与小游戏：看懂视觉背后的工程',
    subtitle: '把漂亮效果拆成层、坐标、时间与生命周期；知道何处值得深入，何处可以让 AI 完成。',
    minutes: 36,
    level: '核心',
    tags: ['CSS', '布局', 'Canvas', '物理模拟', '性能', '传感器'],
    sources: [
      { path: 'apps/web/src/components/GlassSurface.tsx', label: '玻璃视觉层与指针倾斜' },
      { path: 'apps/web/src/styles/signatures.css', label: '高光遮罩与玻璃外壳' },
      { path: 'apps/web/src/styles/refinements.css', label: '固定舞台、容器和内部滚动' },
      { path: 'apps/web/src/styles/polish.css', label: '弹窗滚动与阅读层细节' },
      { path: 'apps/web/src/features/game/Workshop.tsx', label: 'React 控制层、摇杆与引擎生命周期' },
      { path: 'apps/web/src/features/game/use-gravity.ts', label: '倾斜感应与手动回退' },
      { path: 'apps/web/src/features/game/core/game.js', label: '主循环、坐标、输入和释放' },
      { path: 'apps/web/src/features/game/core/physics.js', label: '刚体、软体与碰撞实现' },
      { path: 'apps/web/src/features/game/core/render.js', label: 'Canvas 2D 绘制' },
      { path: 'apps/web/src/features/game/core/config.js', label: '步长、材质与容量限制' },
      { path: 'tests/e2e/game.spec.ts', label: '游戏浏览器测试覆盖' },
      { path: 'tests/e2e/layout.spec.ts', label: '多尺寸、长内容与键盘滚动测试' }
    ],
    sections: [
      {
        id: 'visual-layer', title: '玻璃感是多层叠加，不是一句 blur', level: '必须理解',
        html: `<p>玻璃卡片可拆为：后方天空、半透明底色、背景模糊、边缘高光、内外阴影、前方文字。<code>backdrop-filter</code> 改变元素后面的画面，<code>filter</code> 则作用于元素自身绘制结果。直接把整个文字容器做 blur，文字也会受到影响。</p>
        <div class="flow">天空背景 → 玻璃壳：透明渐变 + 背景模糊 + 阴影 → 边缘高光 → 独立阅读内容</div>
        <p>GlassSurface 把 <code>.glass-shell</code> 与 children 分开。Motion 的 rotateX、rotateY 与光源变量作用在玻璃壳，内容不跟着壳做鼠标倾斜；父 section 仍有出现和布局位置动画，所以不能说整个阅读区域从不移动。这样做的目的，是在保留空间感时减少文字随倾斜变形的干扰。</p>
        <p><code>signatures.css</code> 用两层 mask 配合 <code>mask-composite: exclude</code> 留下边缘：可以想象把中间挖空，只让一圈斜面反光。padding 控制这圈边的厚度，radial-gradient 让某些角更亮，CSS 变量 <code>--light-x/y</code> 跟随鼠标改变高光位置。</p>
        <p><strong>检查 AI 的视觉代码：</strong>问它“哪一层负责装饰，哪一层承载文字，哪一层接收点击”。装饰层使用 pointer-events:none，能避免看不见的覆盖层挡住按钮。不要因为一层不亮就无条件增加 z-index。</p>`
      },
      {
        id: 'visual-layout-scroll', title: '为什么内容一多，底部按钮就消失', level: '必须理解',
        html: `<p>这个网站追求固定舞台：<code>html/body</code> 限制整体滚动，world 使用 <code>100dvh</code>，主区把剩余高度交给内容。长文字、表单和弹窗在指定内部区域滚动。用户看到的“超出屏幕”通常是某一级容器拒绝缩小，而不是缺少一个随机高度。</p>
        <p>Grid / Flex 子项默认最小尺寸可能受内容影响。源码中反复出现 <code>min-height:0</code>、<code>min-width:0</code> 和 <code>minmax(0,1fr)</code>，是在允许这些盒子真正收缩。随后把 <code>overflow:auto</code> 放在阅读区或 dialog-body，而让标题、工具栏保持可见。</p>
        <p><code>overflow:hidden</code> 会隐藏超出的绘制，也可能裁掉阴影、放大后的图标或控件；<code>overflow:clip</code> 同样不是“自动解决布局”。<code>polish.css</code> 明确给图库导航镜片留下边距，并只旋转票据的装饰背板。选择弹窗用 portal 与原生 dialog，是另一类避免受卡片裁切约束的方法。</p>
        <p>CSS 文件按 Page.astro 的导入次序形成层叠，同时还受选择器优先级影响。改了 global.css 没效果时，应看浏览器 computed styles 找到最终生效规则；不要继续堆叠同名覆盖。仓库已有长短内容与四种视口的布局测试，但这不代表所有语言、缩放比例和设备都已穷尽。</p>`
      },
      {
        id: 'visual-motion-assets', title: '动画效果要问成本，素材事实要说准确', level: '面试重点',
        html: `<p>GlassSurface 在鼠标指针移动时计算相对位置，再把小角度倾斜交给 Motion 的 spring（弹簧缓动）；触屏、聚焦卡片和减少动态效果偏好会走不同分支。MotionValue 用于高频视觉值，无须每次都用 React state 重渲染。Site 的天空也有轻微视差。</p>
        <p><strong>性能的基本因果：</strong>改布局尺寸可能引起重新布局；模糊、阴影、遮罩与重叠透明层增加绘制或合成成本；transform/opacity 常更适合动画，但仍不能保证“自动走 GPU 所以免费”。本项目用 <code>layout='position'</code> 限制卡片布局动画的方式，并考虑 reduced-motion。真正瓶颈需要浏览器性能记录确认。</p>
        <p>当前字体栈是 Segoe UI、苹方、微软雅黑等系统字体；已检查的样式与页面外壳没有引入远程字体。公众站确实有本地 <code>open-sky.webp</code> 背景，当前文件为 203,684 字节，并进行预加载。可以说“装饰大量使用 CSS / SVG”，不能说“整个网站零图片”。小游戏核心则用 Canvas 与程序音效，没有在其核心文件中看到外部图片或音频素材加载。</p>
        <aside class="callout"><strong>这是预算思维：</strong>先保证文字、点击和滚动可用，再按实测削减昂贵装饰。没有测量结果时，只说潜在成本，不编造帧率、包体减少比例或首屏提升数字。</aside>`
      },
      {
        id: 'game-boundary', title: 'React 管面板，游戏引擎管桌上的物体', level: '必须理解',
        html: `<p>Workshop 是 React 控制层：工具按钮、场景选项、暂停、声音、材料与数量属于它。挂载后创建 <code>new Game(canvas, settings)</code>，引擎实例放进 ref；用户点工具就调用 <code>setTool</code>，引擎用 <code>onChange</code> 把少量控制状态同步回来。</p>
        <div class="flow">React Workshop 控件 → Game 命令 / 输入 → Physics 更新位置 → Renderer 绘制 Canvas → 下一帧</div>
        <p>核心是本地 JavaScript 模块：game 编排实体、工具与主循环，physics 实现刚体和软体，render 使用 <code>getContext('2d')</code> 绘画，effects 管特效，audio 用 Web Audio 合成声音，game-extras 增加特殊玩法。<code>game.d.ts</code> 向 TypeScript 控制层说明引擎接口；声明文件不是另一份运行中的物理引擎。</p>
        <p>源码注明核心改编自站主提供的 puchi-workshop。介绍时应如实说明“整合并适配本地物理核心”，不要宣称从零发明全部算法。当前不应称为 WebGL、Three.js、Matter.js 或服务器物理；它是浏览器里的 Canvas 2D 与本地自定义实现。</p>
        <p>为什么不把所有粒子都存 React state？因为物理世界高频更新，主要产物是一张画布；让组件树参与每个物体的每一步位置变化，会增加无关的 UI 工作。这里保留 React 管理可访问控件的便利，让引擎直接维护高频数据。</p>`
      },
      {
        id: 'game-time', title: '一帧不等于一步：理解固定步长', level: '面试重点',
        html: `<p><code>requestAnimationFrame</code>（RAF）安排在浏览器下一次绘制前回调，但设备可能以不同频率显示，也可能临时卡顿。若每次回调都让物体固定移动 5 像素，高刷新率设备会跑得更快；若把极大时间差直接交给物理，又可能穿过障碍或数值不稳定。</p>
        <p>当前 Game.loop 先计算实际过去的秒数，最多按 0.05 秒处理；把时间存进 accumulator（时间余额），再按 <code>fixedStep = 1/120</code> 秒逐步推进。一帧最多模拟 6 步，达到上限清掉余额，避免卡顿后疯狂追赶。每次回调最后绘制一次。</p>
        <pre><code>// 概念化，具体保护见 game.js
accumulator += elapsed;
while (accumulator &gt;= fixedStep &amp;&amp; steps &lt; maxSteps) {
  step(fixedStep);
  accumulator -= fixedStep;
  steps += 1;
}
draw();</code></pre>
        <p>在约 60 次显示回调每秒的理想情况，每次通常积累约两步物理时间；这不是承诺游戏达到 120 FPS。<strong>物理步频</strong>与<strong>显示帧率</strong>是不同指标。限制补算会在重度卡顿时牺牲模拟时间的完整追赶，换取避免负载继续放大的机会。</p>
        <p>慢动作把进入物理余额的时间乘以 0.3，而不是让每条物理公式都临时乘一个缩放因子。理解到“时间怎么进入模拟”已经足以讨论设计；无须先手推全部碰撞公式。</p>`
      },
      {
        id: 'game-physics', title: '碰撞、果冻和碎片究竟怎么算', level: '选读',
        html: `<p><strong>刚体</strong>指模拟中保持自身形状的物体，Body 维护位置、速度、角度等信息。World.step 先根据力与重力更新速度，再移动位置并更新包围信息；接着寻找可能碰撞的物体对，计算接触并多轮修正。材质的反弹、摩擦、密度、韧性等参数带来不同手感。</p>
        <p>碰撞不能总让所有物体两两精查。当前实现按边长 48 的网格登记物体的 <strong>AABB（与坐标轴对齐的包围盒）</strong>，先找落进相同区域的候选对，再去重并处理接触；同组软体节点、同时睡眠的物体等有过滤条件。这叫先粗筛再细算。网格不是任何情况下都等量提速，密集重叠仍会增加候选数。</p>
        <p><strong>软体</strong>可以想成一圈小珠子加中心节点，用连接约束维持轮廓与面积。SoftBody 建立这些节点和连接，拖动作用于选中位置的权重组合；黏土还允许塑形相关行为。渲染器根据当前轮廓画平滑路径，于是出现“果冻被拉扯”的观感。</p>
        <p>场景还会不断产生碎片与粒子，因此 config 有实体 180、物理体 420、软体 16、粒子 400 等上限。一个软体包含多个物理体，两个数字不能混为一谈。引擎优先回收旧碎片来控制容量。这些是代码预算，不是压力测试报告，更不意味着每台手机都能稳定承受上限。</p>`
      },
      {
        id: 'game-coordinates', title: '同一根手指，会穿过几套坐标', level: '必须理解',
        html: `<p>屏幕事件提供 clientX/clientY；画布物理使用相对画布的 CSS 像素；Canvas 实际像素尺寸又可能按设备像素比放大。把三者混用就会出现“点击点和物体不在一起”。Game.resize 用画布边界测量可见大小，底层像素按 DPR 放大且通常限制到 2，低功耗设置限制更低。</p>
        <p>当尺寸变化，引擎调整世界边界，按旧新宽高比例移动已有实体并清除当前拖拽，而不是重建整个场景。这样横竖屏切换能保留物体。ResizeObserver、window resize 和 visualViewport resize 等事件合并到 RAF 调度，避免立即重复处理。</p>
        <p>Pointer Events 把鼠标、触摸、笔统一成指针事件。画布按 pointerId 保存多个指针，并使用 <code>setPointerCapture</code> 捕获拖动：指针离开元素后仍可继续接收该次手势。pointerup、pointercancel 与 lostpointercapture 都有收尾路径，否则对象可能一直处于抓住状态。</p>
        <p>桌面摇杆把触点相对中心的位置转为二维向量，长度超过 1 时归一化，放大为引擎重力。中心为零、默认向下值为 0.5、边缘约为默认强度的两倍；松手保持设定，并不自动回中。方向键调整、Home 归零、End 恢复向下，是同一控制能力的键盘入口。</p>`
      },
      {
        id: 'game-sensor', title: '手机倾斜感应不是“监听一个事件”就完成', level: '面试重点',
        html: `<p><code>useGravity</code> 先检查安全上下文与方向/运动 API。有些环境需要显式权限，启动时不会擅自触发许可请求，而由按钮点击调用。API 存在却没有数据也可能发生，所以源码设置等待状态，4 秒未收到有效采样便回退；粗指针判断用于尝试启用，不应当作硬件可用性的证明。</p>
        <p>数据到达后还要做三件事：按屏幕方向旋转坐标，避免横屏时方向颠倒；用旧值 0.78、新值 0.22 做平滑，减轻抖动；暂停或弹窗期间忽略输入。物理接收每次有效采样，React 的小指示器约每 66 毫秒更新一次，避免为传感器全部采样重画控件。</p>
        <p>权限请求是异步的：用户等待期间可能已切回手动。generation 序号用于识别过期许可结果，AbortController 用于统一移除感应监听。手动改变摇杆会停止感应，使控制权明确回到用户手里。</p>
        <p>当前 hook 没有上传传感器读数的网络调用。已有浏览器测试会模拟许可与感应事件；模拟证明的是处理逻辑，不能替代真实手机上的方向、权限弹窗和手感验证。介绍时应把“代码支持”与“已在某型号实测”分开。</p>`
      },
      {
        id: 'game-lifecycle-review', title: '游戏结束后，计算也必须真正结束', level: '交给 AI',
        html: `<p>暂停原因不止一个：用户暂停、打开覆盖面板、切到后台、pagehide。Game 用 <code>Set</code> 保存原因；只有集合清空才恢复。假设用户先手动暂停，再打开并关闭口袋，如果只用一个布尔值，“关闭口袋”可能错误恢复游戏。原因集合能分别解除自己的暂停原因。</p>
        <p>pause 取消 RAF、清除指针、阻止音效；resume 重置上帧时间与余额，避免把暂停时间一次补算。Workshop 卸载时调用 dispose：停止循环、取消尺寸调度、abort 事件、断开 ResizeObserver、清理场景并关闭音频上下文。关闭再打开是新实例，不能把它说成自动保存进度。</p>
        <p>让 AI 增加一个工具时，可以请它写按钮、字典、图标与引擎方法，但你要追问：是否受数量上限约束？暂停时是否还偷偷计时？clear、重置、换场景、关闭之后是否仍留着状态？是否把点击声音绑在未经用户操作的启动阶段？这些问题比背诵 Canvas API 更能体现维护能力。</p>
        <aside class="callout"><strong>当前证据与下一步：</strong>源码已有上述清理、防裁切与防乱序设计，测试文件覆盖部分桌面/窄屏/横屏与交互情况。本章以当前源码为依据，没有重新运行产品测试，也不把设计推断当成已核验的事故修复经历。你可以据此解释现有实现，再用真实复现补足验证。</aside>`
      }
    ],
    questions: [
      { q: '为什么让玻璃壳倾斜，而把阅读内容分开？', a: '装饰层需要空间感，文字层需要清晰与稳定。当前鼠标倾斜只作用于 glass-shell，文本不跟随壳旋转；同时保留外层布局动画。', followup: '解释 backdrop-filter、filter、mask 分别改变什么。' },
      { q: '固定步长为 1/120 秒，是不是游戏一定有 120 FPS？', a: '不是。物理步频与显示回调频率不同，一个显示回调可能执行零到多步模拟。当前每帧最多6步，限制过长时间差以控制追赶成本。', followup: '为什么达到补算上限后清余额？这种取舍损失什么？' },
      { q: '为什么暂停用原因 Set，而不是一个布尔值？', a: '多个独立原因可能重叠；解除覆盖面板的暂停不应解除用户主动暂停。集合只移除对应原因，全部解除后才恢复。', followup: '关闭组件除了取消 RAF，还需要释放哪些资源？' },
      { q: '小游戏手机感应按钮能点击，就算验证完成了吗？', a: '不算。还要验证权限拒绝、API存在却无采样、屏幕旋转、暂停、手动覆盖与卸载清理。模拟事件能验证逻辑，真实设备仍需验证权限和手感。', followup: 'generation 序号解决哪个异步竞态？为什么 UI 不跟随每个传感器样本更新？' },
      { q: '如何准确介绍这个小游戏的技术实现？', a: 'React + TypeScript 管控制界面，整合改编的本地 JavaScript Game/Physics 核心，以 Canvas 2D 绘制，支持刚体、软体、碎裂与程序音效；不能称为 WebGL 或某个未使用的物理库。', followup: '如果增加一百个物体，你会先检查什么数据或性能记录？' }
    ]
  }
]);
