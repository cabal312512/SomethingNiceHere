import type { Locale } from '@snh/contracts';

export const homeTour = [
  {
    id: 'core',
    selector: '.plaza-core',
    lines: [
      '我们平常都待在这里',
      'We usually hang out here.',
      'いつもここで過ごしてるよ。',
      '우리는 보통 여기 있어.',
    ],
  },
  {
    id: 'journal',
    selector: '.plaza-journal',
    lines: [
      '这个是日记',
      'This is your diary.',
      'これは日記だよ。',
      '이건 일기야.',
    ],
  },
  {
    id: 'game',
    selector: '.plaza-game',
    lines: [
      '这里是个解压小游戏',
      'Here is a little stress-relief game.',
      'ここは気分転換のミニゲーム。',
      '여기는 스트레스를 푸는 미니게임이야.',
    ],
  },
  {
    id: 'relay',
    selector: '.plaza-relay',
    lines: [
      '这里可以和其他人续写故事',
      'Continue stories with other people here.',
      'ここではみんなと物語を続けられるよ。',
      '여기서는 다른 사람들과 이야기를 이어 써.',
    ],
  },
  {
    id: 'canvas',
    selector: '.plaza-canvas',
    lines: [
      '这个是全服共用的实时画布',
      'This live canvas is shared by everyone.',
      'これはみんなで共有するリアルタイムのキャンバス。',
      '이건 모두가 공유하는 실시간 캔버스야.',
    ],
  },
  {
    id: 'canvas',
    selector: '.plaza-canvas',
    lines: [
      '不要搞破坏哦',
      'Please don’t spoil others’ drawings.',
      'いたずらはしないでね。',
      '남의 그림을 망가뜨리면 안 돼.',
    ],
  },
  {
    id: 'small',
    selector: '.plaza-small',
    lines: [
      '这里藏着几个小功能。',
      'A few little tools live here.',
      '小さな道具が隠れてるよ。',
      '작은 기능들이 숨어 있어.',
    ],
  },
  {
    id: 'settings',
    selector: '.plaza-settings,.plaza-preferences',
    lines: [
      '这是设置',
      'These are the settings.',
      'これは設定。',
      '여기는 설정이야.',
    ],
  },
  {
    id: 'pocket',
    selector: '.pocket-button',
    lines: [
      '你的东西都收在小口袋。',
      'Your things stay in your pocket.',
      '自分のものはポケットの中。',
      '네 물건들은 작은 주머니에 있어.',
    ],
  },
] as const;
export type HomeTourTarget = (typeof homeTour)[number]['id'];
export const tourLine = (index: number, locale: Locale) =>
  homeTour[index]!.lines[['zh', 'en', 'ja', 'ko'].indexOf(locale)]!;

/** One cue lights the real homepage and its miniature in the same animation frame. */
export class HomeTourHighlight {
  private nodes: Element[] = [];
  private current = -1;
  set(index: number) {
    if (this.current === index) return;
    this.clear();
    this.current = index;
    const cue = homeTour[index];
    if (!cue) return;
    this.nodes = [
      ...(document.querySelectorAll?.(
        `${cue.selector},[data-home-tour="${cue.id}"]`,
      ) ?? []),
    ];
    for (const node of this.nodes) node.setAttribute('data-tour-lit', 'true');
  }
  clear() {
    for (const node of this.nodes) node.removeAttribute('data-tour-lit');
    this.nodes = [];
    this.current = -1;
  }
}
