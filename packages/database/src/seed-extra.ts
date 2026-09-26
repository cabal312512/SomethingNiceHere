import {
  moodPresets,
  type ContentRecord,
  type Kind,
  type Locale,
} from '@snh/contracts';
type Text = [string, string, string?];
type Entry = {
  kind: Kind;
  tag?: string;
  minutes?: number;
  text: [Text, Text, Text, Text];
};
// Fictional launch content. Stable IDs and seed=true keep it replaceable, without fabricated activity counts.
const entries: Entry[] = [
  {
    kind: 'borrow',
    minutes: 3,
    text: [
      [
        '把耳朵借给窗外',
        '打开一点窗，先不看手机。找三种不同的声音：远一点的，近一点的，还有一直没注意到的。',
      ],
      [
        'Listen through the window',
        'Open the window a little. Find three sounds: one far away, one nearby, and one you had not noticed.',
      ],
      [
        '窓の外に耳を貸す',
        '窓を少し開けて、遠い音、近い音、今まで気づかなかった音をひとつずつ探してみる。',
      ],
      [
        '창밖에 귀 기울이기',
        '창문을 조금 열고 먼 소리, 가까운 소리, 그동안 놓친 소리를 하나씩 찾아보세요.',
      ],
    ],
  },
  {
    kind: 'borrow',
    minutes: 5,
    text: [
      [
        '给杯子画个影子',
        '把杯子放在有光的桌上，拿废纸描下它的影子。过几分钟再描一次，看看太阳挪了多远。',
      ],
      [
        'Trace a cup of sunlight',
        'Put a cup on a sunlit table and trace its shadow on scrap paper. A few minutes later, trace it again and see how far the sun moved.',
      ],
      [
        'コップの影をなぞる',
        '光の当たる机にコップを置いて、裏紙に影をなぞる。数分たってからもう一度。太陽はどれくらい動いたかな。',
      ],
      [
        '컵의 그림자 그리기',
        '햇빛 드는 책상에 컵을 놓고 종이에 그림자를 따라 그려요. 잠시 뒤 다시 그리면 햇빛이 움직인 자리가 보여요.',
      ],
    ],
  },
  {
    kind: 'borrow',
    minutes: 10,
    text: [
      [
        '翻到相册很后面',
        '随便找一张以前拍的、已经忘了的照片。想一想那天回家吃了什么。不记得也没关系，可以给它起一个新名字。',
      ],
      [
        'Visit the back of your camera roll',
        'Find an old photo you had forgotten. Try to remember dinner that day. If you cannot, give the photo a new little title instead.',
      ],
      [
        '写真の奥のほうへ',
        '忘れていた昔の写真を一枚探そう。その日の夕飯を思い出せなければ、写真に新しい名前をつけてもいい。',
      ],
      [
        '오래된 사진 한 장',
        '잊고 있던 사진을 찾아 그날 저녁에 뭘 먹었는지 떠올려 봐요. 기억나지 않으면 사진에 새 이름을 붙여도 좋아요.',
      ],
    ],
  },
  {
    kind: 'borrow',
    minutes: 5,
    text: [
      [
        '做一张不用寄的明信片',
        '随手画今天窗外的一角，背面写一句话。可以放在书里，不需要收件人，也不用画得像。',
      ],
      [
        'A postcard you do not have to send',
        'Sketch one corner of the view outside and write a sentence on the back. Tuck it into a book. It needs neither an address nor a perfect drawing.',
      ],
      [
        '出さなくていい絵はがき',
        '窓の外の一角を描いて、裏に一文書く。本に挟んでおこう。宛先も、そっくりな絵もいらない。',
      ],
      [
        '보내지 않아도 되는 엽서',
        '창밖 한구석을 그리고 뒷면에 한 문장을 적어요. 받는 사람 없이 책에 끼워 둬도 괜찮아요.',
      ],
    ],
  },
  {
    kind: 'borrow',
    minutes: 10,
    text: [
      [
        '给今天收集五种蓝色',
        '在房间里找五种蓝色，深浅不同也算。杯子上的图案、书脊、天空都可以。找到以后给它们排个队。',
      ],
      [
        'Collect five kinds of blue',
        'Look for five shades of blue around you: a cup, a book spine, a bit of sky. Put them in an imaginary order from lightest to darkest.',
      ],
      [
        '青を五つ集める',
        '部屋で五種類の青を探す。コップの模様、本の背、空でもいい。薄い順に、頭の中で並べてみよう。',
      ],
      [
        '파란색 다섯 가지',
        '방 안에서 서로 다른 파란색을 다섯 개 찾아요. 컵 무늬나 책등, 하늘도 좋아요. 연한 색부터 마음속으로 줄 세워 봐요.',
      ],
    ],
  },
  {
    kind: 'borrow',
    minutes: 15,
    text: [
      [
        '把一小块桌面还给自己',
        '只整理手边这一块：杯子归杯子，纸张归纸张。留下一件你愿意看到的东西，剩下的明天再说。',
      ],
      [
        'Keep one clear corner',
        'Tidy just the patch of desk within reach. Put cups with cups and papers with papers. Leave one thing you like looking at. The rest can wait.',
      ],
      [
        '机に自分の場所をつくる',
        '手の届く範囲だけ片づける。カップはカップ、紙は紙へ。見ていたいものをひとつ残したら、今日はそこまで。',
      ],
      [
        '책상 한 모퉁이 되찾기',
        '손 닿는 곳만 정리해요. 컵은 컵끼리, 종이는 종이끼리. 보고 싶은 물건 하나를 남겨 두면 오늘은 충분해요.',
      ],
    ],
  },
  {
    kind: 'borrow',
    minutes: 5,
    text: [
      [
        '画一只不认识的动物',
        '随便画三个形状，再给它加上眼睛。它叫什么，喜欢吃什么，都由你决定。画歪的地方正好是它的特点。',
      ],
      [
        'Invent a small animal',
        'Draw three shapes and add eyes. Give the creature a name and a favorite food. The wobbly parts are simply its distinguishing features.',
      ],
      [
        '知らない動物を描く',
        '適当に形を三つ描いて、目をつける。名前も好きな食べ物も自由。曲がったところは、その子の特徴にしよう。',
      ],
      [
        '처음 보는 동물 그리기',
        '아무 모양 세 개에 눈을 붙여요. 이름과 좋아하는 음식도 정해 주세요. 삐뚤어진 부분은 그 동물만의 특징이에요.',
      ],
    ],
  },
  {
    kind: 'borrow',
    minutes: 3,
    text: [
      [
        '认真喝完这半杯水',
        '把正在看的东西放下，换个舒服的姿势，喝一点水。看看杯壁留下的水珠，不需要把这几分钟变得有用。',
      ],
      [
        'Finish half a glass of water',
        'Set down what you are looking at, settle comfortably, and drink some water. Notice the droplets on the glass. These minutes do not need a purpose.',
      ],
      [
        '半分の水をゆっくり飲む',
        '見ているものを置いて、楽な姿勢で水を飲む。コップに残る水滴を眺めよう。役に立つ時間にしなくていい。',
      ],
      [
        '물 반 잔 천천히 마시기',
        '보고 있던 것을 내려놓고 편하게 앉아 물을 마셔요. 컵에 남은 물방울을 봐요. 꼭 쓸모 있는 시간일 필요는 없어요.',
      ],
    ],
  },
  {
    kind: 'patch',
    tag: 'stuck',
    text: [
      [
        '先把文件改个名字',
        '我把“最终方案”改成了“先乱写一下”。突然就敢写第一句了。后来再慢慢改回来。',
        '总觉得第一稿就得像样。',
      ],
      [
        'Rename the blank document',
        'I changed “Final proposal” to “Messy first attempt.” Somehow the first sentence became easier. The proper title could wait.',
        'The first draft feels like it must be perfect.',
      ],
      [
        '白紙の名前を変える',
        '「最終案」を「とりあえず書く」に変えたら、一文目が書けた。ちゃんとした名前は、あとで戻せばいい。',
        '最初からきれいに書こうとしてしまう。',
      ],
      [
        '빈 문서 이름 바꾸기',
        '“최종안”을 “일단 아무렇게나”로 바꾸니 첫 문장을 쓸 수 있었어요. 이름은 나중에 돌려놓으면 돼요.',
        '첫 초안부터 완벽해야 할 것 같아요.',
      ],
    ],
  },
  {
    kind: 'patch',
    tag: 'anxious',
    text: [
      [
        '把猜测和事实分两栏',
        '纸上左边写已经发生的事，右边写我在担心的事。分开以后才发现，好几件还只是我的猜测。',
        '脑子里一直在预演坏结果。',
      ],
      [
        'Separate facts from guesses',
        'I made two columns: what happened, and what I was imagining. Several frightening things were still only guesses.',
        'My mind keeps rehearsing bad outcomes.',
      ],
      [
        '事実と予想を分ける',
        '紙の左に起きたこと、右に心配していることを書く。怖かったことのいくつかは、まだ予想だった。',
        '悪い結果ばかり想像してしまう。',
      ],
      [
        '사실과 추측을 나누기',
        '왼쪽에는 일어난 일, 오른쪽에는 걱정하는 일을 적었어요. 무서운 일 중 몇 가지는 아직 추측일 뿐이었어요.',
        '나쁜 결과만 계속 상상해요.',
      ],
    ],
  },
  {
    kind: 'patch',
    tag: 'overwhelmed',
    text: [
      [
        '今天只留三个格子',
        '清单分成“必须”“能等”“不是我的”。我先把第三栏划掉，第一栏只留三件。剩下的另找时间安排。',
        '待办清单像没有底。',
      ],
      [
        'Give today three spaces',
        'I sorted my list into “must,” “can wait,” and “not mine.” Removing the last column helped. I kept just three priorities for today.',
        'The to-do list seems bottomless.',
      ],
      [
        '今日の枠を三つにする',
        '「必要」「待てる」「自分の担当ではない」に分けて、最後の欄を外した。今日の優先は三つだけにした。',
        'やることリストが終わらない。',
      ],
      [
        '오늘은 칸 세 개만',
        '“꼭 해야 함”, “기다려도 됨”, “내 일이 아님”으로 나눴어요. 마지막 칸을 빼고 오늘의 우선순위를 세 개만 남겼어요.',
        '할 일 목록에 끝이 없어요.',
      ],
    ],
  },
  {
    kind: 'patch',
    tag: 'lonely',
    text: [
      [
        '不用等有大事才联系',
        '给一个熟悉的人发了张路边小猫的照片，只写“今天遇到这个”。原来聊天不一定需要一个正式的开头。',
        '想找人说话，又不知道说什么。',
      ],
      [
        'A conversation can start small',
        'I sent a familiar person a photo of a street cat with “Saw this today.” A conversation did not need a grand opening after all.',
        'I want to talk but cannot think of a reason.',
      ],
      [
        '用事がなくても連絡する',
        '知っている人に道端の猫の写真を送って、「今日いたよ」とだけ書いた。会話に立派な理由はいらなかった。',
        '話したいけれど、話題が思いつかない。',
      ],
      [
        '큰일이 없어도 연락하기',
        '아는 사람에게 길고양이 사진과 “오늘 만났어”라는 말을 보냈어요. 대화에 거창한 시작은 필요 없더라고요.',
        '이야기하고 싶은데 할 말이 떠오르지 않아요.',
      ],
    ],
  },
  {
    kind: 'patch',
    tag: 'scattered',
    text: [
      [
        '给分心的念头留张纸',
        '手边放一张“等会儿再看”的纸。突然想查的东西先写上去，不马上开新网页。做完手里的事再挑着看。',
        '总是从一个网页跳到另一个。',
      ],
      [
        'Leave distractions a parking note',
        'I keep a “later” paper beside me. When I want to look something up, I jot it down instead of opening a tab. I choose what still matters afterward.',
        'One browser tab keeps turning into ten.',
      ],
      [
        '気になることの置き場所',
        '「あとで見る」と書いた紙を置く。調べたくなったことは、新しいタブを開く前にメモ。あとで必要なものだけ選ぶ。',
        '次々と別のページを開いてしまう。',
      ],
      [
        '딴생각 메모장',
        '“나중에 보기” 종이에 찾아보고 싶은 걸 적어요. 바로 새 탭을 열지 않고, 하던 일이 끝나면 필요한 것만 골라 봐요.',
        '탭 하나가 자꾸 열 개가 돼요.',
      ],
    ],
  },
  {
    kind: 'patch',
    tag: 'uncertain',
    text: [
      [
        '把决定缩小一号',
        '不问“以后都要怎样”，先问“这周试哪个”。能撤回的小决定，试一下比想很久更容易有答案。',
        '在两个选择之间来回想。',
      ],
      [
        'Make the decision smaller',
        'Instead of deciding forever, I ask what to try this week. With something reversible, one small trial gives me more to work with.',
        'I keep going back and forth between two choices.',
      ],
      [
        '決める範囲を小さく',
        'ずっと先のことではなく、「今週はどちらを試す？」に変えた。戻せる選択なら、一度試すと材料が増える。',
        '二つの選択肢を行ったり来たりする。',
      ],
      [
        '결정의 크기 줄이기',
        '평생 어떻게 할지 대신 이번 주에 무엇을 해 볼지 물어요. 되돌릴 수 있는 일은 작은 시도가 판단할 재료를 줘요.',
        '두 선택 사이에서 계속 고민해요.',
      ],
    ],
  },
  {
    kind: 'patch',
    tag: 'tired',
    text: [
      [
        '给回复加一个缓冲句',
        '忙不过来时，我先说“看到了，我晚一点认真回你”。不用一边累着一边勉强组织一大段话。',
        '没力气回消息，又怕别人误会。',
      ],
      [
        'A little buffer for replies',
        'When I cannot reply properly, I say, “I saw this; I will give it some thought and reply later.” I do not have to compose a whole paragraph while exhausted.',
        'I am too tired to reply and worry it looks unkind.',
      ],
      [
        '返事にひと呼吸おく',
        '「読んだよ。あとでちゃんと返すね」と先に送る。疲れたまま長い文章を考えなくてもよくなった。',
        '返信する元気がないけれど、誤解されたくない。',
      ],
      [
        '답장에 여유 한 줄',
        '“읽었어. 조금 뒤에 제대로 답할게”라고 먼저 보내요. 지친 상태에서 긴 문장을 억지로 만들지 않아도 돼요.',
        '답할 힘은 없고 오해받기는 싫어요.',
      ],
    ],
  },
  {
    kind: 'patch',
    tag: 'homesick',
    text: [
      [
        '煮一点熟悉的味道',
        '找一个家里常用的小调味，给普通的一餐加进去。不必完整复制谁的拿手菜，有一点熟悉就够了。',
        '一个人在外面，忽然想家。',
      ],
      [
        'Cook one familiar flavor',
        'I add one seasoning from home to an ordinary meal. I do not need to recreate anyone’s signature dish; a small familiar taste is enough.',
        'Being away from home suddenly feels difficult.',
      ],
      [
        'なじみの味をひとつ',
        '家でよく使う調味料を、いつものごはんに少し加える。得意料理を再現しなくても、少し懐かしければいい。',
        '外でひとり、急に家が恋しくなった。',
      ],
      [
        '익숙한 맛 한 가지',
        '집에서 쓰던 양념을 평범한 밥에 조금 넣어요. 누군가의 요리를 완벽하게 따라 하지 않아도 익숙한 맛이면 충분해요.',
        '타지에서 갑자기 집이 그리워요.',
      ],
    ],
  },
  {
    kind: 'patch',
    tag: 'blue',
    text: [
      [
        '给今天写个事实标题',
        '不写“糟糕的一天”，改成“赶上了三场雨，还吃了热面”。心情没有立刻变好，但今天也不只剩一个评价了。',
        '总想给整天打一个差评。',
      ],
      [
        'Give the day a factual title',
        'Instead of “Terrible day,” I wrote “Three rain showers and a hot bowl of noodles.” My mood did not instantly change, but the day was more than a verdict.',
        'I keep reducing the whole day to one bad rating.',
      ],
      [
        '一日に事実の見出しを',
        '「最悪の日」を「三回雨に降られて、温かい麺を食べた」に変えた。気分はすぐ変わらなくても、評価ひとつの一日ではなくなった。',
        '一日全部を悪かったことにしてしまう。',
      ],
      [
        '하루에 사실 제목 붙이기',
        '“최악의 날” 대신 “비 세 번과 따뜻한 국수 한 그릇”이라고 썼어요. 기분이 바로 바뀌진 않아도 하루가 평가 하나로 끝나진 않았어요.',
        '하루 전체에 나쁜 점수를 주게 돼요.',
      ],
    ],
  },
  {
    kind: 'patch',
    tag: 'restless',
    text: [
      [
        '让手机有个下班的位置',
        '我把充电线移到了够不着的架子上，睡前把手机放回那里。不是靠一直忍住，只是少一点顺手拿起来的机会。',
        '本来只想看一眼，又刷了很久。',
      ],
      [
        'Give the phone an off-duty spot',
        'I moved the charging cable to a shelf beyond arm’s reach and put my phone there at bedtime. Fewer chances to pick it up worked better than constant willpower.',
        'One quick look keeps becoming a long scroll.',
      ],
      [
        'スマホの帰る場所',
        '充電器を手の届かない棚へ移して、寝る前はそこに置く。我慢し続けるより、つい手に取る機会を減らしてみた。',
        'ちょっと見るつもりが長くなる。',
      ],
      [
        '휴대폰의 퇴근 자리',
        '충전선을 손이 닿지 않는 선반으로 옮겼어요. 계속 참기보다 무심코 집어 들 기회를 줄이니 조금 편해졌어요.',
        '잠깐만 보려다 계속 보게 돼요.',
      ],
    ],
  },
  {
    kind: 'found',
    tag: 'sky',
    text: [
      [
        '下班时云还没散',
        '忙了一下午，走到楼下才发现云像一座雪山。公交车来了两辆，我又站了一小会儿。',
      ],
      [
        'The cloud waited for me',
        'After a busy afternoon, I stepped outside to a cloud shaped like a snowy mountain. Two buses passed while I stayed to look.',
      ],
      [
        '雲はまだそこにいた',
        '忙しい午後のあと、外に出たら雪山みたいな雲。バスを二台見送って、もう少し眺めた。',
      ],
      [
        '구름이 기다리고 있었어요',
        '바쁜 오후가 끝나고 나오니 눈산 같은 구름이 있었어요. 버스 두 대가 지나는 동안 조금 더 보고 있었어요.',
      ],
    ],
  },
  {
    kind: 'found',
    tag: 'sky',
    text: [
      [
        '月亮跟着电线走',
        '晚上散步，月亮刚好挂在两根电线之间。往前走了几步，又像在电线上滑过去。',
      ],
      [
        'The moon on a wire',
        'On my evening walk, the moon sat between two power lines. A few steps farther and it seemed to slide along the wire.',
      ],
      [
        '電線を渡る月',
        '夜の散歩で、月が二本の電線のあいだにいた。歩くと、線の上を滑っていくようだった。',
      ],
      [
        '전선 위를 걷는 달',
        '저녁 산책 중 달이 전선 두 줄 사이에 걸렸어요. 몇 걸음 가니 전선을 따라 미끄러지는 것 같았어요.',
      ],
    ],
  },
  {
    kind: 'found',
    tag: 'nature',
    text: [
      [
        '裂缝里的新叶子',
        '楼下台阶缝里冒出两片小叶子。昨天路过还没有注意，今天特意绕开它们走。',
      ],
      [
        'Two leaves in a crack',
        'Two tiny leaves appeared between the steps downstairs. I had missed them yesterday. Today I walked around them.',
      ],
      [
        'すきまの二枚の葉',
        '階段のすきまに小さな葉が二枚。昨日は気づかなかった。今日はそこをよけて歩いた。',
      ],
      [
        '틈 사이의 새 잎',
        '계단 틈에 작은 잎 두 장이 나왔어요. 어제는 못 봤는데 오늘은 살짝 피해 걸었어요.',
      ],
    ],
  },
  {
    kind: 'found',
    tag: 'nature',
    text: [
      [
        '桂花比日历准',
        '窗外没什么变化，但今早一打开窗就闻到了桂花。还没查日期，先知道秋天到了。',
      ],
      [
        'The tree beat the calendar',
        'The view looked the same, but the open window smelled of osmanthus this morning. Autumn arrived before I checked the date.',
      ],
      [
        'カレンダーより先に',
        '景色は同じなのに、朝の窓からキンモクセイの香り。日付を見る前に、秋だとわかった。',
      ],
      [
        '달력보다 빠른 나무',
        '풍경은 그대로인데 아침 창문에서 금목서 향이 났어요. 날짜를 보기 전에 가을이 온 걸 알았어요.',
      ],
    ],
  },
  {
    kind: 'found',
    tag: 'music',
    text: [
      [
        '隔壁弹对了那一段',
        '隔壁练琴总卡在同一个地方。今天洗碗时突然听见一整段顺顺地过去了，我对着水槽偷偷鼓了掌。',
      ],
      [
        'They got past that bar',
        'The piano next door always stopped at the same place. While washing up, I heard the whole passage flow through. I applauded quietly over the sink.',
      ],
      [
        'あの小節を越えた',
        '隣のピアノはいつも同じところで止まっていた。洗い物中に一段すっと弾けたのが聞こえて、流しの前で小さく拍手した。',
      ],
      [
        '그 마디를 넘었어요',
        '옆집 피아노가 늘 같은 곳에서 멈췄는데 오늘은 끝까지 이어졌어요. 설거지하다 싱크대 앞에서 조용히 박수를 쳤어요.',
      ],
    ],
  },
  {
    kind: 'found',
    tag: 'music',
    text: [
      [
        '楼道里有人哼歌',
        '搬着一大袋东西上楼，听见楼上传来很轻的哼歌。歌名不知道，跟着它的节奏爬完了最后一层。',
      ],
      [
        'A tune in the stairwell',
        'Carrying a heavy bag upstairs, I heard someone humming. I did not know the tune, but its rhythm got me up the last flight.',
      ],
      [
        '階段の鼻歌',
        '重い荷物を持って上ると、上から小さな鼻歌。曲名は知らないけれど、そのリズムで最後の一階を上った。',
      ],
      [
        '계단의 콧노래',
        '무거운 짐을 들고 올라가는데 위층에서 콧노래가 들렸어요. 모르는 노래의 박자에 맞춰 마지막 층을 올랐어요.',
      ],
    ],
  },
  {
    kind: 'found',
    tag: 'city',
    text: [
      [
        '公交车停得刚刚好',
        '司机看见远处有人小跑过来，等了两秒。那个人上车说了三次谢谢，车厢里好几个人都笑了。',
      ],
      [
        'Two extra seconds',
        'The bus driver saw someone running and waited two seconds. They said thank you three times on boarding. Several of us smiled.',
      ],
      [
        '二秒だけ待ったバス',
        '走ってくる人を見て、運転手さんが二秒待った。その人は三回ありがとうと言って、車内の何人かが笑った。',
      ],
      [
        '버스의 2초',
        '기사님이 달려오는 사람을 보고 2초 기다렸어요. 그분은 타면서 세 번 고맙다고 했고 몇 사람이 웃었어요.',
      ],
    ],
  },
  {
    kind: 'found',
    tag: 'city',
    text: [
      [
        '修鞋摊的小板凳',
        '等修鞋时老板递来一张小板凳，凳腿上绑着蓝色布条。坐下以后，街道突然换了一个高度。',
      ],
      [
        'A lower view of the street',
        'The shoe repairer lent me a tiny stool with blue cloth tied around one leg. Sitting there changed the whole height of the street.',
      ],
      [
        '靴修理の小さな椅子',
        '修理を待つあいだ、小さな椅子を借りた。脚に青い布が結んである。座ると、通りの高さが変わった。',
      ],
      [
        '구두 수선집의 작은 의자',
        '수선을 기다리며 파란 천이 묶인 작은 의자에 앉았어요. 거리가 갑자기 다른 높이로 보였어요.',
      ],
    ],
  },
  {
    kind: 'found',
    tag: 'handmade',
    text: [
      [
        '缝歪了也挺喜欢',
        '第一次给帆布袋补了个口袋，线歪得很明显。把钥匙放进去试了试，居然比想象中好用。',
      ],
      [
        'A crooked pocket that works',
        'I sewed a pocket onto a canvas bag for the first time. The seam is visibly crooked, but it holds my keys beautifully.',
      ],
      [
        '曲がったポケット',
        '初めて布バッグにポケットを縫った。縫い目はしっかり曲がっているけれど、鍵を入れると案外使いやすい。',
      ],
      [
        '삐뚤어도 좋은 주머니',
        '처음으로 천 가방에 주머니를 달았어요. 바느질은 삐뚤지만 열쇠를 넣으니 생각보다 편했어요.',
      ],
    ],
  },
  {
    kind: 'found',
    tag: 'handmade',
    text: [
      [
        '纸船居然没翻',
        '拿废纸折了只船，放进洗手池。水龙头只开一点点，它转了好几个圈，还是稳稳的。',
      ],
      [
        'The paper boat stayed upright',
        'I folded scrap paper into a boat and floated it in the sink. With the tap barely running, it made several steady little circles.',
      ],
      [
        '紙の船は倒れなかった',
        '裏紙で折った船を洗面台へ。蛇口を少し開けると、何周してもちゃんと浮かんでいた。',
      ],
      [
        '종이배가 안 뒤집혔어요',
        '이면지로 접은 배를 세면대에 띄웠어요. 물을 조금 틀자 몇 바퀴를 돌아도 잘 떠 있었어요.',
      ],
    ],
  },
  {
    kind: 'found',
    tag: 'unexpected',
    text: [
      [
        '口袋里有上次的糖',
        '拿出好久没穿的外套，摸到一颗没有拆封的糖。忘记是谁给的了，但那一下很像收到礼物。',
      ],
      [
        'A sweet from another season',
        'In a coat I had not worn for ages, I found a wrapped sweet. I forgot who gave it to me, but finding it felt like a present.',
      ],
      [
        '前の季節のあめ',
        '久しぶりの上着から、包まれたあめが一つ。誰にもらったか忘れたけれど、プレゼントみたいだった。',
      ],
      [
        '지난 계절의 사탕',
        '오랜만에 입은 외투에서 포장된 사탕을 찾았어요. 누가 줬는지는 잊었지만 선물 받은 기분이었어요.',
      ],
    ],
  },
  {
    kind: 'found',
    tag: 'unexpected',
    text: [
      [
        '电梯正好在这一层',
        '抱着快递走到电梯口，它就叮一声开了。里面没人，像是专程来接我的。',
      ],
      [
        'The lift arrived for me',
        'I reached the lift carrying parcels just as it opened. Nobody was inside. It felt like it had come especially for me.',
      ],
      [
        'ちょうど来たエレベーター',
        '荷物を抱えて着いたら、扉がちょうど開いた。誰も乗っていなくて、迎えに来たみたいだった。',
      ],
      [
        '딱 맞춰 온 엘리베이터',
        '택배를 안고 도착하자 문이 열렸어요. 안에 아무도 없어 마중 나온 것 같았어요.',
      ],
    ],
  },
  {
    kind: 'found',
    tag: 'books',
    text: [
      [
        '旧书里夹着银杏叶',
        '买来的旧书翻到一半，掉出一片压得很平的银杏叶。没有字，我又轻轻夹了回去。',
      ],
      [
        'A leaf between the pages',
        'Halfway through a secondhand book, a flat ginkgo leaf fell out. There was no note. I tucked it carefully back in.',
      ],
      [
        '古本のイチョウ',
        '古本の途中から、平らなイチョウの葉が落ちた。メモはなかったので、そっと元のページに戻した。',
      ],
      [
        '헌책 속 은행잎',
        '헌책을 읽다 납작한 은행잎이 떨어졌어요. 글은 없어서 조심히 다시 끼워 뒀어요.',
      ],
    ],
  },
  {
    kind: 'found',
    tag: 'books',
    text: [
      [
        '书签是张购物小票',
        '上次读到这里时买了牛奶和面包，小票还夹在书里。突然想起那天下午在窗边吃东西的样子。',
      ],
      [
        'The receipt bookmark',
        'My bookmark was a receipt for milk and bread. It brought back an afternoon snack by the window more clearly than a photograph.',
      ],
      [
        'レシートのしおり',
        'しおりは牛乳とパンのレシートだった。窓辺で食べたあの日の午後が、ふっと戻ってきた。',
      ],
      [
        '영수증 책갈피',
        '우유와 빵을 산 영수증이 책갈피였어요. 창가에서 간식을 먹던 그날 오후가 떠올랐어요.',
      ],
    ],
  },
  {
    kind: 'found',
    tag: 'seasons',
    text: [
      [
        '第一件晒热的外套',
        '收衣服时把外套抱在怀里，暖得像刚有人穿过。太阳好的日子，连拉链摸起来都是暖的。',
      ],
      [
        'A sun-warmed coat',
        'Taking in the washing, I hugged a coat warm as if someone had just worn it. Even the zip held a little sunshine.',
      ],
      [
        '日なたの上着',
        '取り込んだ上着を抱くと、誰かがさっきまで着ていたみたいに温かい。ファスナーまで日なたの温度だった。',
      ],
      [
        '햇볕에 데워진 외투',
        '빨래를 걷으며 외투를 안으니 방금 누가 입었던 것처럼 따뜻했어요. 지퍼에도 햇볕이 남아 있었어요.',
      ],
    ],
  },
  {
    kind: 'found',
    tag: 'seasons',
    text: [
      [
        '闻到烤红薯就知道了',
        '路口开始卖烤红薯了。我没买，等红灯的时候站在下风口，也分到一点暖烘烘的香味。',
      ],
      [
        'The sweet potato season',
        'The stall at the crossing sells baked sweet potatoes again. I did not buy one, but waiting downwind at the light gave me some of that warm smell.',
      ],
      [
        '焼き芋の季節',
        '交差点に焼き芋屋さんが戻ってきた。買わなかったけれど、信号待ちで風下に立つと温かい香りが届いた。',
      ],
      [
        '군고구마의 계절',
        '횡단보도에 군고구마 가게가 다시 생겼어요. 사지는 않았지만 신호를 기다리며 따뜻한 냄새를 나눠 받았어요.',
      ],
    ],
  },
  {
    kind: 'found',
    tag: 'light',
    text: [
      [
        '水杯给墙画了彩虹',
        '下午的光穿过水杯，在墙上留下很小的一道彩虹。我挪了挪杯子，它也跟着走。',
      ],
      [
        'A rainbow from my glass',
        'Afternoon light through a glass of water left a tiny rainbow on the wall. I moved the glass and the rainbow followed.',
      ],
      [
        'コップが描いた虹',
        '水の入ったコップを通った光が、壁に小さな虹をつくった。コップを動かすと、虹もついてきた。',
      ],
      [
        '물컵이 그린 무지개',
        '오후 햇빛이 물컵을 지나 벽에 작은 무지개를 만들었어요. 컵을 옮기니 무지개도 따라왔어요.',
      ],
    ],
  },
  {
    kind: 'found',
    tag: 'light',
    text: [
      [
        '树影在白墙上开会',
        '等人的时候盯着对面的白墙。风一吹，树影挤在一起又散开，好像在商量什么大事。',
      ],
      [
        'The shadows had a meeting',
        'While waiting for someone, I watched tree shadows on a white wall gather and separate in the breeze, apparently discussing something important.',
      ],
      [
        '白い壁の会議',
        '待ち合わせ中、白い壁の木陰を見ていた。風で集まっては離れて、何か大事な相談をしているようだった。',
      ],
      [
        '흰 벽의 그림자 회의',
        '사람을 기다리며 벽의 나무 그림자를 봤어요. 바람에 모였다 흩어지며 중요한 회의를 하는 것 같았어요.',
      ],
    ],
  },
  {
    kind: 'found',
    tag: 'everyday',
    text: [
      [
        '刚好把剩饭吃完了',
        '冰箱里剩一点米饭、一根胡萝卜和两个鸡蛋。炒在一起刚好一碗，不多不少，连洗碗都轻松了。',
      ],
      [
        'Exactly one bowl',
        'A little leftover rice, a carrot, and two eggs made exactly one bowl of fried rice. Not too much, not too little. Even washing up felt easy.',
      ],
      [
        'ぴったり一杯',
        '残りごはん、にんじん一本、卵二つで、炒飯がちょうど一杯。余らないし足りないこともなくて、洗い物まで気楽だった。',
      ],
      [
        '딱 한 그릇',
        '남은 밥, 당근 하나, 달걀 두 개로 볶음밥 한 그릇이 나왔어요. 남지도 모자라지도 않아 설거지까지 가벼웠어요.',
      ],
    ],
  },
  {
    kind: 'found',
    tag: 'everyday',
    text: [
      [
        '袜子终于配齐了',
        '那只消失了很久的袜子藏在被套角落。把它拿出来和另一只放在一起，有一种小小的破案感。',
      ],
      [
        'The missing sock case',
        'The long-lost sock was hiding in a corner of the duvet cover. Reuniting the pair felt like solving a very small mystery.',
      ],
      [
        '靴下事件、解決',
        'なくした靴下は布団カバーの隅にいた。もう片方と並べると、小さな事件を解決した気分になった。',
      ],
      [
        '양말 사건 해결',
        '오래 사라졌던 양말이 이불 커버 구석에 있었어요. 둘을 나란히 놓으니 작은 사건을 해결한 기분이었어요.',
      ],
    ],
  },
  {
    kind: 'letter',
    tag: 'newstart',
    text: [
      [
        '搬到新地方的第一晚',
        '如果你也刚刚重新开始，今晚可以先认领一盏灯、一个杯子。熟悉一个地方不用一次完成。我也是一点一点住进现在的生活的。',
      ],
      [
        'The first night somewhere new',
        'If you are starting again, make friends with one lamp and one cup tonight. A place does not have to feel familiar all at once. I settled into my life a little at a time too.',
      ],
      [
        '新しい場所の一晩目',
        '始めたばかりなら、今夜はランプひとつ、コップひとつと仲よくなろう。場所に慣れるのは一度にでなくていい。私も少しずつ今の暮らしに入ってきた。',
      ],
      [
        '새로운 곳의 첫날 밤',
        '다시 시작했다면 오늘은 등 하나, 컵 하나와 친해져 봐요. 한 번에 익숙해지지 않아도 돼요. 저도 지금의 생활에 조금씩 들어왔어요.',
      ],
    ],
  },
  {
    kind: 'letter',
    tag: 'missing',
    text: [
      [
        '今天也想起那个人了吗',
        '我路过一家面包店，买了以前总和朋友分着吃的那种面包。一个人吃完了，也没有那么孤单。愿你的想念里也藏着一些好吃的、好看的东西。',
      ],
      [
        'Did someone come to mind today?',
        'I bought the bread a friend and I used to share. I ate all of it myself and felt a little less alone. I hope your memories keep some lovely tastes and sights too.',
      ],
      [
        '今日も誰かを思い出した？',
        '友だちと分けていたパンを買って、ひとりで食べた。少しだけ寂しくなかった。あなたの思い出にも、おいしいものやきれいなものが残っていますように。',
      ],
      [
        '오늘도 그 사람이 떠올랐나요',
        '친구와 나눠 먹던 빵을 사서 혼자 다 먹었어요. 조금 덜 외로웠어요. 당신의 그리움에도 맛있고 예쁜 기억이 남아 있기를 바라요.',
      ],
    ],
  },
  {
    kind: 'letter',
    tag: 'farewell',
    text: [
      [
        '有些告别没有漂亮的话',
        '上次送朋友走，我只说了“到了告诉我”。后来想了很多更好的句子，不过那一句也是真的。说得笨一点，心意也不会少。',
      ],
      [
        'Goodbyes do not need perfect words',
        'When my friend left, all I said was “Let me know when you arrive.” I thought of better sentences later, but that one was true. Awkward words can hold plenty of care.',
      ],
      [
        '別れに上手な言葉がなくても',
        '友だちを見送ったとき、「着いたら教えてね」としか言えなかった。あとでいい言葉を思いついたけれど、あの一言も本当だった。不器用でも気持ちは減らない。',
      ],
      [
        '작별에 멋진 말이 없어도',
        '친구를 보내며 “도착하면 알려 줘”밖에 못 했어요. 나중에 좋은 문장들이 떠올랐지만 그 한마디도 진심이었어요. 서툰 말에도 마음은 담겨요.',
      ],
    ],
  },
  {
    kind: 'letter',
    tag: 'waiting',
    text: [
      [
        '等的时候也可以吃点东西',
        '有段时间我总在等一条消息，连饭都随便吃。后来认真给自己煮了碗面，消息还是没来，面却很好吃。把等待放在旁边一会儿，也可以。',
      ],
      [
        'You can eat while you wait',
        'I once waited so intently for a message that I barely bothered with meals. One day I made proper noodles. The message still had not arrived, but the noodles were good. Waiting can sit beside you for a while.',
      ],
      [
        '待ちながら、ごはんも',
        '連絡を待つあまり食事も適当だった時期がある。ある日ちゃんと麺をゆでた。返事はまだでも、麺はおいしかった。待つ気持ちを少し隣に置いてもいい。',
      ],
      [
        '기다리면서 밥도 먹어요',
        '연락을 기다리느라 끼니도 대충 먹던 때가 있어요. 어느 날 제대로 국수를 끓였어요. 연락은 안 왔지만 국수는 맛있었어요. 기다림을 잠깐 옆에 놓아도 돼요.',
      ],
    ],
  },
  {
    kind: 'letter',
    tag: 'brave',
    text: [
      [
        '那句话终于说出口了吧',
        '有次我排练很久，真正开口还是结巴了。但对方听懂了。想把这个小事实留给你：勇敢的时候，也可以声音很小、句子不完整。',
      ],
      [
        'Maybe you finally said it',
        'I rehearsed for ages and still stumbled over the words. The other person understood. A little fact for you: courage can have a quiet voice and unfinished sentences.',
      ],
      [
        'やっと言えたのかな',
        '何度も練習したのに、実際はつっかえた。それでも相手には伝わった。勇気の声は、小さくて、文が途中でもいい。',
      ],
      [
        '마침내 그 말을 했나요',
        '오래 연습해도 막상 말할 때 더듬었어요. 그래도 상대는 이해했어요. 용기 있는 목소리가 작고 문장이 덜 끝나도 괜찮아요.',
      ],
    ],
  },
  {
    kind: 'letter',
    tag: 'weekend',
    text: [
      [
        '这个周末没什么安排',
        '今天睡晚了一点，慢慢洗了杯子，又把窗台擦了一遍。没有值得发照片的行程，但现在坐在这里，觉得挺好。希望你的空白时间也能属于你。',
      ],
      [
        'Nothing planned this weekend',
        'I slept a little late, washed a cup slowly, and wiped the windowsill. No outings worth a photograph, but sitting here feels good. I hope your unplanned time belongs to you too.',
      ],
      [
        '予定のない週末',
        '少し遅く起きて、コップを洗って窓辺を拭いた。写真にする予定はなかったけれど、座っている今がいい。あなたの空白の時間も、あなたのものでありますように。',
      ],
      [
        '계획 없는 주말',
        '조금 늦게 일어나 컵을 씻고 창틀을 닦았어요. 사진으로 남길 일정은 없지만 지금이 좋아요. 빈 시간이 당신의 것이기를 바라요.',
      ],
    ],
  },
  {
    kind: 'letter',
    tag: 'winter',
    text: [
      [
        '口袋里留着一点暖',
        '冷天回家，我把手放进刚晒过的外套口袋，发现里面还有一点太阳的温度。把这点暖留在信里，等你路过。',
      ],
      [
        'A little warmth in a pocket',
        'Coming home on a cold day, I put my hands into a sun-dried coat. Its pockets still held a little warmth. I have left some of it in this letter for you.',
      ],
      [
        'ポケットに残った温度',
        '寒い帰り道、日なたに干した上着のポケットへ手を入れたら、まだ少し温かかった。その温度を手紙に残しておきます。',
      ],
      [
        '주머니에 남은 온기',
        '추운 날 햇볕에 말린 외투 주머니에 손을 넣으니 아직 따뜻했어요. 그 온기를 편지에 조금 남겨 둬요.',
      ],
    ],
  },
  {
    kind: 'letter',
    tag: 'graduation',
    text: [
      [
        '最后一次走那条路',
        '毕业前我特意多走了一遍去教室的路，连那块松动的地砖都踩了一下。后来真的很少回去，但记得的东西没有丢。慢慢告别吧。',
      ],
      [
        'One more walk along that path',
        'Before graduating, I walked to the classroom once more and stepped on the familiar loose tile. I rarely returned, but the things I remembered stayed with me. Take your time saying goodbye.',
      ],
      [
        'あの道をもう一度',
        '卒業前、教室への道をもう一度歩いて、ぐらつくタイルも踏んだ。その後あまり戻っていないけれど、覚えたことはなくならない。ゆっくり別れていい。',
      ],
      [
        '그 길을 한 번 더',
        '졸업 전에 교실로 가는 길을 다시 걸으며 흔들리는 타일도 밟았어요. 자주 돌아가진 못했지만 기억은 남았어요. 천천히 작별해요.',
      ],
    ],
  },
  {
    kind: 'letter',
    tag: 'ordinary',
    text: [
      [
        '没发生大事也值得记住',
        '今天没有特别的事，只是公交车不挤，午饭的汤热，晚上找到了干净的床单。写下来才发现，普通的一天也接住了我好几次。',
      ],
      [
        'An ordinary day is worth keeping',
        'Nothing special happened: the bus was quiet, the soup was hot, and I found clean sheets for tonight. Writing it down, I noticed the ordinary day had looked after me several times.',
      ],
      [
        '普通の日も覚えていたい',
        '大きなことはない。バスが空いて、汁物が温かくて、夜にはきれいなシーツがあった。書くと、普通の一日に何度も助けられていた。',
      ],
      [
        '평범한 날도 기억해요',
        '별일은 없었어요. 버스가 한산하고 국이 따뜻하고 깨끗한 침대 시트가 있었어요. 적어 보니 평범한 하루가 여러 번 나를 돌봐 줬어요.',
      ],
    ],
  },
  {
    kind: 'letter',
    tag: 'birthday',
    text: [
      [
        '今天可以给自己留块蛋糕',
        '不管今天热闹还是安静，都可以认真选一个自己喜欢的口味。去年我买了很小的一块，边看窗外边吃完了。那是个不错的生日。',
      ],
      [
        'A slice for yourself today',
        'Whether today is busy or quiet, choose a flavor you actually like. Last year I bought one tiny slice and ate it looking out of the window. It was a good birthday.',
      ],
      [
        '自分にケーキをひとつ',
        'にぎやかでも静かでも、好きな味をちゃんと選んでいい。去年は小さな一切れを窓の外を見ながら食べた。いい誕生日だった。',
      ],
      [
        '오늘은 나를 위한 케이크',
        '북적이든 조용하든 좋아하는 맛을 골라 주세요. 작년에는 작은 한 조각을 창밖을 보며 먹었어요. 괜찮은 생일이었어요.',
      ],
    ],
  },
];
export const extraSeedContent: ContentRecord[] = entries.flatMap((entry, i) =>
  (['zh', 'en', 'ja', 'ko'] as const).map((locale, j) => ({
    id: `20000000-0000-4000-8000-${String(i * 4 + j + 1).padStart(12, '0')}`,
    ownerId: null,
    status: 'published',
    seed: true,
    createdAt: Date.parse('2026-09-26T00:00:00Z') - ((i % 43) + 1) * 86400000,
    availableAt: 0,
    kind: entry.kind,
    locale,
    title: entry.text[j]![0],
    body: entry.text[j]![1],
    bug: entry.text[j]![2] ?? '',
    moods:
      entry.kind === 'patch'
        ? [
            entry.tag ?? 'tired',
            ...(entry.tag === 'blue'
              ? ['unlucky', 'rain']
              : entry.tag === 'restless'
                ? ['bored', 'sleepy']
                : entry.tag === 'uncertain'
                  ? ['curious', 'celebrating']
                  : []),
          ]
        : [...moodPresets],
    category: entry.kind === 'found' ? (entry.tag ?? 'little') : 'little',
    minutes: entry.minutes ?? 10,
    cost: 0,
    outdoors: false,
    energy: 'low',
    condition: entry.kind === 'letter' ? (entry.tag ?? 'any') : 'any',
  })),
);
export const koreanOriginals: Text[] = [
  [
    '오래된 노래에 오 분',
    '한동안 안 들었던 노래를 골라요. 휴대폰을 뒤집고 창가에 앉아 끝까지 들어요. 다른 일은 하지 않아도 돼요.',
  ],
  [
    '창가에 작은 자리',
    '손바닥만 한 공간을 정리하고 물 한 잔이나 나뭇잎을 놓아요. 앉아서 먼 곳을 잠깐 바라봐요.',
  ],
  [
    '다른 작은 길로',
    '날씨와 길이 괜찮다면 평소와 다른 쪽으로 조금 걸어요. 예쁜 창문이나 작은 가게를 찾고, 돌아오고 싶으면 돌아와요.',
  ],
  [
    '오 분도 시작이에요',
    '종이에 가장 작은 다음 단계를 적고 오 분만 해 봐요. 시간이 끝나면 정말 멈춰도 돼요.',
    '일이 쌓여 시작하기가 어려워요.',
  ],
  [
    '오늘은 저전력 모드',
    '좋아하는 온도의 물을 따르고 편하게 앉아요. 작은 일 하나를 하거나 아무것도 하지 않아도 돼요.',
    '별로 한 것도 없는데 지쳐요.',
  ],
  [
    '양말이 손을 잡았어요',
    '빨랫줄의 양말 두 짝이 바람에 붙었어요. 양말에게도 단짝 친구가 있는 것 같았어요.',
  ],
  [
    '조금 삐뚤어진 웃음',
    '커피 컵에 그려진 웃는 얼굴이 너무 삐뚤어서 저도 웃어 버렸어요.',
  ],
  [
    '햇볕에 진지한 고양이',
    '앞발을 가지런히 모으고 눈을 가늘게 뜨고 있었어요. 햇볕 쬐기도 정성껏 할 만한 일이구나 싶었어요.',
  ],
  [
    '사과 안의 작은 하트',
    '사과를 잘랐더니 씨앗이 하트 모양으로 모여 있었어요. 오늘 과일에는 작은 선물이 들어 있었어요.',
  ],
  [
    '누군가 문을 잡아 줬어요',
    '서둘러 가는 중에 앞사람이 문을 잡아 줬어요. 짧게 고맙다고 했지만 한참 따뜻했어요.',
  ],
  [
    '떨어지는 잎을 잡았어요',
    '나뭇잎이 내려오길래 무심코 손을 뻗었는데 잡혔어요. 쓸모는 없지만 꽤 오래 기분이 좋았어요.',
  ],
  [
    '지나가는 당신에게',
    '집에 가는 길 바람이 좋아 잠깐 멈췄어요. 그 일 분을 여기 놓아둘게요. 당신도 천천히 가도 괜찮아요.',
  ],
  [
    '비 오는 날에',
    '처마 아래에서 빗방울이 물웅덩이에 원을 만드는 걸 봤어요. 하루 전체가 좋아지진 않아도 잠깐 고요했어요. 당신에게도 쉬어 갈 처마가 있기를 바라요.',
  ],
  [
    '하루에는 여러 일이 있어요',
    '시험을 못 본 날 돌아가는 길에 예쁜 노을을 봤어요. 여전히 속상했지만 하늘도 기억해요. 하루에 두 가지가 함께 있어도 돼요.',
  ],
  [
    '좋은 일은 조용하기도 해요',
    '누군가 닫히는 문을 잡아 줬어요. 말은 별로 없었지만 서로 웃었어요. 그 작은 다정함을 여기서 한 번 더 건네고 싶어요.',
  ],
];
export const seedLocales: Locale[] = ['zh', 'en', 'ja', 'ko'];
