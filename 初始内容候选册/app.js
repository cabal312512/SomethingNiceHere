(() => {
  'use strict';
  const items = window.SNH_CANDIDATES || [];
  const locales = { zh: '中文', en: 'English', ja: '日本語', ko: '한국어' };
  const kindNames = { found:'今天捡到了什么', borrow:'借我十分钟', patch:'快乐补丁', letter:'以后有人会遇见' };
  const tagNames = { pretty:'今天很漂亮', funny:'今天很好笑', animals:'遇见小动物', food:'好吃的东西', kindness:'被温柔对待', little:'说不清的开心', sky:'抬头的天空', nature:'草木之间', music:'耳边的声音', city:'街角偶遇', handmade:'亲手做的', unexpected:'意料之外', books:'书页里捡到的', seasons:'季节来信', light:'光落下的地方', everyday:'普通日子', tired:'有点累', bored:'有点无聊', lonely:'一个人', stuck:'开始不了', rain:'下雨了', unlucky:'有点倒霉', anxious:'有点焦虑', restless:'静不下来', overwhelmed:'事情太多', homesick:'想家了', sleepy:'没睡醒', uncertain:'拿不定主意', scattered:'注意力跑远了', blue:'有点低落', celebrating:'想庆祝一下', curious:'想找点新鲜的', any:'刚好路过的人', late:'深夜还醒着的人', first:'第一次来的人', birthday:'今天生日的人', monday:'周一早上的人', exam:'考试没考好的人', newstart:'刚刚重新出发的人', missing:'正在想念谁的人', farewell:'刚刚告别的人', waiting:'还在等待的人', brave:'鼓起勇气的人', weekend:'周末的自己', winter:'寒冷日子里的人', graduation:'即将毕业的人', ordinary:'度过普通一天的人' };
  const storageKey = 'snh-content-candidates-v1';
  let saved = { versions:{}, statuses:{} };
  try { const stored = JSON.parse(localStorage.getItem(storageKey)); if (stored && typeof stored === 'object') saved = { versions: stored.versions || {}, statuses: stored.statuses || {} }; } catch (_) { /* Offline reading also works without storage. */ }
  let kind = 'found', language = 'zh', status = 'all', query = '', editing = null, toastTimer;
  const cards = document.getElementById('cards');
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const itemById = id => items.find(item => item.id === id);
  const keyFor = (item, lang) => item.id + ':' + lang;
  const getText = (item, lang) => ({ ...item.text[lang], ...(saved.versions[keyFor(item, lang)] || {}) });
  const getStatus = (item, lang) => saved.statuses[keyFor(item, lang)] || 'unseen';
  const isModified = (item, lang) => { const text = getText(item, lang); return ['title','body','bug'].some(field => (text[field] || '') !== (item.text[lang][field] || '')); };
  function persist() { try { localStorage.setItem(storageKey, JSON.stringify(saved)); return true; } catch (_) { toast('浏览器禁止保存本地数据；当前页面可继续使用，关闭后不会保留改稿。'); return false; } }
  function toast(message) { clearTimeout(toastTimer); const box = document.getElementById('toast'); box.textContent = message; box.classList.add('visible'); toastTimer = setTimeout(() => box.classList.remove('visible'), 2300); }
  function parameters(item, lang) { const text = getText(item, lang); return { kind:item.kind, locale:lang, title:text.title, body:text.body, bug:item.kind === 'patch' ? text.bug : '', moods:item.moods || ['tired'], category:item.tag || 'little', minutes:item.minutes || 10, cost:item.cost ?? 0, energy:item.energy || 'low', outdoors:item.outdoors || false, condition:item.condition || 'any', delayDays:0 }; }
  const displayValue = value => Array.isArray(value) ? JSON.stringify(value) : String(value);
  const fieldDescriptions = { kind:'模块标识', locale:'这一条的语言', title:'标题 · 2—80 字符', body:'正文 · 5—600 字符', bug:'补丁的小问题 · 2—120 字符；其他模块留空', moods:'心情匹配 · 保留方括号与英文双引号', category:'发现模块的分类标识', minutes:'借时间的分钟数；其他模块可用默认值', cost:'预算值；本册活动默认不花钱', energy:'low＝一点点；medium＝走动一下', outdoors:'false＝室内；true＝需要出门', condition:'信件遇见条件', delayDays:'0＝通过后可用；信件也可选 7 / 30 / 90' };
  function parameterPanel(item, lang) {
    return '<details class="fields"><summary>后台字段 · 逐项照着填</summary><p class="field-note">数据库 → 投稿内容 → 新增记录。此处是字段对照，不是导入文件。<button data-action="help" class="inline-help">看完整步骤</button></p><div class="field-list">' + Object.entries(parameters(item, lang)).map(([field, value]) => '<div class="field-item"><span class="key">' + field + '</span><div><div class="value">' + (value === '' ? '<em>留空</em>' : escape(displayValue(value))) + '</div><div class="field-description">' + escape(fieldDescriptions[field]) + '</div></div><button data-action="copy-field" data-field="' + field + '" aria-label="复制 ' + field + '">复制</button></div>').join('') + '</div></details>';
  }
  function versionHtml(item, lang) {
    const text = getText(item, lang), current = getStatus(item, lang), modified = isModified(item, lang);
    return '<div class="variant" lang="' + (lang === 'zh' ? 'zh-CN' : lang) + '" data-id="' + item.id + '" data-locale="' + lang + '"><div class="variant-heading"><span>' + locales[lang] + ' · ' + lang + '</span><span class="' + (modified ? 'modified' : '') + '">' + (modified ? '已改本地稿 · ' : '') + text.body.length + '/600</span></div><h2 class="candidate-title">' + escape(text.title) + '</h2>' + (item.kind === 'patch' ? '<div class="bug"><small lang="zh-CN">遇到的小问题 · bug</small>' + escape(text.bug) + '</div>' : '') + '<p class="body">' + escape(text.body) + '</p><div class="tools" lang="zh-CN"><div class="copy-row"><button data-action="copy-field" data-field="title">复制标题</button><button data-action="copy-field" data-field="body">复制正文</button>' + (item.kind === 'patch' ? '<button data-action="copy-field" data-field="bug">复制小问题</button>' : '') + '</div><div class="pick-row">' + [['picked','选这版'],['rewrite','留着再改'],['skip','暂时不选']].map(([value,label]) => '<button data-action="status" data-status="' + value + '" aria-pressed="' + (current === value) + '">' + (current === value ? '✓ ' : '') + label + '</button>').join('') + '<button class="edit-button" data-action="edit">改稿 / 备注</button></div>' + (text.note ? '<p class="personal-note">我的备注：' + escape(text.note) + '</p>' : '') + (lang !== 'zh' && language !== 'compare' ? '<details class="original-zh"><summary>看中文场景</summary><p><b>' + escape(getText(item,'zh').title) + '</b><br>' + escape(getText(item,'zh').body) + '</p></details>' : '') + parameterPanel(item,lang) + '</div></div>';
  }
  function cardHtml(item) {
    const label = item.kind === 'found' ? tagNames[item.tag] : item.kind === 'letter' ? tagNames[item.condition] : (item.moods || []).map(mood => tagNames[mood]).join(' / ');
    return '<article class="card" data-kind="' + item.kind + '" id="card-' + item.id + '"><header class="card-head"><div><span class="card-id">' + item.id + '</span><span class="tag">' + escape(label || kindNames[item.kind]) + '</span></div><span class="voice">' + escape(item.voice || '') + '</span></header><div class="variants">' + (language === 'compare' ? Object.keys(locales) : [language]).map(lang => versionHtml(item,lang)).join('') + '</div><p class="card-note">' + (item.kind === 'borrow' ? item.minutes + ' 分钟 · ' + (item.outdoors ? '户外' : '室内') + ' · ' + (item.cost ? '预算 ' + item.cost : '不花钱') + '　' : '') + escape(item.note || '') + '</p></article>';
  }
  function render() {
    const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
    const filtered = items.filter(item => {
      if (kind !== 'all' && item.kind !== kind) return false;
      const langs = language === 'compare' ? Object.keys(locales) : [language];
      if (status !== 'all' && !langs.some(lang => getStatus(item,lang) === status)) return false;
      const searchable = [item.id, kindNames[item.kind], item.voice, item.note, tagNames[item.tag], tagNames[item.condition], ...(item.moods || []).map(mood => tagNames[mood]), ...Object.keys(locales).flatMap(lang => Object.values(getText(item,lang)))].join(' ').toLocaleLowerCase();
      return words.every(word => searchable.includes(word));
    });
    cards.classList.toggle('compare', language === 'compare');
    cards.innerHTML = filtered.length ? filtered.map(cardHtml).join('') : '<div class="empty">当前条件下没有内容。可以换个语言，或者清除筛选。<br><button data-action="reset">查看全部候选</button></div>';
    document.getElementById('result-count').textContent = '显示 ' + filtered.length + ' 组 · ' + (language === 'compare' ? '四语对照（任一版符合标记即展示全组）' : locales[language]) + (query ? ' · 搜索匹配四种语言' : '');
    const selected = items.reduce((count,item) => count + Object.keys(locales).filter(lang => getStatus(item,lang) === 'picked').length,0);
    document.getElementById('selected-count').textContent = selected;
    document.getElementById('total-count').textContent = items.length + ' 组 / ' + items.length * 4 + ' 个语言版本';
    document.querySelectorAll('[data-kind]').forEach(button => { if (button.tagName === 'BUTTON') button.setAttribute('aria-pressed',String(button.dataset.kind === kind)); });
    document.querySelectorAll('[data-lang]').forEach(button => button.setAttribute('aria-pressed',String(button.dataset.lang === language)));
    document.getElementById('status-filter').value = status;
  }
  async function copy(text) {
    try { if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); toast('已复制'); return; } } catch (_) { /* Fall back for local files / browser restrictions. */ }
    const input = document.createElement('textarea'); input.value = text; input.readOnly = true; input.style.position = 'fixed'; input.style.left = '-9999px'; document.body.appendChild(input); input.select(); let success = false; try { success = document.execCommand('copy'); } catch (_) {} input.remove(); toast(success ? '已复制' : '浏览器未允许复制，请选中文字后按 Ctrl+C。');
  }
  function openDialog(id) { const dialog = document.getElementById(id); if (!dialog.open) dialog.showModal(); }
  function openEditor(item,lang) {
    editing = {item,lang}; const text = getText(item,lang);
    document.getElementById('editor-meta').textContent = item.id + ' / ' + kindNames[item.kind] + ' / ' + locales[lang];
    document.getElementById('edit-title').value = text.title;
    document.getElementById('edit-body').value = text.body;
    document.getElementById('edit-bug').value = text.bug || '';
    document.getElementById('edit-note').value = text.note || '';
    document.getElementById('bug-field').hidden = item.kind !== 'patch';
    document.getElementById('edit-bug').required = item.kind === 'patch';
    document.getElementById('edit-bug').minLength = item.kind === 'patch' ? 2 : 0;
    document.getElementById('edit-error').textContent = '';
    updateCounts(); openDialog('editor');
  }
  function updateCounts() { for (const [field,max] of [['title',80],['body',600],['bug',120]]) document.getElementById(field+'-count').textContent = document.getElementById('edit-'+field).value.length + ' / ' + max; }
  cards.addEventListener('click', event => {
    const button = event.target.closest('button[data-action]'); if (!button) return;
    const action = button.dataset.action;
    if (action === 'reset') { kind='all';status='all';query='';document.getElementById('search').value='';render();return; }
    if (action === 'help') { openDialog('help');return; }
    const variant = button.closest('.variant'); if (!variant) return;
    const item = itemById(variant.dataset.id), lang = variant.dataset.locale;
    if (action === 'copy-field') { const value = parameters(item,lang)[button.dataset.field]; copy(displayValue(value)); }
    if (action === 'edit') openEditor(item,lang);
    if (action === 'status') { const key=keyFor(item,lang); const next = button.dataset.status; if (saved.statuses[key] === next) delete saved.statuses[key]; else saved.statuses[key] = next; const kept = persist(); render(); if (kept) toast(saved.statuses[key] === 'picked' ? '已选中 '+item.id+' · '+locales[lang] : saved.statuses[key] === 'rewrite' ? '已留待修改' : saved.statuses[key] === 'skip' ? '已标为暂时不选' : '已取消标记'); }
  });
  document.getElementById('kind-tabs').addEventListener('click',event => { const button=event.target.closest('[data-kind]');if(!button)return;kind=button.dataset.kind;render(); });
  document.getElementById('language-tabs').addEventListener('click',event => { const button=event.target.closest('[data-lang]');if(!button)return;language=button.dataset.lang;render(); });
  document.getElementById('search').addEventListener('input',event => { query=event.target.value;render(); });
  document.getElementById('status-filter').addEventListener('change',event => { status=event.target.value;render(); });
  document.getElementById('show-picked').addEventListener('click',() => { kind='all';language='compare';status='picked';query='';document.getElementById('search').value='';render();document.querySelector('.toolbar').scrollIntoView({behavior:'smooth',block:'start'}); });
  ['help-open','help-bottom'].forEach(id=>document.getElementById(id).addEventListener('click',()=>openDialog('help')));
  document.getElementById('notes-open').addEventListener('click',()=>openDialog('notes'));
  document.getElementById('top-button').addEventListener('click',()=>window.scrollTo({top:0,behavior:'smooth'}));
  document.querySelectorAll('[data-close]').forEach(button=>button.addEventListener('click',()=>document.getElementById(button.dataset.close).close()));
  document.querySelectorAll('dialog').forEach(dialog=>dialog.addEventListener('click',event=>{if(event.target!==dialog)return;const rect=dialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();}));
  ['edit-title','edit-body','edit-bug'].forEach(id=>document.getElementById(id).addEventListener('input',updateCounts));
  document.getElementById('editor-form').addEventListener('submit',event=>{
    event.preventDefault();if(!editing)return;
    const {item,lang}=editing;const text={title:document.getElementById('edit-title').value.trim(),body:document.getElementById('edit-body').value.trim(),bug:item.kind==='patch'?document.getElementById('edit-bug').value.trim():'',note:document.getElementById('edit-note').value.trim()};
    if(text.title.length<2||text.body.length<5||(item.kind==='patch'&&text.bug.length<2)){document.getElementById('edit-error').textContent='标题至少 2 字符，正文至少 5 字符；补丁的小问题至少 2 字符。';return;}
    saved.versions[keyFor(item,lang)]=text;const kept=persist();document.getElementById('editor').close();render();if(kept)toast('已保存本地候选稿，网站数据库没有改变。');
  });
  document.getElementById('restore-original').addEventListener('click',()=>{if(!editing)return;if(!confirm('恢复当前语言版本的原稿？你的备注会保留。'))return;const {item,lang}=editing;document.getElementById('edit-title').value=item.text[lang].title;document.getElementById('edit-body').value=item.text[lang].body;document.getElementById('edit-bug').value=item.text[lang].bug||'';updateCounts();toast('原稿已放回输入框，点击保存后生效。');});
  render();
})();
