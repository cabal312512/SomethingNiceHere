import type { Locale } from '@snh/contracts';
import {
  companionCanSpeak,
  type CompanionKind,
} from '@snh/contracts/companions';
export { companionCanSpeak };
export type CompanionTrigger = 'grab' | 'hurt';
type Line = Record<Locale, string>;
const text = (zh: string, en: string, ja: string, ko: string): Line => ({
  zh,
  en,
  ja,
  ko,
});
const lines: Record<CompanionTrigger, Line[]> = {
  grab: [
    text('嗯？', 'Hm?', 'ん？', '응?'),
    text('去哪儿？', 'Where to?', 'どこ行くの？', '어디 가?'),
    text('慢点。', 'Easy.', 'ゆっくりね。', '천천히.'),
    text('我看看。', 'Let me see.', 'ちょっと見せて。', '나도 볼래.'),
    text(
      '先别扔。',
      "Don't throw me yet.",
      'まだ投げないで。',
      '아직 던지지 마.',
    ),
  ],
  hurt: [
    text('哎哟。', 'Ow.', 'いたっ。', '아야.'),
    text('疼。', 'That hurt.', '痛いよ。', '아파.'),
    text('轻点嘛。', 'A bit gentler.', 'もう少しそっと。', '살살 해.'),
    text('等等。', 'Wait.', '待って。', '잠깐.'),
    text('别砸啦。', 'No more smashing.', 'ぶつけないで。', '그만 부딪혀.'),
  ],
};
/** Shared probability, cooldown and short lines for every companion habitat. */
export class CompanionChatter {
  private next = 0;
  private previous = -1;
  private previousTrigger?: CompanionTrigger;
  choose(
    trigger: CompanionTrigger,
    time: number,
    random: () => number = Math.random,
    kind?: CompanionKind,
  ): Line | undefined {
    if (kind && !companionCanSpeak(kind)) return;
    if (
      (time < this.next &&
        !(trigger === 'hurt' && this.previousTrigger === 'grab')) ||
      random() > (trigger === 'hurt' ? 0.88 : 0.76)
    )
      return;
    const pool = lines[trigger],
      choices = pool
        .map((line, index) => ({ line, index }))
        .filter(({ index }) => index !== this.previous),
      choice = choices[Math.floor(random() * choices.length)]!;
    this.previous = choice.index;
    this.previousTrigger = trigger;
    this.next = time + 7000;
    return choice.line;
  }
}
