/** Small, curated vocabulary shared by the picker and discovery service.
 * Personal links never mutate this dictionary. Ambiguous phrases stay unclassified. */
export type TermScope = 'mood' | 'category' | 'condition';
export type TermLink = {
  scope: TermScope;
  term: string;
  target: string | null;
};
export type ContentTopics = Record<TermScope, string[]>;

const words: Record<TermScope, Record<string, string>> = {
  mood: {
    tired:
      '有点累|好累|累了|疲惫|疲倦|疲劳|精疲力尽|累|tired|exhausted|worn out|fatigue|疲れた|疲れ|くたくた|지쳤어요|피곤해요|피곤|疲憊',
    bored:
      '有点无聊|无聊|没意思|無聊|bored|boring|nothing to do|退屈|暇|심심해요|지루해요',
    lonely:
      '有点孤单|孤单|孤独|寂寞|孤單|lonely|alone|寂しい|ひとりぼっち|외로워요|외로움',
    stuck:
      '卡住了|卡住|拖延|没灵感|卡壳|stuck|blocked|procrastinating|行き詰まった|進まない|막혔어요|막막해요',
    rain: '下雨天|下雨了|下雨|雨天|雨の日|雨|rain|rainy|비 오는 날|비가 와요',
    unlucky: '有点倒霉|倒霉|不顺|倒楣|unlucky|bad luck|ついてない|운이 없어요',
    anxious:
      '有点焦虑|焦虑|紧张|担心|焦慮|anxious|anxiety|worried|nervous|少し不安|不安|緊張|불안해요|불안|걱정',
    restless:
      '静不下来|坐立不安|烦躁|restless|agitated|落ち着かない|そわそわ|마음이 바빠요|초조해요',
    overwhelmed:
      '事情太多|忙不过来|压力大|忙不完|overwhelmed|too much|overloaded|いっぱいいっぱい|忙しすぎる|벅차요|벅차',
    homesick:
      '想家了|想家|homesick|missing home|家が恋しい|ホームシック|집이 그리워요',
    sleepy: '没睡醒|想睡觉|困了|困倦|sleepy|drowsy|眠たい|眠い|졸려요|졸림',
    uncertain:
      '拿不定主意|犹豫|纠结|迷茫|unsure|uncertain|indecisive|迷っている|迷う|잘 모르겠어요|망설여요',
    scattered:
      '注意力跑远了|走神|分心|注意力不集中|distracted|scattered|気が散る|집중이 안 돼요|산만해요',
    blue: '有点低落|低落|难过|伤心|难受|難過|feeling blue|sad|down|少ししょんぼり|悲しい|조금 울적해요|슬퍼요',
    celebrating:
      '想庆祝一下|庆祝|开心|高兴|慶祝|celebrating|happy|celebrate|お祝いしたい|嬉しい|축하하고 싶어요|기뻐요',
    curious:
      '想找点新鲜的|好奇|新鲜|探索|curious|curiosity|何か新しいこと|好奇心|새로운 게 궁금해요|궁금해요',
  },
  category: {
    pretty:
      '好看的|好看|漂亮|美丽|美麗|pretty|beautiful|beauty|きれい|綺麗|예쁜 것|예뻐요|아름다운',
    funny:
      '好笑的|好笑|搞笑|幽默|funny|humor|humour|笑える|面白い|웃긴 것|재미있는',
    animals:
      '小动物|动物|猫咪|小猫|猫|狗狗|小狗|狗|鸟儿|鸟|寵物|小動物|animals|animal|pet|pets|cat|cats|dog|dogs|bird|動物|ねこ|猫ちゃん|犬|동물|고양이|강아지',
    food: '好吃的|食物|美食|甜点|咖啡|吃的|food|snack|dessert|coffee|おいしいもの|食べ物|おやつ|음식|맛있는 것|간식',
    kindness:
      '小小善意|善意|温柔|暖心|助人|kindness|kind|gentle|やさしさ|優しさ|작은 친절|친절',
    little:
      '说不清的小事|小事|细碎|琐碎|little things|tiny things|little|小さなこと|ささやかなこと|작은 일|사소한 것',
    sky: '抬头的天空|天空|蓝天|白云|云朵|晚霞|藍天|above us|sky|cloud|clouds|見上げた空|空|雲|올려다본 하늘|하늘|구름',
    nature:
      '草木之间|自然|草木|植物|花朵|树木|森林|nature|growing things|plants|flowers|forest|草木のあいだ|自然|花|풀과 나무 사이|자연|꽃',
    music:
      '耳边的声音|音乐|歌声|声音|音樂|music|little sounds|song|sounds|耳に届いた音|音楽|歌|귓가의 소리|음악|노래',
    city: '街角偶遇|街角|城市|街道|city|street corners|street|urban|街角で|街角|都会|길모퉁이에서|도시|거리',
    handmade:
      '亲手做的|手工|手作|自制|handmade|craft|crafts|手づくり|手作り|직접 만든 것|수공예',
    unexpected:
      '意料之外|意外|惊喜|驚喜|unexpected|surprise|思いがけず|予想外|뜻밖의 순간|뜻밖',
    books:
      '书页里捡到的|书籍|读书|阅读|书|讀書|books|book|reading|between pages|本のページで|本|読書|책장 사이|책|독서',
    seasons:
      '季节来信|季节|春天|夏天|秋天|冬天|季節|a new season|seasons|season|spring|summer|autumn|winter|季節の便り|계절의 소식|계절',
    light:
      '光落下的地方|阳光|光影|日光|光线|where light falls|light|sunlight|光のある場所|光|日差し|빛이 머무는 곳|빛|햇살',
    everyday:
      '普通日子|日常|生活|平凡|everyday|ordinary days|daily life|いつもの日々|日常|평범한 하루|일상',
  },
  condition: {
    any: '刚好路过的人|路过|任何人|anyone|any|passing by|通りかかった人|誰でも|지나가는 사람|누구나',
    rain: '下雨天的人|下雨天|雨天|下雨|rain|rainy day|雨の日の人|雨の日|비 오는 날의 누군가|비 오는 날',
    late: '深夜还醒着的人|深夜|夜深了|夜猫子|late night|late|sleepless night|夜更かしの人|深夜|잠 못 드는 밤|늦은 밤',
    first:
      '第一次来的人|第一次|初次|初来乍到|first visit|first|first time|初めての人|はじめて|처음 온 사람|처음',
    birthday:
      '今天过生日的人|过生日|生日|birthday|誕生日の人|誕生日|생일인 사람|생일',
    monday:
      '周一早晨的人|周一|星期一|monday morning|monday|月曜の朝の人|月曜日|월요일 아침의 누군가|월요일',
    exam: '正在考试的人|考试|考前|备考|考試|exam|exams|test day|試験を控えた人|試験|시험을 앞둔 사람|시험',
    newstart:
      '刚刚重新出发的人|重新出发|新开始|重新开始|starting again|new start|fresh start|新しく始める人|再出発|다시 시작하는 사람|새 출발',
    missing:
      '正在想念谁的人|想念|思念|missing someone|missing|誰かを想う人|恋しい|누군가 그리운 사람|그리움',
    farewell:
      '刚刚告别的人|告别|分别|离别|告別|saying goodbye|farewell|goodbye|別れのあとに|別れ|이별을 한 사람|이별',
    waiting:
      '还在等待的人|等待|等候|still waiting|waiting|待っている人|待つ|기다리는 사람|기다림',
    brave:
      '鼓起勇气的人|勇气|勇敢|勇氣|finding courage|brave|courage|勇気を出した人|勇気|용기를 낸 사람|용기',
    weekend:
      '周末的自己|周末|週末|a quiet weekend|weekend|週末のひととき|주말의 나|주말',
    winter:
      '寒冷日子里的人|寒冷|冬天|on a cold day|winter|cold day|寒い日の人|寒い日|추운 날의 누군가|추운 날',
    graduation:
      '即将毕业的人|毕业|畢業|about to graduate|graduation|graduate|卒業を迎える人|卒業|졸업을 앞둔 사람|졸업',
    ordinary:
      '度过普通一天的人|普通一天|平常的一天|an ordinary day|ordinary|普通の一日を過ごす人|普通の日|평범한 하루를 보낸 사람|평범한 하루',
  },
};

