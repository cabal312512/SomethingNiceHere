import { describe, expect, it } from 'vitest';
import {
  detectContentLocale,
  resolveContentLocale,
} from '../../packages/domain/src/content-language';

describe('content language detection', () => {
  it.each([
    ['zh', '今天回家的时候，看见路边有一朵小花。'],
    ['zh', '今天打開 VSCode 寫 React，終於搞懂 useEffect 了。'],
    ['en', 'I found a tiny flower on my way home today.'],
    ['en', 'thank you'],
    ['ja', '今日は帰り道で小さな花を見つけました。'],
    ['ja', 'Netflixで映画を観た。楽しかった。'],
    ['ko', '오늘 집에 가는 길에 작은 꽃을 발견했어요.'],
    ['ko', 'Spotify에서 좋아하는 노래를 들었어요.'],
    ['other', 'Bonjour, une petite fleur a poussé sur mon balcon.'],
    ['other', 'Le chat dort sur mon bureau.'],
    ['other', 'Hoy encontré una flor en el camino a casa.'],
    ['other', 'Ich habe heute im Park eine kleine Blume gefunden.'],
    ['other', 'Сегодня я увидел маленький цветок по дороге домой.'],
    ['other', 'رأيت اليوم زهرة جميلة في الحديقة.'],
    ['other', 'วันนี้ฉันเห็นดอกไม้เล็กๆ ระหว่างทางกลับบ้าน'],
  ])('detects %s from authored text: %s', (locale, body) => {
    expect(detectContentLocale({ title: '', body })).toBe(locale);
  });

  it('prioritizes a clear body over the title and patch prompt', () => {
    expect(
      detectContentLocale({
        title: 'A very long English heading for a small reminder today',
        body: '今天在回家路上发现一只睡着的小猫。',
        bug: 'Everything feels a little difficult today.',
      }),
    ).toBe('zh');
    expect(
      detectContentLocale({
        title: '今天发生了一件值得记下来的小事情',
        body: 'My cat fell asleep on the keyboard again.',
      }),
    ).toBe('en');
  });

  it('ignores URLs, email addresses, numbers and emoji as language evidence', () => {
    expect(
      detectContentLocale({
        title: '✨ 2026',
        body: 'https://example.com/a-really-long-english-page hello@example.com 12345 🌱',
      }),
    ).toBe('other');
    expect(
      detectContentLocale({
        title: '',
        body: 'https://example.com/english-words/reading-here 今天的云好漂亮。',
      }),
    ).toBe('zh');
  });

  it('uses title or bug text when the body has insufficient information', () => {
    expect(
      detectContentLocale({
        title: 'The sky looked really pretty today.',
        body: '✨✨✨',
      }),
    ).toBe('en');
    expect(
      detectContentLocale({
        title: '',
        body: '12345',
        bug: '今日は少し疲れた。',
      }),
    ).toBe('ja');
    expect(detectContentLocale({ title: '✨', body: '12345' })).toBe('other');
  });

  it('allows deliberate admin corrections, including other, or automatic detection', () => {
    const fields = { title: '小发现', body: '今天在路边看到了一朵小花。' };
    expect(resolveContentLocale(fields)).toBe('zh');
    expect(resolveContentLocale(fields, 'auto')).toBe('zh');
    expect(resolveContentLocale(fields, 'en')).toBe('en');
    expect(resolveContentLocale(fields, 'other')).toBe('other');
  });
});
