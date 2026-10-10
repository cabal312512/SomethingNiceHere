(() => {
  'use strict';
  const chapters = (window.SNH_CHAPTERS || []).sort((a, b) => a.order - b.order);
  const terms = window.SNH_GLOSSARY || [];
  const main = document.getElementById('content');
  const outline = document.getElementById('outline');
  const nav = document.getElementById('chapter-nav');
  const key = 'snh-learning-handbook-v1';
  let state = { done: [], ratings: {}, last: 'start' };
  try { const saved = JSON.parse(localStorage.getItem(key)); if (saved && Array.isArray(saved.done)) state = { ...state, ...saved }; } catch (_) { /* File-mode storage may be disabled. Reading still works. */ }
  let activeChapter = null;
  let observer = null;
  let currentQuestion = null;
  let practicePool = [];
  let practiceFilter = '';
  let toastTimer;
  const escape = text => String(text ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const strip = html => { const element = document.createElement('div'); element.innerHTML = html || ''; return element.textContent.replace(/\s+/g, ' ').trim(); };
  const rich = text => /<(p|ul|ol|div|blockquote|strong|br|code|table|details)\b/.test(text || '') ? text : '<p>' + escape(text).replace(/\n/g, '<br>') + '</p>';
  const chapterUrl = (id, section) => '#' + encodeURIComponent(id) + (section ? '~' + encodeURIComponent(section) : '');
  const chapterIndex = id => chapters.findIndex(chapter => chapter.id === id);
  const questionBank = chapters.flatMap(chapter => (chapter.questions || []).map((question, index) => ({ ...question, chapter: chapter.id, chapterTitle: chapter.title, key: chapter.id + '-' + index })));
  const searchIndex = chapters.flatMap(chapter => [{ chapter, title: chapter.title, text: chapter.subtitle + ' ' + (chapter.tags || []).join(' '), id: '' }, ...chapter.sections.map(section => ({ chapter, title: section.title, text: strip(section.html), id: section.id })), { chapter, title: '去源码里找证据', text: (chapter.sources || []).map(source => source.path + ' ' + source.label).join(' '), id: 'sources' }]);
  const levelClass = level => ({ '必须理解': 'core', '核心': 'core', '面试重点': 'interview', '交给 AI': 'ai', '主要交给 AI': 'ai', '选读': 'optional' }[level] || 'optional');
  const badge = level => '<span class="badge ' + levelClass(level) + '">' + escape(level) + '</span>';

  function persist() { try { localStorage.setItem(key, JSON.stringify(state)); } catch (_) { /* Optional progress only. */ } }
  function toast(message) { clearTimeout(toastTimer); const box = document.getElementById('toast'); box.textContent = message; box.classList.add('visible'); toastTimer = setTimeout(() => box.classList.remove('visible'), 2300); }
  function closeNav() { document.body.classList.remove('nav-open'); document.getElementById('menu-toggle').setAttribute('aria-expanded', 'false'); }
  function updateNav() {
    const groups = { 0: '先建立一张地图', 20: '一 · 浏览器与界面', 50: '二 · 数据与服务端', 90: '三 · 交付与维护', 120: '四 · 用 AI 做工程，向人讲清楚' };
    nav.innerHTML = chapters.map((chapter, i) => (groups[chapter.order] ? '<div class="nav-group">' + groups[chapter.order] + '</div>' : '') + '<a class="chapter-link ' + (activeChapter?.id === chapter.id ? 'active' : '') + '" href="' + chapterUrl(chapter.id) + '"' + (activeChapter?.id === chapter.id ? ' aria-current="page"' : '') + '><span class="chapter-number">' + String(i + 1).padStart(2, '0') + '</span><span>' + escape(chapter.title) + '</span><span class="chapter-tick" aria-label="' + (state.done.includes(chapter.id) ? '已掌握' : '尚未标记') + '">' + (state.done.includes(chapter.id) ? '✓' : '') + '</span></a>').join('');
    const done = chapters.filter(chapter => state.done.includes(chapter.id)).length;
    document.getElementById('progress-text').textContent = done + ' / ' + chapters.length;
    const progress = document.getElementById('progress'); progress.max = chapters.length; progress.value = done;
  }
  function decorateTables() { main.querySelectorAll('table').forEach(table => { if (table.parentElement.classList.contains('table-wrap')) return; const wrap = document.createElement('div'); wrap.className = 'table-wrap'; table.before(wrap); wrap.appendChild(table); }); }
  function renderChapter(chapter) {
    activeChapter = chapter;
    state.last = chapter.id; persist();
    const i = chapterIndex(chapter.id);
    document.title = chapter.title + ' · 项目学习手册';
    const read = state.done.includes(chapter.id);
    main.innerHTML = '<div class="print-heading">Something Nice Here · 项目学习手册 · 源码核对 2026-10-10</div><div class="eyebrow">CHAPTER ' + String(i + 1).padStart(2, '0') + ' / ' + chapters.length + '</div><h1>' + escape(chapter.title) + '</h1><p class="subtitle">' + escape(chapter.subtitle) + '</p><div class="chapter-meta">' + badge(chapter.level || '核心') + '<span>建议边读边想 ' + escape(chapter.minutes || 25) + ' 分钟</span><span>·</span><span>' + chapter.sections.length + ' 个小节</span>' + (chapter.tags || []).map(tag => '<span class="badge">' + escape(tag) + '</span>').join('') + '</div>' + chapter.sections.map((section, index) => '<section class="chapter-section" id="' + escape(section.id) + '"><span class="section-number">' + String(i + 1).padStart(2, '0') + '.' + String(index + 1).padStart(2, '0') + '</span><div class="section-heading"><h2>' + escape(section.title) + '</h2>' + badge(section.level || '必须理解') + '</div>' + section.html + '</section>').join('') + '<section class="chapter-section question" id="questions"><span class="section-number">检验一下，不急着看答案</span><h2>合上正文，你能讲清楚吗？</h2>' + (chapter.questions || []).map(question => '<details><summary>' + escape(question.q) + '</summary>' + rich(question.a) + (question.followup ? '<p class="followup"><strong>继续追问：</strong>' + escape(question.followup) + '</p>' : '') + '</details>').join('') + '</section><section class="sources" id="sources"><h2>去源码里找证据</h2><p class="practice-stats">这些链接指向当前项目内的真实文件。浏览器可能打开或下载源码；也可以把下方路径复制到编辑器。先看职责与调用关系，不必逐行背诵。</p><ul class="source-list">' + (chapter.sources || []).map(source => '<li><a href="' + encodeURI('../' + source.path).replace(/#/g, '%23') + '" target="_blank" rel="noopener">' + escape(source.label || source.path) + ' ↗</a><code>' + escape(source.path) + '</code></li>').join('') + '</ul></section><div class="chapter-actions"><button id="mark-done" class="' + (read ? '' : 'primary') + '">' + (read ? '✓ 已掌握 · 取消标记' : '我已经能讲清这一章') + '</button><a href="#practice~' + encodeURIComponent(chapter.id) + '">练习本章面试题 →</a><small>标记由你自己决定，不会自动把翻过当成学会。</small></div><div class="pager">' + (chapters[i - 1] ? '<a href="' + chapterUrl(chapters[i - 1].id) + '"><small>← 上一章</small>' + escape(chapters[i - 1].title) + '</a>' : '<span></span>') + (chapters[i + 1] ? '<a href="' + chapterUrl(chapters[i + 1].id) + '"><small>下一章 →</small>' + escape(chapters[i + 1].title) + '</a>' : '<a href="#practice"><small>读完之后</small>开始随机追问 →</a>') + '</div>';
    outline.innerHTML = '<div class="outline-label">本章路标</div>' + chapter.sections.map(section => '<a href="' + chapterUrl(chapter.id, section.id) + '" data-section="' + escape(section.id) + '">' + escape(section.title) + '</a>').join('') + '<a href="' + chapterUrl(chapter.id, 'questions') + '" data-section="questions">本章练习</a><a href="' + chapterUrl(chapter.id, 'sources') + '" data-section="sources">源码证据</a><div class="outline-footer">先能用自己的话解释，再让 AI 帮你写。<br><br>按 <kbd>/</kbd> 搜索<br>可打印本章为 PDF</div>';
    document.getElementById('mark-done').addEventListener('click', event => { const current = state.done.includes(chapter.id); state.done = current ? state.done.filter(id => id !== chapter.id) : [...state.done, chapter.id]; persist(); updateNav(); event.currentTarget.textContent = current ? '我已经能讲清这一章' : '✓ 已掌握 · 取消标记'; event.currentTarget.classList.toggle('primary', current); toast(current ? '已取消掌握标记' : '记下了。过几天试试不看答案还能不能讲清楚。'); });
    initDemos();
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(entries => { for (const entry of entries) if (entry.isIntersecting) { outline.querySelectorAll('[data-section]').forEach(link => link.classList.toggle('current', link.dataset.section === entry.target.id)); } }, { rootMargin: '-90px 0px -65% 0px', threshold: 0 });
      main.querySelectorAll('section[id]').forEach(section => observer.observe(section));
    }
  }
  function renderSearch(query) {
    document.title = '搜索 · 项目学习手册';
    document.getElementById('search').value = query;
    const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
    const results = words.length ? searchIndex.filter(item => words.every(word => (item.title + ' ' + item.text + ' ' + item.chapter.title).toLocaleLowerCase().includes(word))) : [];
    const excerpt = item => {
      const lower = item.text.toLocaleLowerCase();
      const index = Math.max(0, lower.indexOf(words[0] || ''));
      const start = Math.max(0, index - 45);
      const snippet = (start ? '…' : '') + item.text.slice(start, start + 160) + (item.text.length > start + 160 ? '…' : '');
      const pattern = new RegExp([...words].sort((a, b) => b.length - a.length).map(word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'gi');
      let html = '', cursor = 0;
      for (const match of snippet.matchAll(pattern)) { html += escape(snippet.slice(cursor, match.index)) + '<mark>' + escape(match[0]) + '</mark>'; cursor = match.index + match[0].length; }
      return html + escape(snippet.slice(cursor));
    };
    main.innerHTML = '<div class="eyebrow">FIND THE IDEA</div><h1>先找到你卡住的概念</h1><p class="subtitle">搜索标题、正文与源码路径。多个词用空格分开，会同时匹配。</p><p class="practice-stats">' + (words.length ? '“' + escape(query) + '” · 找到 ' + results.length + ' 处' : '在左侧输入一个词，例如“为什么”“事务”“合并”') + '</p>' + (results.length ? '<ul class="search-results">' + results.map(item => '<li><div class="result-meta">' + escape(item.chapter.title) + '</div><a href="' + chapterUrl(item.chapter.id, item.id) + '">' + escape(item.title) + '</a><p>' + excerpt(item) + '</p></li>').join('') + '</ul>' : '<div class="empty">可以缩短关键词，或者打开<a href="#glossary">概念速查</a>，先把名词换成白话。</div>');
  }
  function renderGlossary(termId) {
    document.title = '概念速查 · 项目学习手册';
    main.innerHTML = '<div class="eyebrow">PLAIN LANGUAGE FIRST</div><h1>一个概念，一次讲清</h1><p class="subtitle">先知道它在解决什么问题，再记英文名字。这里是查字典，不是额外的背诵清单。</p><label for="term-filter" class="practice-stats">筛选名词或含义</label><input id="term-filter" class="glossary-filter" type="search" placeholder="例如：接口、哈希、hydration"><div class="glossary-grid" id="terms">' + terms.map(term => '<article class="term" id="' + escape(term.id) + '"><h2>' + escape(term.name) + '</h2><p>' + escape(term.meaning) + '</p><p><strong>放进本项目：</strong>' + escape(term.project) + '</p><p class="avoid"><strong>别混淆：</strong>' + escape(term.avoid) + '</p></article>').join('') + '</div>';
    document.getElementById('term-filter').addEventListener('input', event => { const value = event.target.value.trim().toLocaleLowerCase(); main.querySelectorAll('.term').forEach(term => { term.hidden = !term.textContent.toLocaleLowerCase().includes(value); }); });
    if (termId) requestAnimationFrame(() => document.getElementById(termId)?.scrollIntoView());
  }
  function renderPractice(filter) {
    document.title = '面试练习 · 项目学习手册';
    practiceFilter = chapters.some(chapter => chapter.id === filter) ? filter : '';
    main.innerHTML = '<div class="eyebrow">EXPLAIN · REASON · SHOW EVIDENCE</div><h1>把答案变成你自己的话</h1><p class="subtitle">先讲 60—90 秒，再展开答案。回答里至少有一个真实项目例子、一条取舍、一个你知道的边界。</p><div class="practice-controls"><label for="practice-filter">出题范围</label><select id="practice-filter"><option value="">全部章节 · ' + questionBank.length + ' 题</option>' + chapters.map(chapter => '<option value="' + escape(chapter.id) + '"' + (chapter.id === practiceFilter ? ' selected' : '') + '>' + escape(chapter.title) + '</option>').join('') + '</select><button id="next-question">换一道题 →</button></div><div id="question-card" class="question-card"></div><p id="practice-stats" class="practice-stats"></p><div class="callout"><strong>别把参考答案逐字背下来。</strong><p>能回答“如果条件改变，我为什么换一种做法”，才说明你理解了。遇到没验证过的细节，可以说“这是我根据源码做的判断，线上还需要这样验证……”</p></div>';
    document.getElementById('practice-filter').addEventListener('change', event => { location.hash = '#practice' + (event.target.value ? '~' + encodeURIComponent(event.target.value) : ''); });
    document.getElementById('next-question').addEventListener('click', nextQuestion);
    practicePool = questionBank.filter(question => !practiceFilter || question.chapter === practiceFilter); nextQuestion();
  }
  function nextQuestion() {
    const available = practicePool.filter(question => question.key !== currentQuestion?.key);
    currentQuestion = (available.length ? available : practicePool)[Math.floor(Math.random() * (available.length || practicePool.length))];
    if (!currentQuestion) return;
    const question = currentQuestion;
    document.getElementById('question-card').innerHTML = '<a class="eyebrow" href="' + chapterUrl(question.chapter, 'questions') + '">' + escape(question.chapterTitle) + ' ↗</a><h2>' + escape(question.q) + '</h2><p class="prompt">按“问题 → 设计 → 为什么 → 边界”四步组织。先开口说，再核对。</p><button id="show-answer" class="primary" aria-expanded="false">我讲完了 · 查看参考思路</button><div class="question-answer" id="question-answer" hidden>' + rich(question.a) + (question.followup ? '<blockquote><strong>面试官继续追问：</strong>' + escape(question.followup) + '</blockquote>' : '') + '<div class="answer-rating"><button data-rating="review">还需要回去看</button><button data-rating="ready">这道能讲明白</button></div></div>';
    document.getElementById('show-answer').addEventListener('click', event => { const answer = document.getElementById('question-answer'); answer.hidden = !answer.hidden; event.currentTarget.setAttribute('aria-expanded', String(!answer.hidden)); event.currentTarget.textContent = answer.hidden ? '我讲完了 · 查看参考思路' : '收起参考思路'; });
    document.querySelectorAll('[data-rating]').forEach(button => button.addEventListener('click', () => { state.ratings[question.key] = button.dataset.rating; persist(); updatePracticeStats(); toast(button.dataset.rating === 'ready' ? '已记录：能讲明白' : '已记录：需要复习'); }));
    updatePracticeStats();
  }
  function updatePracticeStats() { const ready = questionBank.filter(question => state.ratings[question.key] === 'ready').length; const review = questionBank.filter(question => state.ratings[question.key] === 'review').length; document.getElementById('practice-stats').textContent = '全题库 ' + questionBank.length + ' 题 · 自评能讲清 ' + ready + ' 题 · 待复习 ' + review + ' 题（仅保存在这个浏览器）'; }
  function renderAbout() {
    document.title = '使用说明 · 项目学习手册';
    main.innerHTML = '<div class="eyebrow">READ OFFLINE</div><h1>这本手册怎么用</h1><p>直接双击文件夹里的 <code>index.html</code> 即可。不需要启动网站、数据库或安装依赖，整套页面不请求外部网络。</p><ol class="about-list"><li>从第一章建立地图；遇到概念忘记了，打开“概念速查”。</li><li>左侧搜索会检索全部章节的正文、标题与源码路径；键盘按 <kbd>/</kbd> 可直接定位搜索框。</li><li>每章后面的题可以逐个展开，也可以进入“面试练习”随机抽题。建议先讲，再看答案。</li><li>掌握标记和练习自评只存浏览器本地。文件位置改变、浏览器更换或清理存储后可能丢失，不影响手册内容。</li><li>“打印本章”可输出当前一章或保存为 PDF；折叠的学习答案会在打印时展开。</li><li>源码链接假设这个文件夹放在项目根目录下。手册单独复制到别处仍能阅读，但源码链接需要原项目。</li></ol><div class="callout warning"><strong>这是当前版本的学习快照。</strong><p>源码核对日期为 2026-10-10。后续项目继续修改，先核对对应实现再使用这里的细节。文中的改进建议、推演和练习不代表已经完成，也没有虚构生产流量、覆盖率或压测成绩。</p></div><h2>标记是什么意思</h2><p>' + badge('必须理解') + ' 不一定手写，但要知道职责、原因、失败会怎样。</p><p>' + badge('面试重点') + ' 要能用具体场景口头回答，并承受进一步追问。</p><p>' + badge('交给 AI') + ' 理解输入、输出、约束和验收；实现语法主要交给工具。</p><p>' + badge('选读') + ' 现在可以略读，遇到相关问题再回来。</p><p><a href="' + chapterUrl(state.last || 'start') + '">继续上次阅读 →</a></p><button id="reset-progress">清空手册学习标记</button><p class="practice-stats">只影响这本手册的本地标记，不触碰项目数据库或账号。</p>';
    document.getElementById('reset-progress').addEventListener('click', () => { if (confirm('清空手册内的掌握标记和练习自评？项目数据不受影响。')) { state.done = []; state.ratings = {}; persist(); updateNav(); toast('手册学习标记已清空'); } });
  }
  function initDemos() {
    const requestDemo = document.querySelector('[data-demo="request"]');
    if (requestDemo) {
      const steps = [
        ['浏览器：先给人反馈', '你点“留下一个”后，组件保存输入并显示提交状态。这里可以做字数提示，但浏览器里的规则不能代替服务端校验。'],
        ['API 客户端：把意图变成请求', '客户端准备当前会话和 CSRF 令牌，同源请求带上 Cookie。它传的是用户输入；ownerId、审核结论等权威字段不应该由访客随意指定。'],
        ['API：检查这张请求单', '服务端检查来源、身份、访问频率和字段结构。失败要返回可理解的错误。TypeScript 在这里不会自动挡住恶意 JSON，运行时仍需 Zod 等校验。'],
        ['业务层：按网站规则决定', 'GardenService 检查标签是否可用，给内容赋予真实归属，执行当前自动审核规则。通过才 published；命中规则的内容进入相应处置状态。'],
        ['仓储与数据库：落地并守住约束', 'PostgreSQL 仓储保存同一套 content 记录。数据库检查主键、引用等约束。框架中的对象只有成功写入后，才成为持久保存的数据。'],
        ['返回页面：成功不总等于公开', '浏览器收到结果再更新状态。若内容待审核，用户可以知道“已收到”，但发现页只选公开可用的内容。展示、权限和存储各自有明确边界。']
      ]; let step = 0;
      const draw = () => { requestDemo.querySelector('.demo-output').innerHTML = '<div class="demo-step">' + (step + 1) + ' / ' + steps.length + ' · 简化的解释模型，并非逐行调用栈</div><h3>' + steps[step][0] + '</h3><p>' + steps[step][1] + '</p>'; requestDemo.querySelector('.demo-track').innerHTML = steps.map((_, i) => '<span class="' + (i <= step ? 'active' : '') + '"></span>').join(''); requestDemo.querySelector('[data-prev]').disabled = step === 0; requestDemo.querySelector('[data-next]').textContent = step === steps.length - 1 ? '从头再走一遍' : '下一站 →'; };
      requestDemo.querySelector('[data-next]').addEventListener('click', () => { step = (step + 1) % steps.length; draw(); }); requestDemo.querySelector('[data-prev]').addEventListener('click', () => { step = Math.max(0, step - 1); draw(); }); draw();
    }
    const ownership = document.querySelector('[data-demo="ownership"]');
    if (ownership) {
      const views = {
        anonymous: ['还没登录：两段各有主人的经历', '浏览器匿名身份 B 拥有投稿乙、互动乙；既有账号关联的身份 A 拥有投稿甲、互动甲。content 不需要分成“匿名投稿表”和“账号投稿表”，两边都用 ownerId 指向稳定身份。'],
        login: ['登录完成：身份能识别，合并仍要确认', '登录证明你有权使用账号 A。当前设计会提供把此浏览器匿名资料并入账号的选择；登录本身不等于强行认领共享浏览器上留下的一切。'],
        merge: ['确认合并：改归属，处理冲突，保留内容', '服务端在事务内处理 B→A。内容改归属；同一内容重复互动按规则合并；回执等历史不能简单覆盖。B 会留下合并去向，旧凭证失效，避免重复操作把数据搬来搬去。具体字段以身份章节为准。'],
        logout: ['退出后：账号内容仍在账号里', '退出撤销这次登录授权，不能把账号全部内容复制回匿名状态。浏览器之后怎样继续匿名使用与账号历史保存是两个问题。共享设备尤其要守住这个边界。']
      };
      ownership.querySelectorAll('[data-state]').forEach(button => button.addEventListener('click', () => { ownership.querySelectorAll('[data-state]').forEach(b => { b.classList.toggle('primary', b === button); b.setAttribute('aria-pressed', String(b === button)); }); const view = views[button.dataset.state]; ownership.querySelector('.demo-output').innerHTML = '<h3>' + view[0] + '</h3><p>' + view[1] + '</p>'; })); ownership.querySelector('[data-state]').click();
    }
  }
  function route() {
    if (observer) observer.disconnect();
    activeChapter = null; outline.innerHTML = '';
    let id = 'start', suffix = '';
    try { const parts = location.hash.slice(1).split('~'); id = decodeURIComponent(parts[0] || 'start'); suffix = decodeURIComponent(parts.slice(1).join('~')); } catch (_) { /* Fallback to the first chapter. */ }
    if (id === 'search') renderSearch(suffix);
    else if (id === 'glossary') renderGlossary(suffix);
    else if (id === 'practice') renderPractice(suffix);
    else if (id === 'about') renderAbout();
    else { const chapter = chapters.find(item => item.id === id) || chapters[0]; if (!chapter) { main.textContent = '章节文件未能加载，请把整个手册文件夹一起复制后打开。'; return; } renderChapter(chapter); }
    updateNav(); decorateTables(); closeNav();
    requestAnimationFrame(() => { const target = suffix && id !== 'search' && id !== 'practice' ? document.getElementById(suffix) : null; if (target) target.scrollIntoView({ behavior: 'instant', block: 'start' }); else window.scrollTo({ top: 0, behavior: 'instant' }); });
  }
  document.getElementById('search-form').addEventListener('submit', event => { event.preventDefault(); const query = document.getElementById('search').value.trim(); location.hash = '#search~' + encodeURIComponent(query); });
  document.getElementById('menu-toggle').addEventListener('click', event => { const open = document.body.classList.toggle('nav-open'); event.currentTarget.setAttribute('aria-expanded', String(open)); });
  main.addEventListener('click', closeNav);
  document.addEventListener('keydown', event => { const editing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || document.activeElement.isContentEditable; if (event.key === '/' && !editing) { event.preventDefault(); if (matchMedia('(max-width:760px)').matches) { document.body.classList.add('nav-open'); document.getElementById('menu-toggle').setAttribute('aria-expanded', 'true'); } document.getElementById('search').focus(); } if (event.key === 'Escape') { closeNav(); document.getElementById('search').blur(); } });
  let printDetails = [];
  window.addEventListener('beforeprint', () => { printDetails = [...main.querySelectorAll('details:not([open])')]; printDetails.forEach(detail => { detail.open = true; }); });
  window.addEventListener('afterprint', () => { printDetails.forEach(detail => { detail.open = false; }); printDetails = []; });
  document.getElementById('print-button').addEventListener('click', () => window.print());
  window.addEventListener('hashchange', route);
  route();
})();
