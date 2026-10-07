import {
  moodPresets,
  categoryPresets,
  conditionPresets,
  type Locale,
  type PublicTag,
} from '@snh/contracts';
import { copy } from './i18n';
let sharedTags: PublicTag[] | undefined;
export function setChoiceTags(tags: PublicTag[]) {
  sharedTags = tags;
}
export type ChoiceScope = 'mood' | 'category' | 'condition';
export const presets = {
  mood: moodPresets,
  category: categoryPresets,
  condition: conditionPresets,
};
const labels: Record<string, [string, string, string, string]> = {
  anxious: ['有点焦虑', 'Anxious', '少し不安', '불안해요'],
  restless: ['静不下来', 'Restless', '落ち着かない', '마음이 바빠요'],
  overwhelmed: ['事情太多', 'Overwhelmed', 'いっぱいいっぱい', '벅차요'],
  homesick: ['想家了', 'Missing home', '家が恋しい', '집이 그리워요'],
  sleepy: ['没睡醒', 'Sleepy', '眠たい', '졸려요'],
  uncertain: ['拿不定主意', 'Unsure', '迷っている', '잘 모르겠어요'],
  scattered: ['注意力跑远了', 'Distracted', '気が散る', '집중이 안 돼요'],
  blue: ['有点低落', 'Feeling blue', '少ししょんぼり', '조금 울적해요'],
  celebrating: ['想庆祝一下', 'Celebrating', 'お祝いしたい', '축하하고 싶어요'],
  curious: ['想找点新鲜的', 'Curious', '何か新しいこと', '새로운 게 궁금해요'],
  sky: ['抬头的天空', 'Above us', '見上げた空', '올려다본 하늘'],
  nature: ['草木之间', 'Growing things', '草木のあいだ', '풀과 나무 사이'],
  music: ['耳边的声音', 'Little sounds', '耳に届いた音', '귓가의 소리'],
  city: ['街角偶遇', 'Street corners', '街角で', '길모퉁이에서'],
  handmade: ['亲手做的', 'Handmade', '手づくり', '직접 만든 것'],
  unexpected: ['意料之外', 'Unexpected', '思いがけず', '뜻밖의 순간'],
  books: ['书页里捡到的', 'Between pages', '本のページで', '책장 사이'],
  seasons: ['季节来信', 'A new season', '季節の便り', '계절의 소식'],
  light: [
    '光落下的地方',
    'Where light falls',
    '光のある場所',
    '빛이 머무는 곳',
  ],
  everyday: ['普通日子', 'Ordinary days', 'いつもの日々', '평범한 하루'],
  newstart: [
    '刚刚重新出发的人',
    'Starting again',
    '新しく始める人',
    '다시 시작하는 사람',
  ],
  missing: [
    '正在想念谁的人',
    'Missing someone',
    '誰かを想う人',
    '누군가 그리운 사람',
  ],
  farewell: [
    '刚刚告别的人',
    'Saying goodbye',
    '別れのあとに',
    '이별을 한 사람',
  ],
  waiting: ['还在等待的人', 'Still waiting', '待っている人', '기다리는 사람'],
  brave: [
    '鼓起勇气的人',
    'Finding courage',
    '勇気を出した人',
    '용기를 낸 사람',
  ],
  weekend: ['周末的自己', 'A quiet weekend', '週末のひととき', '주말의 나'],
  winter: ['寒冷日子里的人', 'On a cold day', '寒い日の人', '추운 날의 누군가'],
  graduation: [
    '即将毕业的人',
    'About to graduate',
    '卒業を迎える人',
    '졸업을 앞둔 사람',
  ],
  ordinary: [
    '度过普通一天的人',
    'An ordinary day',
    '普通の一日を過ごす人',
    '평범한 하루를 보낸 사람',
  ],
};
export function choiceLabel(
  scope: ChoiceScope,
  value: string,
  locale: Locale,
): string {
  const tag = sharedTags?.find(
    (tag) => tag.scope === scope && tag.value === value,
  );
  if (tag) return tag.translations[locale] ?? tag.label;
  if (value.startsWith('custom:')) return value.slice(7);
  const t = copy[locale] as unknown as Record<string, string>;
  return (
    t[`${scope}_${value}`] ??
    labels[value]?.[(['zh', 'en', 'ja', 'ko'] as const).indexOf(locale)] ??
    value
  );
}
export const choiceOptions = (scope: ChoiceScope, locale: Locale) =>
  (sharedTags
    ? sharedTags.filter((tag) => tag.scope === scope).map((tag) => tag.value)
    : presets[scope]
  ).map((value) => ({
    value,
    label: choiceLabel(scope, value, locale),
  }));
