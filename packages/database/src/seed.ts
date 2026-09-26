import type { ContentRecord, Contribution, Locale } from '@snh/contracts';
import { extraSeedContent, koreanOriginals } from './seed-extra';

type Translation = [string, string, string?];
type Seed = {
  kind: Contribution['kind'];
  text: Record<Exclude<Locale, 'ko'>, Translation>;
} & Partial<Contribution>;
const seeds: Seed[] = [
  {
    kind: 'borrow',
    minutes: 5,
    text: {
      zh: [
        '给一首老歌，完整的五分钟',
        '找一首很久没听的歌。把手机屏幕朝下，靠着窗，完整听完它。不需要顺便做任何事。',
      ],
      en: [
        'Give an old song five whole minutes',
        'Find a song you have not heard in a while. Turn your phone face down, settle by a window, and listen until the end. Nothing else needs doing.',
      ],
      ja: [
        '懐かしい一曲に、五分だけ',
        'しばらく聴いていない曲を選んで、スマホを伏せて窓辺へ。一曲まるごと聴いてみよう。他のことは、何もしなくて大丈夫。',
      ],
    },
  },
  {
    kind: 'borrow',
    minutes: 10,
    text: {
      zh: [
        '把窗边的一小块地方收拾出来',
        '只收拾手掌那么大的一块地方。放一杯水，或者一片捡来的叶子。然后坐下来，让眼睛去远处散一会儿步。',
      ],
      en: [
        'Make a little space by the window',
        'Clear a space no bigger than your hand. Put a glass of water or a fallen leaf there. Sit down and let your eyes wander into the distance.',
      ],
      ja: [
        '窓辺に、小さな余白を',
        '手のひらくらいの場所だけ片づけて、水の入ったコップや拾った葉っぱを置く。腰をおろして、目だけ遠くへ散歩に出そう。',
      ],
    },
  },
  {
    kind: 'borrow',
    minutes: 15,
    outdoors: true,
    cost: 10,
    energy: 'medium',
    text: {
      zh: [
        '走一条平时没走过的小路',
        '如果天气和路况合适，往熟悉方向的另一边走一小段。找一扇好看的窗，或一家没注意过的小店。想回去的时候就回去。',
      ],
      en: [
        'Take the other little road',
        'If the weather and route feel safe, walk a short way in a less familiar direction. Notice a window or a little shop. Turn back whenever you like.',
      ],
      ja: [
        'いつもと違う、小さな道へ',
        '天気と道の様子がよければ、いつもと反対の方向へ少しだけ。素敵な窓や小さなお店を見つけよう。帰りたくなったら、そこで折り返してね。',
      ],
    },
  },
  {
    kind: 'patch',
    minutes: 5,
    text: {
      zh: [
        '只做五分钟，也算开始',
        '拿一张纸，只写下眼前最小的一步。把它做五分钟。时间到了，可以真的停下来。',
        '事情堆在一起，迟迟没法开始。',
      ],
      en: [
        'Five minutes counts as a beginning',
        'Write down the smallest next step on a piece of paper. Give it five minutes. When the time is up, you really are allowed to stop.',
        'Everything has piled up, and starting feels hard.',
      ],
      ja: [
        '五分だけでも、はじまり',
        '紙に、いま出来る一番小さな一歩を書こう。五分だけやってみる。時間になったら、本当にやめていい。',
        'やることが重なって、なかなか始められない。',
      ],
    },
  },
  {
    kind: 'patch',
    minutes: 10,
    text: {
      zh: [
        '把今天调成低功耗模式',
        '倒一杯温度刚好的水，换一个舒服的坐姿。接下来十分钟，允许自己只做一件很小的事，或者什么都不做。',
        '明明没做多少事，还是有点累。',
      ],
      en: [
        'Let today run on low power',
        'Pour a glass of water at a temperature you like. Find a comfortable seat. For ten minutes, do one tiny thing, or nothing at all.',
        'You feel tired even though you have not done very much.',
      ],
      ja: [
        '今日は、省エネモードで',
        '好きな温度の水を一杯。楽な姿勢で座って、これから十分は小さなことをひとつだけ。何もしなくてもいい。',
        'そんなに何もしていないのに、なんだか疲れた。',
      ],
    },
  },
  ...(
    [
      [
        'pretty',
        [
          '风把袜子吹成了牵手的样子',
          '晾衣服时，两只袜子被风吹到一起。看起来，好像它们也有自己的好朋友。',
        ],
        [
          'The socks were holding hands',
          'Two socks on the washing line blew together in the wind. Apparently, they have a best friend too.',
        ],
        [
          '靴下が、手をつないでいた',
          '干していた二つの靴下が、風に吹かれてくっついた。靴下にも、仲のいい友だちがいるみたい。',
        ],
      ],
      [
        'funny',
        [
          '一张不太标准的笑脸',
          '咖啡杯上画了个歪歪扭扭的笑脸。它实在有点丑，所以我忍不住笑了。',
        ],
        [
          'An imperfect little smile',
          'Someone drew a wonderfully wonky smile on my coffee cup. It was so bad that I could not help smiling back.',
        ],
        [
          'ちょっとへんてこな笑顔',
          'コーヒーのカップに、曲がった笑顔が描いてあった。へんてこすぎて、つられて笑ってしまった。',
        ],
      ],
      [
        'animals',
        [
          '路过一只认真晒太阳的猫',
          '它把两只前爪摆得整整齐齐，眯着眼睛。那一刻觉得，晒太阳也是一件值得认真做的事。',
        ],
        [
          'A cat taking sunshine seriously',
          'Its front paws were perfectly lined up, its eyes half closed. For a moment, basking in the sun seemed like a very worthwhile occupation.',
        ],
        [
          'ひなたぼっこに真剣な猫',
          '前足をきちんとそろえて、目を細めていた。ひなたぼっこも、真剣にやる価値があるんだね。',
        ],
      ],
      [
        'food',
        [
          '苹果里藏了一个小小的心',
          '切开苹果，几颗籽刚好排成爱心。今天的水果，悄悄附赠了一点东西。',
        ],
        [
          'A little heart inside an apple',
          'The seeds in my apple happened to make a heart. Today, the fruit came with a tiny extra.',
        ],
        [
          'りんごの中に、小さなハート',
          'りんごを切ったら、種がハートの形に並んでいた。今日の果物には、小さなおまけがついていた。',
        ],
      ],
      [
        'kindness',
        [
          '车门多等了几秒',
          '公交车司机看见远处跑来的人，把车门多开了一会儿。那个赶车的人上来时，笑着说了好多声谢谢。',
        ],
        [
          'The door stayed open',
          'The bus driver spotted someone running in the distance and waited a little longer. The breathless passenger got on, smiling and saying thank you.',
        ],
        [
          'あと数秒、開いていたドア',
          '遠くから走ってくる人を見て、バスの運転手さんが少し待っていた。乗ってきた人は、笑顔で何度もお礼を言っていた。',
        ],
      ],
      [
        'little',
        [
          '今天刚好接住了一片叶子',
          '一片叶子慢慢落下来，我随手一伸，竟然接住了。没什么用，但还是开心了好一会儿。',
        ],
        [
          'I caught a falling leaf',
          'A leaf drifted down. I reached out without thinking and caught it. It was completely useless and made me happy for quite a while.',
        ],
        [
          '落ちてきた葉っぱをつかまえた',
          'ふわりと落ちてきた葉っぱ。なんとなく手を出したら、つかまえられた。役には立たないけれど、しばらくうれしかった。',
        ],
      ],
    ] as const
  ).map(([category, zh, en, ja]) => ({
    kind: 'found' as const,
    category,
    text: {
      zh: [...zh] as Translation,
      en: [...en] as Translation,
      ja: [...ja] as Translation,
    },
  })),
  {
    kind: 'letter',
    condition: 'any',
    text: {
      zh: [
        '这一刻，留给刚好路过的你',
        '今天回家的路上，风很舒服。我在路边多站了一分钟。想把这一分钟留在这里：你也可以慢一点，没有关系。',
      ],
      en: [
        'A moment for whoever passes by',
        'The breeze felt lovely on my way home today. I stood still for one extra minute. I am leaving that minute here for you. It is okay to take your time.',
      ],
      ja: [
        '通りかかったあなたへ',
        '帰り道の風が気持ちよくて、一分だけ立ち止まった。その一分を、ここに置いておきます。あなたも、ゆっくりで大丈夫。',
      ],
    },
  },
  {
    kind: 'letter',
    condition: 'rain',
    text: {
      zh: [
        '寄给一个下雨天',
        '有次下雨，我躲在屋檐下，发现雨滴会在水面上留下好多小圆圈。那天没有变得特别好，但那几分钟很安静。愿你也有一个可以停靠的屋檐。',
      ],
      en: [
        'For a rainy day',
        'Once I sheltered under an awning and watched raindrops make tiny circles in a puddle. It did not fix the whole day, but those minutes were quiet. I hope you find a little shelter too.',
      ],
      ja: [
        '雨の日に届きますように',
        '雨宿りをしていたら、水たまりに小さな輪がたくさん生まれていた。一日全部がよくなったわけじゃないけれど、その数分は静かだった。あなたにも、休める軒先がありますように。',
      ],
    },
  },
  {
    kind: 'letter',
    condition: 'exam',
    text: {
      zh: [
        '一天，不只有一个结果',
        '有次考试没考好，回去的路上却看到了很漂亮的晚霞。我还是难过，但也记住了那片天空。今天可以同时装下这两件事。',
      ],
      en: [
        'A day has room for more than one thing',
        'After an exam went badly, I saw a beautiful evening sky on my way home. I was still sad, but I remembered that sky too. A day can hold both things.',
      ],
      ja: [
        '一日は、ひとつの結果だけじゃない',
        '試験がうまくいかなかった帰り道、とてもきれいな夕空を見た。悲しかったけれど、あの空も覚えている。一日には、どちらもあっていいんだね。',
      ],
    },
  },
  // Append new entries so the identifiers of existing editorial content remain stable.
  {
    kind: 'letter',
    condition: 'any',
    text: {
      zh: [
        '有些好事，不需要很大声',
        '今天有人替我扶住了快关上的门。没有说太多话，我们互相笑了笑。想把这份很小的善意，再往前递一小步。',
      ],
      en: [
        'Good things can be quiet',
        'Someone held a closing door for me today. We did not say much, just smiled at each other. I wanted to pass that little kindness one step further.',
      ],
      ja: [
        'いいことは、静かでもいい',
        '今日、閉まりそうなドアを誰かが押さえてくれた。言葉は少なかったけれど、お互いに笑った。その小さなやさしさを、もう一歩先へ渡したくて。',
      ],
    },
  },
];
const originals: ContentRecord[] = seeds.flatMap((item, i) =>
  (['zh', 'en', 'ja'] as const).map((locale, j) => ({
    id: `10000000-0000-4000-8000-${String(i * 3 + j + 1).padStart(12, '0')}`,
    ownerId: null,
    status: 'published',
    seed: true,
    createdAt: Date.parse('2026-09-26T00:00:00Z'),
    availableAt: 0,
    kind: item.kind,
    locale,
    title: item.text[locale][0],
    body: item.text[locale][1],
    bug: item.text[locale][2] ?? '',
    moods: item.moods ?? [
      'tired',
      'bored',
      'lonely',
      'stuck',
      'rain',
      'unlucky',
    ],
    category: item.category ?? 'little',
    minutes: item.minutes ?? 10,
    cost: item.cost ?? 0,
    outdoors: item.outdoors ?? false,
    energy: item.energy ?? 'low',
    condition: item.condition ?? 'any',
  })),
);
export const seedContent: ContentRecord[] = [
  ...originals,
  ...seeds.map((_, i): ContentRecord => ({
    ...originals[i * 3]!,
    id: `30000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
    locale: 'ko',
    title: koreanOriginals[i]![0],
    body: koreanOriginals[i]![1],
    bug: koreanOriginals[i]![2] ?? '',
  })),
  ...extraSeedContent,
];
