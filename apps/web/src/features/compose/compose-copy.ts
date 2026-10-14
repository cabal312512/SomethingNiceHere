import type { Kind, Locale } from '@snh/contracts';

type ComposeCopy = {
  intro: Record<Kind, string>;
  title: Record<Kind, string>;
  body: Record<Kind, string>;
  action: Record<Kind, string>;
  details: string;
  minutes: string;
  moods: string;
  problem: string;
  category: string;
  to: string;
  timing: string;
  delay: [string, string, string, string];
};
export const composeCopy: Record<Locale, ComposeCopy> = {
  zh: {
    intro: {
      borrow: '留个小邀请，把几分钟借给别人。',
      found: '今天的小发现，也分给路过的人看看。',
      patch: '一个亲测有用的小办法，就很好。',
      letter: '不必知道是谁，也可以认真写一封信。',
    },
    title: {
      borrow: '这几分钟，可以做什么？',
      found: '给这一刻起个名字',
      patch: '这个小补丁叫什么？',
      letter: '写在信封上的一句话',
    },
    body: {
      borrow: '从哪一步开始？像告诉朋友一样，简单说说。',
      found: '在哪里、发生了什么，或者只是一个让你开心的细节……',
      patch: '你试了什么，后来有没有好一点？',
      letter: '想对刚好读到这封信的人说……',
    },
    action: {
      borrow: '留下这几分钟',
      found: '收进小展厅',
      patch: '留一枚补丁',
      letter: '把信寄向以后',
    },
    details: '添一点线索',
    minutes: '大约需要',
    moods: '送给这样的心情',
    problem: '先说说那个小困扰',
    category: '放在',
    to: '写给',
    timing: '让它被遇见',
    delay: ['审核后', '7 天后', '30 天后', '90 天后'],
  },
  en: {
    intro: {
      borrow: 'Leave a small invitation. Share a few minutes.',
      found: 'A little thing you noticed, for someone passing by.',
      patch: 'One small thing that helped you might help someone else.',
      letter: 'A letter can matter, even without a name on it.',
    },
    title: {
      borrow: 'What could someone do in these minutes?',
      found: 'Give this little moment a name',
      patch: 'A name for this little fix',
      letter: 'A few words for the envelope',
    },
    body: {
      borrow: 'Where should they start? Explain it as you would to a friend.',
      found:
        'What happened, where you were, or just the detail that made you smile…',
      patch: 'What did you try? Did it make things a little better?',
      letter: 'To whoever happens to read this…',
    },
    action: {
      borrow: 'Leave a few minutes',
      found: 'Add to the gallery',
      patch: 'Leave a little patch',
      letter: 'Send it onwards',
    },
    details: 'A few extra clues',
    minutes: 'About',
    moods: 'For someone feeling',
    problem: 'The little thing that was bothering you',
    category: 'Filed under',
    to: 'To',
    timing: 'Let it be found',
    delay: ['After review', 'In 7 days', 'In 30 days', 'In 90 days'],
  },
  ja: {
    intro: {
      borrow: '誰かに、ほんの数分のお誘いを。',
      found: '今日見つけた小さなことを、おすそわけ。',
      patch: '自分に少し効いた方法を、ひとつ。',
      letter: '名前を知らない誰かにも、手紙は書ける。',
    },
    title: {
      borrow: 'この数分で、何をしてみる？',
      found: 'このひとときに名前をつけるなら',
      patch: 'この小さなパッチの名前',
      letter: '封筒に添えるひとこと',
    },
    body: {
      borrow: 'まず何から？友だちに話すように、気軽にどうぞ。',
      found: 'どこで、何があった？うれしくなった小さなことだけでも。',
      patch: '何を試して、どう変わった？',
      letter: 'たまたまこの手紙を開いたあなたへ……',
    },
    action: {
      borrow: 'この数分を残す',
      found: '小さな展示室へ',
      patch: 'パッチをひとつ残す',
      letter: '未来へ手紙を送る',
    },
    details: '手がかりを少し',
    minutes: 'かかる時間',
    moods: 'こんな気分の人へ',
    problem: '小さな困りごと',
    category: '展示室',
    to: '宛先',
    timing: '出会える日',
    delay: ['審査のあと', '7 日後', '30 日後', '90 日後'],
  },
  ko: {
    intro: {
      borrow: '누군가에게 몇 분의 작은 초대를 남겨요.',
      found: '오늘 발견한 작은 일을 나눠 주세요.',
      patch: '내게 도움이 됐던 작은 방법 하나면 충분해요.',
      letter: '이름을 몰라도 진심을 담은 편지는 쓸 수 있어요.',
    },
    title: {
      borrow: '이 몇 분 동안 무엇을 해 볼까요?',
      found: '이 순간에 이름을 붙인다면',
      patch: '이 작은 처방의 이름',
      letter: '봉투에 적을 한마디',
    },
    body: {
      borrow: '무엇부터 시작할까요? 친구에게 말하듯 편하게 적어 주세요.',
      found: '어디서 무슨 일이 있었나요? 웃음이 났던 작은 장면도 좋아요.',
      patch: '무엇을 해 봤고, 조금 나아졌나요?',
      letter: '우연히 이 편지를 읽을 당신에게……',
    },
    action: {
      borrow: '몇 분을 남기기',
      found: '작은 전시실에 담기',
      patch: '작은 처방 남기기',
      letter: '미래로 편지 보내기',
    },
    details: '단서 조금 더',
    minutes: '걸리는 시간',
    moods: '이런 기분인 사람에게',
    problem: '먼저, 작은 고민 하나',
    category: '전시실',
    to: '받는 사람',
    timing: '발견될 날',
    delay: ['심사 후', '7 일 후', '30 일 후', '90 일 후'],
  },
};
