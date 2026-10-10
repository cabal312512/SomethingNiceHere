window.SNH_CANDIDATES = window.SNH_CANDIDATES || [];
window.SNH_CANDIDATES.push(
  { id:'P01', kind:'patch', moods:['anxious','overwhelmed'], voice:'过来人小招', note:'适合消息积压；不催着一次回复所有人。', text:{
    zh:{title:'先回最容易的那个',bug:'消息放了三天，越拖越不好意思回',body:'别从最难解释的那条开始。先找个只用回一句的，回完再说。我一般会先承认：前两天看到，想着等会儿回，然后就忘了。比现编一个大事耽搁了轻松。'},
    en:{title:'Start with the easy reply',bug:'You left a message for days and now replying feels awkward.',body:'Pick the one that only needs a sentence. I usually go with: saw this, meant to reply properly, then forgot. Less work than inventing a dramatic reason for being absent.'},
    ja:{title:'返しやすい一件から',bug:'返信を三日ためたら、今さら返しづらくなった。',body:'長い説明が必要なやつは後にして、一言で返せるものから。「あとで返そうと思ってそのまま忘れてた、ごめん」って、私はだいたい正直に書く。大きな言い訳を考えるほうが疲れる。'},
    ko:{title:'답하기 쉬운 것부터',bug:'답장을 며칠 미뤘더니 이제 보내기도 민망해요.',body:'설명이 긴 건 잠깐 두고 한마디면 되는 것부터 보내봐요. 저는 그냥 봤는데 이따 답해야지 하다가 잊었다고 해요. 바쁜 일이 있었다고 둘러대는 것보다 편하더라고요.'}
  }},
  { id:'P02', kind:'patch', moods:['scattered','overwhelmed'], voice:'轻轻吐槽', note:'数字生活场景，标题短。', text:{
    zh:{title:'这些网页先下班',bug:'开了好多网页，结果哪个都没看',body:'要留的先放书签，关到只剩眼前要用的两个。以前我总觉得开着就算在学，后来发现只是电脑在努力。'},
    en:{title:'The tabs can clock out',bug:'Lots of tabs open. Somehow none of them read.',body:'Bookmark what you actually want to keep, then leave just the two you need. I used to count having a tutorial open as studying. Mostly the laptop was doing the work.'},
    ja:{title:'タブにも退勤してもらう',bug:'タブだけ増えて、どのページも読めてない。',body:'残したいものはブックマークに入れて、今使う二つだけにする。前は解説を開いてるだけで勉強した気になってた。頑張ってたのはパソコンだった。'},
    ko:{title:'탭들도 퇴근시키기',bug:'탭은 잔뜩 열었는데 읽은 건 없어요.',body:'남길 건 북마크에 넣고 지금 필요한 두 개만 둬봐요. 저도 강의 페이지를 켜놓으면 공부 중인 줄 알았는데, 열심히 일한 건 노트북이었어요.'}
  }},
  { id:'P03', kind:'patch', moods:['stuck','anxious'], voice:'不端着的建议', note:'可以用于写作、作业或普通工作。', text:{
    zh:{title:'先写个很烂的版本',bug:'第一句就卡住，一直在删',body:'另开一页，标题直接叫“先写点啥”。用你平时说话的样子往下写，乱也先留着。修一段难看的话，比盯着空白等一句漂亮话容易。'},
    en:{title:'Write the bad version',bug:'You keep deleting the first sentence.',body:'Open a fresh page and call it “rough version, obviously.” Write it like you were explaining it out loud. Leave the clumsy bits in. They give you something to edit.'},
    ja:{title:'いったん雑に書く',bug:'一文目を書いては消して、全然進まない。',body:'別のページに「とりあえず版」って書いて、誰かに口で説明するつもりで続けてみる。変な言い回しも今は残す。白紙より、直すところがあるほうが手をつけやすい。'},
    ko:{title:'일단 대충 쓴 버전',bug:'첫 문장만 쓰고 지우느라 못 넘어가요.',body:'새 페이지에 제목부터 일단 대충이라고 적어봐요. 누군가한테 말로 설명하듯이 쭉 쓰고 어색해도 남겨두기. 빈 화면보다는 고칠 문장이라도 있는 쪽이 낫더라고요.'}
  }},
  { id:'P04', kind:'patch', moods:['tired','overwhelmed'], voice:'生活小办法', note:'只收拾三件，避免变成家务任务单。', text:{
    zh:{title:'先救一下椅子',bug:'房间一乱，就感觉哪哪都要收拾',body:'先别看整个房间。把椅子上那三件衣服挂好，让自己有地方坐。剩下的等会儿再说，我今天先恢复一把椅子的本职工作。'},
    en:{title:'Let the chair be a chair',bug:'The room is messy and every corner wants attention.',body:'Just hang up three things from the chair so you can sit down. The rest can wait a bit. One piece of furniture getting its actual job back is a decent start.'},
    ja:{title:'椅子を椅子に戻す',bug:'部屋が散らかってて、どこから片づければいいのか。',body:'部屋全体は見ないで、椅子の服を三枚だけハンガーにかける。座れるようになったら一回座る。今日はまず、椅子に本来の仕事をしてもらおう。'},
    ko:{title:'의자부터 구출',bug:'방이 어지러우면 어디부터 치워야 할지 모르겠어요.',body:'방 전체 말고 의자 위 옷 세 벌만 걸어봐요. 앉을 자리가 생기면 일단 앉기. 오늘은 의자가 원래 하던 일부터 되찾아주자고요.'}
  }},
  { id:'P05', kind:'patch', moods:['uncertain','tired'], voice:'饭点碎碎念', note:'和具体品牌、价格无关，四种语言都能用。', text:{
    zh:{title:'这顿先吃熟悉的',bug:'外卖翻了半小时，比刚才更饿了',body:'去订单里找一家你吃过、没踩雷的，点老样子。今天这顿先解决吃饭，开发新店的任务留给一个没那么饿的自己。'},
    en:{title:'Get the usual this time',bug:'Half an hour choosing food. Still no food.',body:'Look through past orders for something you liked and order that again. This meal can just be dinner. You can investigate the exciting new place when you are less hungry.'},
    ja:{title:'今日はいつものにする',bug:'出前の画面を三十分見て、さらにお腹がすいた。',body:'注文履歴から、前に食べておいしかったものをもう一度。今日はまずご飯を食べるのを優先。新しい店の開拓は、こんなに空腹じゃない日にやろう。'},
    ko:{title:'오늘은 먹던 걸로',bug:'배달앱만 삼십 분째 보고 더 배고파졌어요.',body:'주문 내역에서 전에 맛있게 먹었던 걸 다시 골라봐요. 오늘 한 끼는 그냥 배부터 채우기. 새로운 맛집 찾기는 덜 배고픈 날의 나한테 맡겨요.'}
  }},
  { id:'P06', kind:'patch', moods:['anxious','overwhelmed'], voice:'周日前的实用派', note:'针对准备工作，不承诺消除焦虑。', text:{
    zh:{title:'明早少找一样东西',bug:'周日晚上，脑子已经把下周过完了',body:'把明天要带的钥匙、耳机、包放到一起。先做到明早不用满屋找东西。后天的会先别在今晚开，我还没把这个周末过完呢。'},
    en:{title:'One less thing to find tomorrow',bug:'Sunday night and your head has already done the whole next week.',body:'Put your keys, headphones and bag together for tomorrow. At least morning-you will not have to search for them. Tuesday’s meeting can stay on Tuesday for now.'},
    ja:{title:'明日の朝、探し物を一つ減らす',bug:'日曜の夜なのに、頭の中ではもう来週が始まってる。',body:'明日持っていく鍵とイヤホンをバッグのそばに置く。まずは朝に探さなくて済むところまで。明後日の会議まで今夜やらなくていい。まだ日曜が残ってる。'},
    ko:{title:'내일 아침에 덜 찾게',bug:'일요일 밤인데 머릿속으론 벌써 다음 주를 다 살았어요.',body:'내일 챙길 열쇠랑 이어폰을 가방 옆에 모아둬요. 아침에 온 집을 뒤지지 않아도 되게. 모레 회의까지 오늘 밤에 미리 할 필요는 없잖아요. 아직 일요일인데.'}
  }},
  { id:'P07', kind:'patch', moods:['blue','unlucky'], voice:'随口换个玩法', note:'不评价外貌，把注意力移到别处。', text:{
    zh:{title:'今天当摄影师',bug:'拍了好多张自拍，一张也没留下',body:'先把镜头翻过去，拍你现在穿的鞋，或者桌上那个奇怪的杯子。今天换你当摄影师，自己不用出镜。'},
    en:{title:'Be behind the camera today',bug:'A whole batch of selfies and you kept none of them.',body:'Turn the camera around. Take a photo of your shoes or that odd mug on the desk. You can be the photographer today without having to be the subject too.'},
    ja:{title:'今日は撮る側で',bug:'自撮りを何枚も撮ったのに、一枚も残らなかった。',body:'いったんカメラを外向きにして、履いてる靴とか机の変なマグカップを撮ってみる。今日は撮影担当。自分まで画面に入らなくてもいいか。'},
    ko:{title:'오늘은 찍는 쪽',bug:'셀카를 한참 찍었는데 남긴 건 한 장도 없어요.',body:'카메라를 반대로 돌려서 지금 신은 신발이나 책상 위 특이한 컵을 찍어봐요. 오늘은 사진 찍는 사람만 하기. 찍는 사람까지 꼭 사진에 나올 필요는 없으니까요.'}
  }},
  { id:'P08', kind:'patch', moods:['restless','unlucky'], voice:'轻吐槽', note:'普通排队场景，避免把小烦恼写成大创伤。', text:{
    zh:{title:'别盯隔壁那队了',bug:'怎么每次都是旁边的队走得快',body:'我后来发现最累的是来回比进度。拿着自己的号，看看店里卖什么，轮到再过去。今天暂时退出排队竞速赛。'},
    en:{title:'Stop racing the other queue',bug:'The line next to yours keeps moving faster.',body:'I get more annoyed watching both lines than actually waiting. Keep your place or ticket and look at something else in the shop for a minute. No medal for tracking the other queue.'},
    ja:{title:'隣の列を見るのをやめる',bug:'なんで毎回、隣の列のほうが早いんだろう。',body:'待つより、どっちが早いか比べ続けるほうが疲れる。自分の順番は気にしつつ、店の商品でも眺める。今日は列の実況をやめてみる。'},
    ko:{title:'옆줄 중계 그만',bug:'왜 내가 선 줄 옆만 빨리 줄어들죠.',body:'저는 기다리는 것보다 양쪽 진도 비교하는 게 더 피곤했어요. 내 차례는 챙기면서 가게 안 다른 걸 잠깐 봐요. 오늘은 옆줄이 몇 명 줄었는지 세는 일 그만하기.'}
  }},
  { id:'P09', kind:'patch', moods:['tired','blue'], voice:'平常话', note:'适合普通低落，不做诊断或效果保证。', text:{
    zh:{title:'今天也不是空白',bug:'到晚上觉得自己一天啥也没干',body:'洗了头、吃了饭、把快递拿回来了，这些也确实占时间。别到晚上写总结的时候又把它们全删掉。我今天光拆那个缠了八圈胶带的盒子就拆了半天。'},
    en:{title:'The day was not empty',bug:'It is evening and it feels like you did nothing.',body:'You ate, washed your hair, picked up a parcel. That stuff takes time too. Do not delete it all from the day’s account. I spent an absurd amount of mine getting into one heavily taped box.'},
    ja:{title:'何もなかった日ではない',bug:'夜になると、今日何もしてない気がする。',body:'ご飯を食べて、髪を洗って、荷物を受け取った。それにも時間はかかってる。夜の振り返りで全部なかったことにしなくていい。私はテープだらけの箱を開けるだけで結構かかった。'},
    ko:{title:'아무것도 안 한 건 아닌데',bug:'밤이 되면 오늘 한 게 없는 것 같아요.',body:'밥 먹고 머리 감고 택배 가져온 것도 시간이 들잖아요. 하루를 돌아볼 때 그걸 전부 빼지는 말아요. 저는 테이프를 몇 겹이나 감은 상자 하나 여는 데도 한참 걸렸어요.'}
  }},
  { id:'P10', kind:'patch', moods:['stuck','overwhelmed'], voice:'小范围返工', note:'计划场景，和重新制定宏大目标区分开。', text:{
    zh:{title:'先改明天那一格',bug:'计划已经落后三天，不想打开了',body:'别连夜重新做一张更满的表。先把明天第一件事改成你真能开始的大小，比如打开文件，补一个小标题。后面的格子先空着。'},
    en:{title:'Change tomorrow’s first box',bug:'Three days behind on the plan. Now you do not want to open it.',body:'Do not respond by making an even bigger schedule tonight. Shrink tomorrow’s first task to something you can actually start: open the file, add one heading. Leave some of the other boxes blank.'},
    ja:{title:'明日の最初の一枠だけ',bug:'計画が三日遅れて、表を見るのも嫌になってきた。',body:'今夜もっとぎっしりした計画を作り直すのはやめて、明日の最初だけ小さくする。「ファイルを開いて見出しを一つ足す」くらい。後ろの枠は少し空けておく。'},
    ko:{title:'내일 첫 칸만 바꾸기',bug:'계획이 사흘 밀리니까 이제 열어보기도 싫어요.',body:'오늘 밤에 더 빽빽한 계획표를 만들지는 말고, 내일 첫 할 일만 줄여봐요. 파일 열고 소제목 하나 쓰기 정도로. 뒤쪽 칸은 좀 비워둬도 돼요.'}
  }},
  { id:'P11', kind:'patch', moods:['blue','scattered'], voice:'手机上的小调整', note:'强调自主选择，不把别人发动态说成问题。', text:{
    zh:{title:'先不看这一页',bug:'本来还好，刷完动态突然觉得自己很差',body:'先退出这个页面，别继续往下证明“只有我这样”。我会暂时把这个软件从首页挪走，省得手一闲就点进去。以后想看再找它。'},
    en:{title:'Leave that feed for now',bug:'You were fine until everyone else’s updates.',body:'Close the feed before you keep scrolling for more evidence against yourself. I move the app off my home screen for a while so I stop opening it on autopilot. It is still there if I actually want it.'},
    ja:{title:'その画面はいったん閉じる',bug:'普通に過ごしてたのに、近況を見たら自分だけ駄目な気がした。',body:'その証拠を探すみたいに続きを見る前に、いったん閉じる。私はアプリをホーム画面から一時的に外す。暇になると無意識に押してしまうので。見たくなったら探せばある。'},
    ko:{title:'이 화면은 잠깐 닫기',bug:'괜찮다가 남들 근황을 보고 나만 뒤처진 기분이에요.',body:'나만 이렇다는 증거를 더 찾듯이 내리기 전에 일단 나와요. 저는 앱을 홈 화면에서 잠깐 치워둬요. 손이 심심하면 습관처럼 누르니까요. 정말 보고 싶으면 다시 찾으면 되고요.'}
  }},
  { id:'P12', kind:'patch', moods:['restless','anxious'], voice:'有点笨但实用', note:'不鼓励当场争吵；写下来不代表必须发送。', text:{
    zh:{title:'这段先存草稿',bug:'刚才没说好，现在脑子里一直重播',body:'把你现在想补的那句话写进备忘录，先不发。真要讲清楚的话，明天再看看这句还想不想说。我半夜写的版本，通常比白天凶很多。'},
    en:{title:'Save this version as a draft',bug:'You keep replaying the thing you wish you had said.',body:'Write the missing sentence in your notes, without sending it. If it needs saying, check it again tomorrow. My late-night drafts tend to sound a lot angrier than my daylight ones.'},
    ja:{title:'今の言葉は下書きに',bug:'さっきうまく言えなかったことを、何度も頭でやり直してる。',body:'言い足したかった一文をメモに書いて、まだ送らない。明日読んでも伝えたいことなら、そこで考える。夜中に書いた文章、昼に見ると思ったより怒ってることがある。'},
    ko:{title:'지금은 초안으로 저장',bug:'아까 못 한 말이 머릿속에서 계속 재생돼요.',body:'덧붙이고 싶었던 말을 메모장에 써두고 일단 보내지는 말아요. 내일 읽어도 하고 싶은 말이면 그때 생각해요. 저는 밤에 쓴 문장을 낮에 보면 생각보다 화가 많이 나 있더라고요.'}
  }},
  { id:'P13', kind:'patch', moods:['bored','blue'], voice:'少一点要求', note:'不要求某个爱好必须改善心情。', text:{
    zh:{title:'今天这首先跳过',bug:'以前很喜欢的歌，今天听着也没感觉',body:'那就换一首，或者关掉。歌单不用每次都负责把人哄好。我有阵子把最喜欢的歌听烦了，过了好久在店里听见，还是会跟着哼。'},
    en:{title:'Skip this one today',bug:'Even your favourite song is doing nothing for you.',body:'Put something else on, or turn it off. A playlist does not have to fix every mood. I played one favourite until I was sick of it, then heard it in a shop months later and caught myself singing along.'},
    ja:{title:'今日はこの曲を飛ばす',bug:'好きだった曲を聴いても、今日は何も感じない。',body:'別の曲にしても、音を止めてもいい。毎回プレイリストに元気にしてもらわなくても。聴きすぎて飽きた曲、何か月かして店で流れたら普通に口ずさんでたことがある。'},
    ko:{title:'오늘은 이 곡 넘기기',bug:'좋아하던 노래를 들어도 오늘은 별 느낌이 없어요.',body:'다른 곡을 틀거나 그냥 꺼도 돼요. 노래가 매번 기분을 풀어줘야 하는 건 아니니까요. 저는 질리도록 듣던 곡을 몇 달 뒤 가게에서 듣고 또 따라 부른 적도 있어요.'}
  }},
  { id:'P14', kind:'patch', moods:['lonely','homesick'], voice:'慢慢熟悉', note:'给新住处一个具体落点，不替代真实社交。', text:{
    zh:{title:'先认识一家小店',bug:'刚搬来，出门连买瓶水都不知道往哪走',body:'下次出门就弄清一件事：最近的便利店在哪，几点关门。再过几天认识面馆和快递点。先不用一口气爱上这座城市，知道饿了往哪走也挺实际的。'},
    en:{title:'Get to know one shop',bug:'You just moved and even buying milk takes research.',body:'Next time you go out, find the nearest shop and check its opening hours. The lunch place and parcel counter can come later. You do not need a whole new life mapped out before you know where dinner is.'},
    ja:{title:'まず一軒だけ覚える',bug:'引っ越したばかりで、水を買うにも行き先がわからない。',body:'次に出るときは、近くの店と営業時間だけ確かめる。ご飯屋さんや荷物を出す場所はまた今度。いきなりこの街を好きになろうとしなくても、お腹がすいたら行く場所が一つあれば助かる。'},
    ko:{title:'가게 하나부터 알아두기',bug:'이사 온 지 얼마 안 돼서 물 하나 사러 나가는 것도 낯설어요.',body:'다음에 나갈 때 가까운 가게 위치랑 문 닫는 시간만 알아봐요. 밥집이랑 택배 보낼 곳은 그다음에. 이 동네가 바로 좋아지지 않아도 배고플 때 갈 곳 하나는 생기니까요.'}
  }},
  { id:'P15', kind:'patch', moods:['unlucky','restless'], voice:'游戏里的轻吐槽', note:'休闲游戏场景，不涉及付费抽取。', text:{
    zh:{title:'今天先不排了',bug:'本来想打两把放松，结果越打越气',body:'先别点下一局。去玩一关你熟悉的单机，或者直接退了吃点东西。都说是来休息的了，怎么还给自己加了个晚班。'},
    en:{title:'No next match for now',bug:'Two relaxing games somehow became an angry losing streak.',body:'Leave the queue alone for a minute. Play a familiar single-player level, or log off and get a snack. You sat down for a break. This does not need to become an extra shift.'},
    ja:{title:'次の試合はひとまずなし',bug:'息抜きのつもりで遊んだのに、負けるほどむきになってる。',body:'次のマッチを押す前に止まる。慣れた一人用のステージにするか、終了して何か食べる。休憩のために始めたのに、いつの間にか残業みたいになってた。'},
    ko:{title:'오늘 매칭은 여기까지',bug:'쉬려고 두 판 켰는데 질수록 더 화가 나요.',body:'다음 판 누르기 전에 잠깐 멈춰요. 익숙한 싱글 게임 한 판을 하거나 그냥 끄고 간식 먹기. 쉬려고 켰는데 어느새 야근처럼 하고 있더라고요.'}
  }},
  { id:'P16', kind:'patch', moods:['unlucky','scattered'], voice:'找东西时能用', note:'普通物品寻找，不涉及贵重物品的保证。', text:{
    zh:{title:'先别重复翻同一个包',bug:'东西找不到，同一个口袋已经摸了八遍',body:'停一下，回想最后一次“用它”，不是最后一次“找它”在哪。我会把找过的地方写下来，不然过两分钟又觉得一定在包里。'},
    en:{title:'The bag has been searched',bug:'You have checked the same pocket about eight times.',body:'Pause and think about the last time you used the thing, not the last place you looked for it. I write down where I have already checked. Otherwise, two minutes later, I am convinced it is in the bag again.'},
    ja:{title:'そのポケットはもう見た',bug:'物が見つからなくて、同じポケットを八回くらい触ってる。',body:'最後に「探した場所」ではなく「使った場面」を思い出してみる。私は調べた場所をメモする。そうしないと二分後にはまた、絶対バッグにあると思い始める。'},
    ko:{title:'그 주머니는 아까 봤어요',bug:'물건을 못 찾아서 같은 주머니만 여덟 번쯤 뒤졌어요.',body:'마지막으로 찾았던 곳 말고, 마지막으로 썼던 순간을 떠올려봐요. 저는 확인한 곳을 적어둬요. 안 그러면 이 분 뒤에 또 가방에 있을 거라고 확신하거든요.'}
  }},
  { id:'P17', kind:'patch', moods:['celebrating','lonely'], voice:'一点小得意', note:'不虚构他人的回应或评价。', text:{
    zh:{title:'先留个完成记录',bug:'终于做完了一件事，但好像没什么人能说',body:'给自己的聊天框发一句：交了！！或者把完成的页面截下来。等会儿再决定跟谁说，这会儿先别马上打开下一件事。'},
    en:{title:'Keep the finished bit',bug:'You finally got it done and have no one obvious to tell.',body:'Send yourself “submitted!!” or take a screenshot of the finished page. You can decide who to tell later. Give this one a moment before opening the next thing.'},
    ja:{title:'終わった証拠を残す',bug:'やっと終わったのに、今すぐ話す相手が思いつかない。',body:'自分用のメモに「出した！！」と書くか、完了画面を撮っておく。誰に話すかは後で決めるとして、すぐ次の作業を開く前にちょっとだけ眺めたい。'},
    ko:{title:'끝낸 흔적 남기기',bug:'드디어 끝냈는데 당장 말할 사람이 안 떠올라요.',body:'나에게 보내는 채팅에 제출했다!! 하고 쓰거나 완료 화면을 찍어둬요. 누구한테 말할지는 이따 생각하고, 지금은 바로 다음 일부터 열지 말고 잠깐 보고 있기.'}
  }},
  { id:'P18', kind:'patch', moods:['stuck','anxious'], voice:'具体一点好开口', note:'学习和工作都适用，不替人承诺对方态度。', text:{
    zh:{title:'只问卡住的这一步',bug:'没听懂，又不好意思让人再讲一遍',body:'把问题缩到一句：“前面我跟上了，这一步为什么要这么做？”总比一句“我全不会”好开口。我有时候不是全没懂，就是漏了一个连接的地方。'},
    en:{title:'Ask about this one step',bug:'You lost the thread but asking for the whole explanation again feels awkward.',body:'Try narrowing it down: “I followed up to here. Why do we do this next bit?” Sometimes I have not missed everything. I have just missed the connection between two things.'},
    ja:{title:'止まった一か所だけ聞く',bug:'わからなくなったけど、もう一度全部説明してとは言いづらい。',body:'「ここまではわかったんですが、次にこれをするのはなぜですか」と、止まった場所を一つ聞く。全部わからないんじゃなくて、間のつながりを一つ聞き逃してることもある。'},
    ko:{title:'막힌 부분 하나만 묻기',bug:'이해를 못 했는데 전부 다시 설명해달라고 하기는 민망해요.',body:'여기까지는 알겠는데 다음에 왜 이렇게 하는 건가요, 하고 한 단계만 물어봐요. 전부 모르는 게 아니라 중간에 이어지는 부분 하나를 놓친 걸 수도 있거든요.'}
  }},
  { id:'P19', kind:'patch', moods:['lonely','blue'], voice:'留住原本想做的事', note:'允许失望，不暗示朋友不在乎。', text:{
    zh:{title:'想去的店先留着',bug:'约的人没空，准备了半天有点失落',body:'失落一下很正常，毕竟都开始想点什么菜了。把那家店先收藏着，问问改天行不行。今天的饭照样挑个自己想吃的，不用因为没约成就随便对付。'},
    en:{title:'Keep the place on your list',bug:'They cannot make it and you had already planned the whole meal.',body:'It is disappointing. You were probably choosing a starter already. Save the place and ask about another day. For tonight, still pick something you actually want to eat.'},
    ja:{title:'行きたかった店は残しておく',bug:'相手の都合がつかなくて、楽しみにしてた分ちょっと寂しい。',body:'もう何を頼むかまで考えてたら、そりゃ残念。お店は保存して、別の日を聞いてみる。今日のご飯まで適当にせず、今食べたいものを選ぼう。'},
    ko:{title:'가고 싶던 곳은 남겨두기',bug:'상대가 시간이 안 된다니까 기대한 만큼 아쉬워요.',body:'벌써 뭐 먹을지 생각했는데 아쉬울 수 있죠. 그 가게는 저장해두고 다른 날은 어떤지 물어봐요. 오늘 밥까지 대충 때우지 말고 지금 먹고 싶은 건 골라 먹어요.'}
  }},
  { id:'P20', kind:'patch', moods:['unlucky','blue'], voice:'把话说准确', note:'避免把一次失误扩大成自我评价。', text:{
    zh:{title:'错的是日期',bug:'一个小地方弄错了，开始觉得自己什么都做不好',body:'先把这次错的事说具体：我把星期三看成了星期四。需要改的就是日期和后面的安排。先处理这两样，别顺手给整个人下结论。'},
    en:{title:'It was the date',bug:'One small mistake turns into “I cannot do anything right.”',body:'Name the actual mistake: I read Wednesday as Thursday. What needs fixing is the date and the plans attached to it. Deal with those two things first, rather than reviewing your entire character.'},
    ja:{title:'間違えたのは日付',bug:'小さなミス一つから、自分は何もできない気がしてくる。',body:'今回のミスを具体的に言ってみる。「水曜を木曜だと思ってた」。直すのは日付と、それに合わせた予定。まずその二つを片づけよう。自分全部の評価まで始めなくていい。'},
    ko:{title:'틀린 건 날짜였어요',bug:'작은 실수 하나 했는데 나는 왜 다 못하나 싶어요.',body:'이번에 뭘 틀렸는지 구체적으로 말해봐요. 수요일을 목요일로 봤다. 고칠 건 날짜랑 그 뒤 일정이에요. 먼저 그 두 가지를 고치고, 나라는 사람 전체 평가까지는 가지 말기.'}
  }}
);
