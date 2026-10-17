import type { Locale } from '@snh/contracts';
import type { CompanionKind } from '@snh/contracts/companions';
type Line = Record<Locale, string>;
const line = (zh: string, en: string, ja: string, ko: string): Line => ({
  zh,
  en,
  ja,
  ko,
});
export const workshopCast: Record<string, CompanionKind[]> = {
  entry: ['moss'],
  welcome: ['sprout', 'pudding', 'pebble', 'plum', 'moss', 'tide', 'ember'],
  glass: ['tide', 'comet'],
  jelly: ['pudding', 'plum'],
  balls: ['pebble', 'tide'],
  castle: ['lantern', 'ember'],
  space: ['cloud', 'comet'],
  clay: ['moss', 'pudding'],
  orbit: ['comet', 'lantern'],
  carnival: ['plum', 'ember'],
};
export const workshopLines: Record<string, Line[]> = {
  welcome: [
    line(
      '这里的东西都可以随意破坏哦。',
      'You can break anything here.',
      'ここにあるものは自由に壊していいよ。',
      '여기 있는 건 마음껏 부숴도 돼.',
    ),
  ],
  glass: [
    line(
      '这块透光。',
      'Light goes through this one.',
      'これ、光が通るね。',
      '이건 빛이 비쳐.',
    ),
    line(
      '从边上敲敲看。',
      'Try tapping an edge.',
      '端をたたいてみよう。',
      '가장자리를 두드려 봐.',
    ),
  ],
  jelly: [
    line('这个好大！', 'This is huge!', 'これ、大きい！', '이거 엄청 커!'),
  ],
  balls: [
    line(
      '改变重力方向会发生什么呢？',
      'What happens if we change the direction of gravity?',
      '重力の向きを変えたらどうなるかな？',
      '중력 방향을 바꾸면 어떻게 될까?',
    ),
  ],
  castle: [
    line(
      '这里很安全吧？',
      "It's safe here, right?",
      'ここは安全だよね？',
      '여기는 안전하겠지?',
    ),
  ],
  space: [
    line('我抓住这里', "I'll hold here.", 'ここをつかむね', '여기를 잡을게'),
    line('一起用力！', 'Pull together!', '一緒に引こう！', '같이 힘을 줘!'),
  ],
  clay: [],
  orbit: [
    line(
      '它有自己的引力。',
      'It has its own gravity.',
      '自分の引力があるんだ。',
      '자기 중력이 있네.',
    ),
    line(
      '小心那个飞碟。',
      'Watch the flying saucer.',
      'あの円盤に気をつけて。',
      '저 비행접시 조심해.',
    ),
  ],
  carnival: [
    line('它还在转。', "It's still turning.", 'まだ回ってる。', '아직 돌아가.'),
    line(
      '车厢可以拉下来吗？',
      'Can you pull a cabin down?',
      'ゴンドラ、引っぱれるかな？',
      '칸을 아래로 당길 수 있을까?',
    ),
  ],
};
