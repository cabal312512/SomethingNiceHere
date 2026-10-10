window.SNH_CANDIDATES = window.SNH_CANDIDATES || [];
window.SNH_CANDIDATES.push(...[
  {
    id: "L01", kind: "letter", condition: "any", voice: "路上留下的便条",
    note: "普通的等车吐槽，适合开站常驻。",
    text: {
      zh: { title: "又没赶上车", body: "上次跑到站台，司机刚好关门。我站着喘了两分钟，才发现下一班只差四分钟。早知道就不跑了。你要是也在等车，希望你那班快一点，我这边已经开始下雨了。" },
      en: { title: "Missed it again", body: "Last time I ran for the bus, the doors closed just as I got there. I spent two minutes catching my breath before noticing the next one was only four minutes away. Could have saved myself the run. If you're waiting for a bus too, I hope yours comes soon. It's starting to rain here." },
      ja: { title: "また乗り遅れた", body: "この前、バス停まで走ったら、ちょうどドアが閉まりました。二分くらい息を整えてから、次のバスは四分後だと気づいて。走らなくてよかったじゃん。あなたもバス待ちなら、そちらは早く来るといいですね。こっちは雨まで降ってきました。" },
      ko: { title: "또 버스를 놓쳤어요", body: "지난번엔 정류장까지 뛰었는데 딱 도착하니 문이 닫혔어요. 이 분쯤 숨을 고르다가 보니 다음 버스가 사 분 뒤에 오더라고요. 괜히 뛰었네요. 혹시 버스 기다리는 중이면 그쪽 버스는 빨리 왔으면 좋겠어요. 여긴 비까지 오기 시작했어요." }
    }
  },
  {
    id: "L02", kind: "letter", condition: "rain", voice: "门口的小纸条",
    note: "聊雨天湿鞋这件小事，结尾是普通关心。",
    text: {
      zh: { title: "袜子湿了", body: "下雨最烦的是鞋里进水，尤其只有一只鞋进水。我今天就是左脚湿、右脚干，走起路来特别别扭。你那边要是也下雨了，希望你没踩到水坑，回去还有双干袜子。" },
      en: { title: "One wet sock", body: "The worst part of rain is water getting into your shoes, especially when it's only one shoe. Today my left foot is wet and my right foot is dry. Walking feels ridiculous. If it's raining where you are too, I hope you missed the puddles and have some dry socks waiting at home." },
      ja: { title: "片方だけ濡れた", body: "雨の日、靴に水が入るのが嫌です。しかも片方だけ。今日は左足だけ濡れて、右足は無事。歩くたびに変な感じがします。そちらも雨なら、水たまりを踏まずに帰れますように。家に乾いた靴下があるといいですね。" },
      ko: { title: "양말이 젖었어요", body: "비 올 때 신발에 물 들어가는 게 제일 싫어요. 특히 한쪽만 젖으면요. 오늘 왼발은 젖고 오른발은 멀쩡해서 걸을 때마다 이상해요. 그쪽도 비가 온다면 물웅덩이를 잘 피했으면 좋겠어요. 집에 갈아 신을 마른 양말도 있고요." }
    }
  },
  {
    id: "L03", kind: "letter", condition: "late", voice: "冰箱旁的留言",
    note: "睡前刷手机的轻吐槽，以普通晚安收尾。",
    text: {
      zh: { title: "说好只看一眼", body: "你也是说睡前再看一眼，结果又到这个点了吗。我本来想等手机剩百分之二十就睡，现在已经充上电了。这个办法显然没用。我去睡了，晚安。" },
      en: { title: "Just one more look", body: "Did you say you'd have one quick look before bed, and now it's this late? I was going to stop when my phone reached twenty percent. It's plugged into the charger now. So that plan clearly didn't work. I'm going to put it down and go to bed. Goodnight." },
      ja: { title: "ちょっとだけのつもりが", body: "寝る前にちょっと見るだけのつもりで、またこんな時間になってませんか。私は電池が二十パーセントになったら寝ようと思っていたのに、今は充電しながら見ています。この方法、だめでした。もう寝ます。おやすみなさい。" },
      ko: { title: "잠깐만 보려고 했는데", body: "자기 전에 잠깐만 본다더니 또 이 시간이 됐나요? 저는 배터리가 이십 퍼센트 남으면 자려고 했는데 지금 충전기를 꽂았어요. 이 방법은 확실히 안 통하네요. 이제 자러 갈게요. 잘 자요." }
    }
  },
  {
    id: "L04", kind: "letter", condition: "first", voice: "先到的人留下的话",
    note: "第一次到新地方的小窘事，带一点自嘲。",
    text: {
      zh: { title: "门上写着拉", body: "第一次去一家店，在门外站了半天，以为没开门。后来店员过来拉开了门。我之前一直在推。你今天要去新地方的话，祝你比我顺利一点，至少先看清门上的字。" },
      en: { title: "The door said PULL", body: "I stood outside a shop for ages on my first visit, thinking it was closed. Then someone came over and pulled the door open. I'd been pushing it. If you're going somewhere new today, I hope it goes a little more smoothly for you. Reading the sign on the door would be a good start." },
      ja: { title: "引くって書いてあった", body: "初めてのお店で、開いていないと思って入口にしばらく立っていました。店員さんが来て、ドアを引いてくれました。私はずっと押していました。今日初めての場所に行く人、私よりはすんなり入れますように。ドアの表示、大事ですね。" },
      ko: { title: "당기라고 쓰여 있었어요", body: "처음 간 가게 앞에서 문을 안 연 줄 알고 한참 서 있었어요. 그러다 직원분이 와서 문을 당겨 주셨어요. 저는 계속 밀고 있었고요. 오늘 새로운 곳에 간다면 저보다는 수월하게 들어가셨으면 해요. 문에 적힌 글씨부터 잘 보고요." }
    }
  },
  {
    id: "L05", kind: "letter", condition: "birthday", voice: "蛋糕盒旁的便条",
    note: "祝福收得轻，适合没有盛大庆祝的生日。",
    text: {
      zh: { title: "生日快乐呀", body: "生日快乐！不知道你爱不爱过生日，反正刷到了就收一下这句。蛋糕吃不完记得放冰箱，明天接着吃。明天又不是不能吃蛋糕了。" },
      en: { title: "Happy birthday!", body: "Happy birthday! I don't know whether you're much of a birthday person, but you've come across this, so the greeting is yours. Put any leftover cake in the fridge and have some tomorrow. It's not as though you're forbidden to eat cake once your birthday's over." },
      ja: { title: "お誕生日おめでとう", body: "お誕生日おめでとう！誕生日を祝うのが好きかどうかはわかりませんが、見かけたついでに受け取ってください。ケーキが余ったら冷蔵庫へ。明日また食べましょう。誕生日の翌日にケーキを食べちゃいけないわけでもないので。" },
      ko: { title: "생일 축하해요", body: "생일 축하해요! 생일 챙기는 걸 좋아하는지는 모르지만, 여기까지 본 김에 축하 인사는 받아 주세요. 남은 케이크는 냉장고에 넣었다가 내일 또 먹어요. 생일 다음 날이라고 케이크 못 먹는 건 아니잖아요." }
    }
  },
  {
    id: "L06", kind: "letter", condition: "monday", voice: "电梯里的招呼",
    note: "普通周一问候，没完全清醒的口气。",
    text: {
      zh: { title: "周一早上好", body: "周一早上好。我已经出门了，早餐还没吃，刚发现衣领翻在里面。先别问我周末干了什么，我得想一想。你吃早饭了吗？" },
      en: { title: "Monday morning", body: "Morning. It's Monday, I'm out the door without breakfast, and I've just noticed my collar is folded under. Please don't ask what I did at the weekend yet. I need a minute to remember. Anyway, have you had anything to eat?" },
      ja: { title: "月曜の朝です", body: "おはようございます。もう家を出たのに朝ごはんはまだで、今、襟が内側に折れているのに気づきました。週末何をしていたかは、ちょっと待って。思い出します。そちらは朝ごはん、食べましたか。" },
      ko: { title: "월요일 아침이에요", body: "좋은 아침이에요. 집에서는 나왔는데 아침은 아직 못 먹었고, 방금 옷깃이 안으로 접힌 걸 알았어요. 주말에 뭐 했는지는 아직 묻지 말아 주세요. 좀 생각해 봐야 해요. 아침은 드셨어요?" }
    }
  },
  {
    id: "L07", kind: "letter", condition: "exam", voice: "考场外的小纸条",
    note: "考后不想立即对答案的一句实话。",
    text: {
      zh: { title: "先不对答案了", body: "考完出来就有人问最后一题选什么。我连最后一题问的什么都快忘了。你要是刚考完，辛苦了。我今天暂时不想对答案，只想先知道食堂还有没有饭。" },
      en: { title: "Answers can wait", body: "Someone asked what I put for the last question as soon as we left the exam. I could barely remember what the question was. If you've just finished yours, that was a long session. I'm not ready to compare answers. My main concern right now is whether there's still food in the cafeteria." },
      ja: { title: "答え合わせはあとで", body: "試験が終わった途端、最後の問題は何を選んだか聞かれました。何を聞かれた問題だったかも、もうあやふやです。今終わった人、お疲れさまでした。私はしばらく答え合わせより、学食にまだごはんがあるか知りたいです。" },
      ko: { title: "답은 나중에 맞춰 봐요", body: "시험 끝나자마자 마지막 문제 몇 번 골랐냐고 물어보더라고요. 저는 마지막 문제가 뭔지도 가물가물했어요. 방금 시험 끝난 분, 수고했어요. 오늘은 일단 답 맞춰 보기보다 학식이 아직 남아 있는지가 궁금해요." }
    }
  },
  {
    id: "L08", kind: "letter", condition: "newstart", voice: "纸箱上的留言",
    note: "搬家后找不到日用品的普通烦恼。",
    text: {
      zh: { title: "剪刀到底在哪", body: "搬家最麻烦的不是大件，是剪刀不知道装在哪个箱子里，而你又得用剪刀开箱。我最后找邻居借的。最近也在搬家的朋友，祝你拆第一个箱子就找到充电器。我找了六个。" },
      en: { title: "Where are the scissors?", body: "The worst part of moving isn't the furniture. It's packing the scissors in a box you need scissors to open. I ended up borrowing a pair next door. To anyone moving at the moment, I hope your charger is in the first box you unpack. Mine was in the sixth." },
      ja: { title: "はさみはどの箱", body: "引っ越しで困るのは大きな家具より、どの箱にはさみを入れたかわからなくなることです。箱を開けるのにもはさみが必要なのに。結局、お隣に借りました。最近引っ越した人、充電器は最初の箱に入っているといいですね。私は六箱開けました。" },
      ko: { title: "가위가 어느 상자에 있지", body: "이사할 때 큰 가구보다 곤란한 건 가위를 어느 상자에 넣었는지 모르는 거예요. 상자를 열려면 또 가위가 필요하고요. 결국 옆집에서 빌렸어요. 요즘 이사하는 분들은 첫 상자에서 충전기를 찾으셨으면 좋겠어요. 저는 여섯 개 열었어요." }
    }
  },
  {
    id: "L09", kind: "letter", condition: "missing", voice: "餐桌旁的便条",
    note: "只是说起一个很久没联系的人，不劝联络或放下。",
    text: {
      zh: { title: "突然想起一个人", body: "今天在超市看见以前一个朋友爱吃的饼干，站了一会儿，没买。好久没联系了，也不知道说什么。你最近有没有突然想起谁？我没有要劝你发消息，就是这事也没别处好说。" },
      en: { title: "Thought of someone today", body: "I saw an old friend's favourite biscuits at the supermarket today. Stood there a moment, didn't buy them. We haven't spoken in ages, and I wouldn't know what to say. Has someone popped into your head lately? I'm not going to tell you to message them. I just didn't have anywhere else to mention this." },
      ja: { title: "ふと思い出した人", body: "今日スーパーで、昔の友達が好きだったビスケットを見かけました。少し立ち止まって、買わずに帰りました。ずっと連絡していないし、何を話せばいいのかもわからなくて。最近、急に誰かを思い出しましたか。連絡してみなよと言いたいわけではなく、ほかに話す場所がなかっただけです。" },
      ko: { title: "문득 생각난 사람이 있어요", body: "오늘 마트에서 예전 친구가 좋아하던 과자를 봤어요. 잠깐 서 있다가 안 사고 왔어요. 연락 안 한 지 오래돼서 무슨 말을 할지도 모르겠고요. 요즘 문득 생각난 사람이 있나요? 연락해 보라고 하려는 건 아니에요. 그냥 이 얘기를 할 데가 딱히 없었어요." }
    }
  },
  {
    id: "L10", kind: "letter", condition: "farewell", voice: "很短的便条",
    note: "很平常的告别用语，不强行写出深意。",
    text: {
      zh: { title: "到了说一声", body: "分别时不知道说什么，我一般就说“到了说一声”。其实还想说以后有空再见，但是当时没说出来。就在这里补上吧，有空再见。" },
      en: { title: "Let me know you got there", body: "When I don't know what to say goodbye with, I usually say, let me know you got there. I also mean let's meet up again when we can, but I didn't get that part out. So I'll add it here. Let's meet again sometime." },
      ja: { title: "着いたら連絡してね", body: "別れるとき何を言えばいいかわからなくて、だいたい「着いたら連絡してね」と言います。また時間があるときに会おう、とも言いたかったのに言いそびれました。ここで付け足しておきます。また会おうね。" },
      ko: { title: "도착하면 알려 줘요", body: "헤어질 때 무슨 말을 해야 할지 몰라서 보통 도착하면 알려 달라고 해요. 사실 나중에 시간 되면 또 보자는 말도 하고 싶었는데 못 했어요. 여기서라도 덧붙일게요. 시간 되면 또 봐요." }
    }
  },
  {
    id: "L11", kind: "letter", condition: "waiting", voice: "手机旁的留言",
    note: "等消息时收到无关通知，略带不耐烦的口语。",
    text: {
      zh: { title: "又是流量提醒", body: "等消息的时候手机一响，赶紧拿起来看，结果是流量提醒。真会挑时候。你要是也在等，我没什么好办法。我刚刚还把手机调成静音，三分钟后又调回来了。" },
      en: { title: "Another data notification", body: "My phone buzzed while I was waiting for a reply. Picked it up immediately. It was a data usage notification. Great timing. If you're waiting too, I don't have a useful trick to offer. I put mine on silent just now, then switched the sound back on three minutes later." },
      ja: { title: "通信量のお知らせだった", body: "返事を待っているときにスマホが鳴って、急いで見たら通信量のお知らせでした。今じゃなくても。あなたも待っているなら、いい方法は特に知りません。さっき通知音を切ったのに、三分後には戻してしまいました。" },
      ko: { title: "또 데이터 사용량 알림", body: "답장을 기다리는데 휴대폰이 울려서 얼른 봤더니 데이터 사용량 알림이었어요. 하필 지금이네요. 혹시 기다리는 중이라면 저도 좋은 방법은 몰라요. 방금 무음으로 바꿨다가 삼 분 만에 소리를 다시 켰거든요." }
    }
  },
  {
    id: "L12", kind: "letter", condition: "brave", voice: "发送键旁的便条",
    note: "发送前反复改开头的小窘事，不催读者行动。",
    text: {
      zh: { title: "您好，还是您好", body: "发邮件的时候，我把开头那句“您好”改了三次，最后还是您好。你要是也卡在开头，我真没资格催你。不过收件人应该看不出，这两个字改过三次吧。" },
      en: { title: "Hello. No, hello.", body: "I changed the greeting in an email three times and ended up back at hello. If you're stuck on the first line too, I'm hardly in a position to hurry you along. Still, the person opening it probably won't be able to tell how much work went into that one word. I hope." },
      ja: { title: "やっぱり、こんにちは", body: "メールの書き出しを三回直して、結局「こんにちは」に戻りました。あなたも最初の一行で止まっているなら、私に急かす資格はないです。でも受け取った人には、この一言を三回直したなんてわからないですよね。たぶん。" },
      ko: { title: "결국 다시 안녕하세요", body: "메일 첫인사를 세 번 고쳤는데 결국 다시 안녕하세요였어요. 첫 줄에서 막혀 있는 분이 있다면 제가 재촉할 처지는 아니네요. 그래도 받는 사람은 이 한마디를 세 번 고친 건 모르겠죠. 아마도요." }
    }
  },
  {
    id: "L13", kind: "letter", condition: "weekend", voice: "很短的便条",
    note: "短篇，语气松，适合周末午后。",
    text: {
      zh: { title: "周末报到", body: "周末过得怎么样？我最远只走到了晾衣架。没出去玩，也没干什么大事。就是来报个到。" },
      en: { title: "Weekend check-in", body: "How was your weekend? The furthest I went was the drying rack. Didn't go out, didn't do anything remarkable. Just checking in." },
      ja: { title: "週末の報告です", body: "週末はどうでしたか。私はいちばん遠くて物干し台まででした。遊びにも行かず、大したこともせず。とりあえず報告だけ。" },
      ko: { title: "주말 출석 체크", body: "주말 잘 보냈어요? 저는 가장 멀리 간 곳이 빨래 건조대였어요. 놀러 가지도 않았고 큰일을 하지도 않았어요. 그냥 출석 체크하러 왔어요." }
    }
  },
  {
    id: "L14", kind: "letter", condition: "winter", voice: "冬天路上的问候",
    note: "冬天找钥匙的糗事，带一句随口问候。",
    text: {
      zh: { title: "钥匙就在手里", body: "冬天找钥匙最烦，戴着手套摸不出来，脱了又冻手。我今天翻了半天口袋才发现，钥匙一直拿在另一只手上。笑也行，反正我已经进屋了。你那边冷不冷？" },
      en: { title: "The keys were in my hand", body: "Finding your keys in winter is annoying. You can't feel them through gloves, but taking your gloves off is freezing. I searched my pockets for ages today before noticing the keys in my other hand. You can laugh. I'm indoors now, so it's fine. Is it cold where you are?" },
      ja: { title: "反対の手に持っていた", body: "冬に鍵を探すのは面倒です。手袋のままだと見つからないし、外すと寒い。今日はさんざんポケットを探して、反対の手に持っていることに気づきました。笑ってもいいですよ。もう家に入れたので。そちらも寒いですか。" },
      ko: { title: "열쇠는 손에 있었어요", body: "겨울에 열쇠 찾기 정말 귀찮아요. 장갑을 끼면 잘 안 잡히고 벗으면 손이 시리죠. 오늘은 주머니를 한참 뒤지다가 반대 손에 들고 있다는 걸 알았어요. 웃어도 돼요. 어쨌든 집에는 들어왔으니까요. 그쪽도 추워요?" }
    }
  },
  {
    id: "L15", kind: "letter", condition: "graduation", voice: "教室门后的留言",
    note: "普通的毕业祝福，带一点关于合照的实际经验。",
    text: {
      zh: { title: "合照存好了吗", body: "毕业快乐！班级群先别退太快，以后找合照还得靠它。我当时以为自己存全了，过两年才发现，想找的那张只有别人有。折腾半天要到照片，发现我居然闭着眼。" },
      en: { title: "Did you save the photos?", body: "Congratulations on graduating! Don't leave the class group chat too quickly; it comes in handy for finding photos. I thought I'd saved them all, then two years later discovered someone else had the one I wanted. Finally got a copy after asking around. My eyes were closed in it." },
      ja: { title: "集合写真、保存した？", body: "卒業おめでとう！クラスのグループは、すぐには抜けないほうがいいかも。あとで写真を探すときに助かります。私は全部保存したつもりが、二年後に欲しくなった一枚だけ人に聞いて回ることに。やっともらえた写真では、目をつぶっていました。" },
      ko: { title: "단체 사진 저장했어요?", body: "졸업 축하해요! 단체 채팅방은 너무 빨리 나가지 마세요. 나중에 사진 찾을 때 필요하더라고요. 저는 다 저장한 줄 알았는데 이 년 뒤에 찾던 사진이 다른 사람한테만 있었어요. 여기저기 물어서 겨우 받았는데 제가 눈을 감고 있더라고요." }
    }
  },
  {
    id: "L16", kind: "letter", condition: "ordinary", voice: "很短的便条",
    note: "短篇，不要求读者有特别心情，适合作为轻巧的偶遇。",
    text: {
      zh: { title: "水刚好开了", body: "写到这里，水刚好开了。没什么特别的话，等茶凉的时候来打个招呼。你好啊，不知道你今天在忙什么。" },
      en: { title: "The kettle just boiled", body: "The kettle's just boiled. Nothing in particular to report. I'm saying hello while I wait for my tea to cool. Hi there. What have you been up to today?" },
      ja: { title: "ちょうどお湯が沸きました", body: "ここまで書いたら、お湯が沸きました。特に用事はないんですが、お茶が冷めるのを待つ間にご挨拶。こんにちは。今日は何をしていましたか。" },
      ko: { title: "마침 물이 끓었어요", body: "여기까지 쓰니까 물이 끓었어요. 특별한 얘기는 없고, 차가 식는 동안 인사하러 왔어요. 안녕하세요. 오늘은 뭐 하고 지내셨어요?" }
    }
  },
  {
    id: "L17", kind: "letter", condition: "any", voice: "早餐袋里的便条",
    note: "只聊吃到的面包，不借食物讲道理。",
    text: {
      zh: { title: "芝士全在一边", body: "今天买的面包有点歪，芝士全在一边。我从芝士多的那头开始吃，结果后半个只剩面包，有点干。下次换个方向吃。你今天吃到什么好吃的了吗？" },
      en: { title: "All the cheese was at one end", body: "Today's bread roll was a bit lopsided, with all the cheese at one end. I started with the cheesy end, which meant the second half was just bread. A little dry. Next time I'll eat it the other way round. Have you had anything good to eat today?" },
      ja: { title: "チーズが片寄っていた", body: "今日買ったパンは少し形が歪んでいて、チーズが片側に寄っていました。チーズの多いほうから食べたので、後半はパンだけ。ちょっとぱさぱさ。次は逆から食べます。今日は何かおいしいものを食べましたか。" },
      ko: { title: "치즈가 한쪽에 몰렸어요", body: "오늘 산 빵은 좀 찌그러졌는데 치즈가 한쪽에 다 몰려 있었어요. 치즈 많은 쪽부터 먹었더니 뒤에는 빵만 남아서 좀 퍽퍽했어요. 다음엔 반대쪽부터 먹으려고요. 오늘 맛있는 거 드셨나요?" }
    }
  },
  {
    id: "L18", kind: "letter", condition: "late", voice: "窗边留的一句话",
    note: "深夜忘收衣服，收完就睡的一句招呼。",
    text: {
      zh: { title: "差点忘了收衣服", body: "都准备睡了，才想起衣服还晾在外面。去阳台一看，对面好几家也还亮着灯。不知道大家在忙什么。我收完了，外面还挺冷。你也早点忙完，晚安。" },
      en: { title: "Nearly forgot the washing", body: "I was ready for bed when I remembered the washing was still outside. Went onto the balcony and saw several lights still on across the way. Wonder what everyone's doing. Anyway, mine's in now. It's cold out there. Hope you can finish whatever you're doing soon. Goodnight." },
      ja: { title: "洗濯物を忘れていた", body: "寝ようとして、洗濯物が外に干しっぱなしなのを思い出しました。ベランダに出ると、向かいの何軒かもまだ電気がついていました。何をしているんでしょうね。こちらは取り込み終わりました。外はけっこう寒いです。そちらも用事が早く済みますように。おやすみなさい。" },
      ko: { title: "빨래 걷는 걸 잊을 뻔했어요", body: "잘 준비를 다 하고 나서야 빨래가 밖에 있다는 걸 떠올렸어요. 베란다에 나가니 맞은편 몇 집도 아직 불이 켜져 있네요. 다들 뭘 하고 있을까요. 저는 다 걷었어요. 밖이 꽤 춥네요. 하던 일 얼른 마치셨으면 좋겠어요. 잘 자요." }
    }
  },
  {
    id: "L19", kind: "letter", condition: "waiting", voice: "空位旁的小纸条",
    note: "等人吃饭的轻吐槽，保留一点无奈。",
    text: {
      zh: { title: "还有五分钟", body: "等人吃饭，对方说还有五分钟，已经说了两回。我先点了薯条。写到这里又说还有五分钟。你要是也在等人，希望你等的那位比我的准时一点。" },
      en: { title: "Five more minutes", body: "I'm waiting for someone for dinner. They've said five more minutes twice already. I've ordered chips. While writing this, I got another message saying five more minutes. If you're waiting for someone too, I hope yours is a bit more punctual than mine." },
      ja: { title: "あと五分だそうです", body: "一緒にごはんを食べる人を待っています。「あと五分」はもう二回聞きました。先にポテトを頼みました。ここまで書いたところで、また「あと五分」。あなたも誰かを待っているなら、そちらの人はもう少し時間どおりに来てくれますように。" },
      ko: { title: "오 분만 더", body: "같이 밥 먹을 사람을 기다리는데 오 분만 더 기다려 달라는 말을 벌써 두 번 들었어요. 감자튀김부터 시켰어요. 여기까지 쓰는 동안 또 오 분이래요. 혹시 누군가 기다리는 중이라면 그분은 좀 더 시간을 잘 지켰으면 좋겠어요." }
    }
  },
  {
    id: "L20", kind: "letter", condition: "rain", voice: "书页间的便条",
    note: "书被雨淋湿后的心疼，不转成安慰道理。",
    text: {
      zh: { title: "书角还是卷起来了", body: "书在包里被雨淋湿了，压了一晚上，书角还是翘着。有人说这样也挺好看，我还是更喜欢原来那本。你要是今天也弄坏了什么东西，先一起心疼一下吧。我这本才买三天。" },
      en: { title: "The corner still curls up", body: "Rain got into my bag and soaked my book. I pressed it flat overnight, but the corner still curls up. Someone said it looks nice like that. I preferred it before. If you've damaged something today too, we can be annoyed about it together for a bit. I'd only had this book three days." },
      ja: { title: "本の角が戻らない", body: "かばんの中の本が雨で濡れました。一晩重しをのせても、角は反ったまま。「これもいい感じだよ」と言われたけれど、私は前のほうが好きです。今日何かを傷めてしまった人がいたら、ちょっと一緒に残念がりましょう。この本、買って三日しか経っていないんです。" },
      ko: { title: "책 모서리가 펴지질 않아요", body: "가방 안에 있던 책이 비에 젖었어요. 밤새 눌러 뒀는데 모서리가 아직 들떠 있어요. 누군가는 이것도 멋이라고 했지만 저는 원래 책이 더 좋았어요. 오늘 뭔가 망가뜨린 분이 있다면 잠깐 같이 속상해해요. 저는 이 책 산 지 삼 일밖에 안 됐어요." }
    }
  }
]);