export function normalizeTerm(value: string): string {
  return value
    .replace(/^custom:/u, '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\p{P}\p{Z}\s]/gu, '')
    .trim();
}
const dictionary = Object.fromEntries(
  Object.entries(words).map(([scope, entries]) => [
    scope,
    Object.entries(entries).map(([id, text]) => ({
      id,
      aliases: [...new Set([id, ...text.split('|')].map(normalizeTerm))],
    })),
  ]),
) as Record<TermScope, { id: string; aliases: string[] }[]>;

// Never treat a negated phrase as its positive label; uncertain wording remains editable.
const negated =
  /(?:不|没|沒|别|別|非|无须|无需|not\b|never\b|don['’]?t\b|without\b|ない|じゃない|않|아니)/iu;
export function suggestTopics(scope: TermScope, value: string): string[] {
  const raw = value.replace(/^custom:/u, '');
  const key = normalizeTerm(raw);
  if (!key) return [];
  const entries = dictionary[scope];
  const exact = entries
    .filter((entry) => entry.aliases.includes(key))
    .map((entry) => entry.id);
  if (exact.length || negated.test(raw)) return exact;
  return entries
    .filter((entry) =>
      entry.aliases.some((alias) => {
        if (alias.length < 2 || !key.includes(alias)) return false;
        if (/^[a-z]+$/u.test(alias)) {
          // Word boundaries avoid matching "cat" inside "vacation".
          return raw
            .toLowerCase()
            .split(/[^a-z]+/u)
            .includes(alias);
        }
        return !/^[a-z]+$/u.test(key);
      }),
    )
    .map((entry) => entry.id);
}
export function resolveTopics(
  scope: TermScope,
  value: string,
  links: TermLink[] = [],
): string[] {
  if (!value.startsWith('custom:') && words[scope][value]) return [value];
  const link = links.find(
    (entry) =>
      entry.scope === scope &&
      normalizeTerm(entry.term) === normalizeTerm(value),
  );
  if (link)
    return link.target &&
      (words[scope][link.target] || link.target.startsWith('custom:'))
      ? [link.target]
      : [];
  const inferred = suggestTopics(scope, value);
  return inferred.length === 1 ? inferred : [];
}
export function contentTopics(
  input: {
    moods: string[];
    category: string;
    condition: string;
    categoryTags?: string[];
    conditionTags?: string[];
  },
  links: TermLink[] = [],
): ContentTopics {
  return {
    mood: [
      ...new Set(
        input.moods.flatMap((value) => resolveTopics('mood', value, links)),
      ),
    ],
    category: [
      ...new Set(
        [input.category, ...(input.categoryTags ?? [])].flatMap((value) =>
          resolveTopics('category', value, links),
        ),
      ),
    ],
    condition: [
      ...new Set(
        [input.condition, ...(input.conditionTags ?? [])].flatMap((value) =>
          resolveTopics('condition', value, links),
        ),
      ),
    ],
  };
}
function oneEdit(a: string, b: string): boolean {
  if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 1)
    return false;
  let i = 0,
    j = 0,
    edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length >= b.length) i++;
    if (b.length >= a.length) j++;
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}
export function termSearchScore(
  scope: TermScope,
  value: string,
  label: string,
  search: string,
  links: TermLink[] = [],
): number {
  const needle = normalizeTerm(search),
    text = normalizeTerm(label);
  if (!needle) return 1;
  if (needle === text) return 100;
  if (text.includes(needle)) return 95;
  const targets = resolveTopics(scope, value, links);
  if (
    resolveTopics(scope, `custom:${search}`, links).some((target) =>
      targets.includes(target),
    )
  )
    return 90;
  if (
    links.some(
      (link) =>
        link.scope === scope &&
        link.target &&
        targets.includes(link.target) &&
        normalizeTerm(link.term).includes(needle),
    )
  )
    return 85;
  if (suggestTopics(scope, search).some((id) => targets.includes(id)))
    return 90;
  if (
    dictionary[scope].some(
      (entry) =>
        targets.includes(entry.id) &&
        entry.aliases.some((alias) => alias.includes(needle)),
    )
  )
    return 75;
  if (
    oneEdit(text, needle) ||
    dictionary[scope].some(
      (entry) =>
        targets.includes(entry.id) &&
        entry.aliases.some((alias) => oneEdit(alias, needle)),
    )
  )
    return 50;
  return 0;
}
export function termMatch(
  scope: TermScope,
  stored: string[],
  query: string,
  topics?: string[],
  links: TermLink[] = [],
): number {
  const key = normalizeTerm(query);
  if (stored.some((value) => normalizeTerm(value) === key)) return 100;
  const target = resolveTopics(scope, query, links);
  const existing =
    topics ?? stored.flatMap((value) => resolveTopics(scope, value));
  if (target.some((id) => existing.includes(id))) return 90;
  // Gentle spelling tolerance only for otherwise unknown custom words. Known
  // concepts and negations must not become different concepts through fuzzy matching.
  if (
    !target.length &&
    !negated.test(query) &&
    query.startsWith('custom:') &&
    stored.some(
      (value) =>
        value.startsWith('custom:') &&
        !resolveTopics(scope, value).length &&
        !negated.test(value) &&
        oneEdit(normalizeTerm(value), key),
    )
  )
    return 50;
  return 0;
}
