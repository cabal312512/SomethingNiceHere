import type { Locale } from '@snh/contracts';
import type { CompanionKind } from '@snh/contracts/companions';
import type { CoreScene } from './scenes';

export type WorldLine = Record<Locale, string>;
const text = (zh: string, en: string, ja: string, ko: string): WorldLine => ({
  zh,
  en,
  ja,
  ko,
});
export type DialogueCondition =
  'mug-away' | 'castle-roof' | 'shell-roof' | 'castle' | 'bucket';
export type IdleDialogue = {
  actor: CompanionKind;
  line: WorldLine;
  needs?: DialogueCondition;
  reply?: { actor: CompanionKind; line: WorldLine };
};
export const sceneIdleDialogue: Record<CoreScene, IdleDialogue[]> = {
  raft: [],
  'cloud-room': [],
  pond: [],
  sky: [],
  burrow: [
    {
      actor: 'lantern',
      line: text(
        '还有一箱。',
        'There’s another box.',
        'もう一箱あるよ。',
        '한 상자 더 있어.',
      ),
    },
    {
      actor: 'moss',
      line: text(
        '我先坐这儿。',
        'I’ll sit here.',
        'ここに座ってる。',
        '난 여기 앉을래.',
      ),
    },
    {
      actor: 'sprout',
      line: text(
        '灯晃起来了。',
        'The light is swaying.',
        'ランプが揺れてる。',
        '등이 흔들리네.',
      ),
    },
  ],
  meadow: [
    {
      actor: 'ember',
      line: text('还吃吗？', 'Still eating?', 'まだ食べる？', '더 먹을래?'),
      reply: { actor: 'plum', line: text('吃。', 'Yes.', 'うん。', '응.') },
    },
    {
      actor: 'plum',
      needs: 'mug-away',
      line: text(
        '杯子先放那儿吧。',
        'Leave the cup there for now.',
        'コップはそこに置いとこう。',
        '컵은 일단 거기 두자.',
      ),
    },
    {
      actor: 'sprout',
      line: text(
        '我下次慢点。',
        'Slower next time.',
        '次はゆっくりね。',
        '다음엔 천천히 할게.',
      ),
    },
    {
      actor: 'ember',
      line: text(
        '这儿风挺舒服。',
        'Nice breeze here.',
        '風が気持ちいい。',
        '바람 좋다.',
      ),
    },
    {
      actor: 'plum',
      line: text(
        '待会儿再收。',
        'We can tidy up later.',
        '片付けはあとで。',
        '정리는 좀 있다 하자.',
      ),
    },
  ],
  beach: [
    {
      actor: 'tide',
      needs: 'castle-roof',
      line: text(
        '上面看得远。',
        'I can see farther up here.',
        '上だと遠くまで見える。',
        '위에선 멀리 보인다.',
      ),
      reply: {
        actor: 'pebble',
        line: text(
          '别乱蹦。',
          'Easy on the hopping.',
          '跳ねすぎないでね。',
          '너무 뛰진 마.',
        ),
      },
    },
    {
      actor: 'sprout',
      needs: 'shell-roof',
      line: text(
        '贝壳就放这儿。',
        'The shell can stay here.',
        '貝殻はここにしよう。',
        '조개는 여기 두자.',
      ),
    },
    {
      actor: 'pebble',
      needs: 'castle',
      line: text(
        '还可以再堆高点。',
        'Could build it a bit higher.',
        'もう少し高くできそう。',
        '조금 더 높이 쌓아도 되겠다.',
      ),
    },
    {
      actor: 'tide',
      needs: 'castle-roof',
      line: text(
        '我再待会儿。',
        "I'll stay up here a bit.",
        'もう少しここにいる。',
        '난 좀 더 있을래.',
      ),
    },
    {
      actor: 'pebble',
      needs: 'bucket',
      line: text(
        '桶先留着。',
        "Let's keep the bucket handy.",
        'バケツはまだ置いといて。',
        '양동이는 일단 두자.',
      ),
    },
  ],
};
export const sceneInteractionDialogue = {
  mug: {
    actor: 'plum',
    line: text(
      '杯子给我。',
      'Pass me the cup.',
      'コップ、ちょうだい。',
      '컵 줘.',
    ),
  },
  sails: {
    actor: 'ember',
    line: text(
      '再转一圈？',
      'One more turn?',
      'もう一回まわす？',
      '한 바퀴 더?',
    ),
  },
  boat: {
    actor: 'pebble',
    line: text(
      '这船能下水吗？',
      'Will that boat float?',
      'その船、浮くかな？',
      '이 배 뜰까?',
    ),
  },
  castle: {
    actor: 'tide',
    needs: 'castle-roof',
    line: text(
      '我还在上面呢。',
      "I'm still up here.",
      'まだ上にいるよ。',
      '나 아직 위에 있어.',
    ),
  },
  shell: {
    actor: 'sprout',
    line: text(
      '这个留着。',
      "Let's keep that one.",
      'それ、とっとこう。',
      '그건 두자.',
    ),
  },
} satisfies Record<string, IdleDialogue>;
