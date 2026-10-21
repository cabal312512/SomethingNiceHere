import type { Locale } from '@snh/contracts';
import {
  bindSpeechBubble,
  paintSpeechBubble,
  type BubbleBinding,
} from '../dialogue-layout';
import type { PageActor } from './world';

const lines = {
  here: {
    zh: '我在这里！',
    en: "I'm here!",
    ja: 'ここにいるよ！',
    ko: '나 여기 있어!',
  },
  'catch-me': {
    zh: '来抓我',
    en: 'Catch me',
    ja: 'つかまえて',
    ko: '날 잡아 봐',
  },
  persistence: {
    zh: '你真有毅力。',
    en: 'You really are persistent.',
    ja: '根気強いね。',
    ko: '정말 끈기 있네.',
  },
} satisfies Record<string, Record<Locale, string>>;
export type PageSpeech = { line: keyof typeof lines; until: number };

/** The page layer uses the same bubble art and collision-aware placement as every physical scene. */
export class PageSpeechLayer {
  private nodes: HTMLElement[];
  private bindings = new Map<HTMLElement, BubbleBinding>();
  constructor(root: HTMLElement) {
    this.nodes = [
      ...root.querySelectorAll<HTMLElement>('.page-companion-chat'),
    ];
  }
  update(
    actors: readonly PageActor[],
    time: number,
    width: number,
    height: number,
  ) {
    const lang = document.documentElement.lang.slice(0, 2);
    const locale: Locale =
      lang === 'en' || lang === 'ja' || lang === 'ko' ? lang : 'zh';
    const box = (a: PageActor) => ({
      x: a.body.x,
      y: a.body.y,
      w: a.size,
      h: a.size,
      angle: a.body.angle,
    });
    for (const [i, node] of this.nodes.entries()) {
      const a = actors[i]!;
      if (!a.visible || !a.speech || time >= a.speech.until) {
        node.hidden = true;
        continue;
      }
      node.hidden = false;
      const text = lines[a.speech.line][locale];
      if (node.textContent !== text) {
        node.textContent = text;
        this.bindings.delete(node);
      }
      let binding = this.bindings.get(node);
      if (!binding) {
        binding = bindSpeechBubble(node, 1, width);
        this.bindings.set(node, binding);
      }
      paintSpeechBubble(
        binding,
        box(a),
        actors.filter((b) => b.visible).map(box),
        width,
        height,
        time,
      );
    }
  }
}
