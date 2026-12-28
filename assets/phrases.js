'use strict';
/* 常用句：[中文, 英文, 日文, 日文拼音, 韓文]。英、日、韓內建，其他語言第一次連網（或有離線翻譯）時翻好存起來。 */
const PHRASES=[
['問候',[
 ['你好','Hello','こんにちは','konnichiwa','안녕하세요'],
 ['謝謝','Thank you','ありがとうございます','arigatō gozaimasu','감사합니다'],
 ['不好意思','Excuse me','すみません','sumimasen','저기요'],
 ['我不會說這個語言','I don\'t speak this language.','日本語が話せません。','nihongo ga hanasemasen','한국어를 못해요.'],
 ['可以說慢一點嗎？','Could you speak more slowly?','もう少しゆっくり話してもらえますか？','mō sukoshi yukkuri hanashite moraemasu ka','조금 천천히 말씀해 주시겠어요?'],
 ['請寫在這裡','Please write it here.','ここに書いてください。','koko ni kaite kudasai','여기에 써 주세요.']]],
['餐廳',[
 ['兩位','A table for two, please.','二人です。','futari desu','두 명이에요.'],
 ['有中文菜單嗎？','Do you have a menu in Chinese?','中国語のメニューはありますか？','chūgokugo no menyū wa arimasu ka','중국어 메뉴판 있나요?'],
 ['我要這個','I\'ll have this one, please.','これをお願いします。','kore o onegai shimasu','이거 주세요.'],
 ['有什麼推薦的？','What do you recommend?','おすすめは何ですか？','osusume wa nan desu ka','추천 메뉴가 뭐예요?'],
 ['不要辣','Not spicy, please.','辛くしないでください。','karaku shinaide kudasai','안 맵게 해 주세요.'],
 ['請給我水','Could I have some water, please?','お水をください。','omizu o kudasai','물 좀 주세요.'],
 ['請結帳','Check, please.','お会計をお願いします。','okaikei o onegai shimasu','계산해 주세요.']]],
['過敏忌口',[
 ['我對花生過敏','I\'m allergic to peanuts.','ピーナッツアレルギーがあります。','pīnattsu arerugī ga arimasu','저는 땅콩 알레르기가 있어요.'],
 ['我對海鮮過敏','I\'m allergic to seafood.','魚介類のアレルギーがあります。','gyokairui no arerugī ga arimasu','저는 해산물 알레르기가 있어요.'],
 ['我對蛋過敏','I\'m allergic to eggs.','卵アレルギーがあります。','tamago arerugī ga arimasu','저는 계란 알레르기가 있어요.'],
 ['我對牛奶過敏','I\'m allergic to milk.','牛乳アレルギーがあります。','gyūnyū arerugī ga arimasu','저는 우유 알레르기가 있어요.'],
 ['我不吃牛肉','I don\'t eat beef.','牛肉は食べません。','gyūniku wa tabemasen','저는 소고기를 안 먹어요.'],
 ['我吃素','I\'m a vegetarian.','私はベジタリアンです。','watashi wa bejitarian desu','저는 채식주의자예요.']]],
['交通',[
 ['車站在哪裡？','Where is the station?','駅はどこですか？','eki wa doko desu ka','역이 어디예요?'],
 ['這班車有到這裡嗎？','Does this train go here?','この電車はここに行きますか？','kono densha wa koko ni ikimasu ka','이 열차 여기로 가나요?'],
 ['請載我到這個地址','Please take me to this address.','この住所までお願いします。','kono jūsho made onegai shimasu','이 주소로 가 주세요.'],
 ['在哪裡轉車？','Where do I transfer?','どこで乗り換えますか？','doko de norikaemasu ka','어디서 갈아타요?'],
 ['末班車是幾點？','What time is the last train?','終電は何時ですか？','shūden wa nanji desu ka','막차가 몇 시예요?'],
 ['我迷路了','I\'m lost.','道に迷いました。','michi ni mayoimashita','길을 잃었어요.']]],
['購物',[
 ['這個多少錢？','How much is this?','これはいくらですか？','kore wa ikura desu ka','이거 얼마예요?'],
 ['可以試穿嗎？','Can I try this on?','試着してもいいですか？','shichaku shite mo ii desu ka','입어 봐도 돼요?'],
 ['有其他尺寸嗎？','Do you have another size?','他のサイズはありますか？','hoka no saizu wa arimasu ka','다른 사이즈 있나요?'],
 ['可以退稅嗎？','Is this tax-free?','免税できますか？','menzei dekimasu ka','면세 되나요?'],
 ['可以刷卡嗎？','Do you accept credit cards?','クレジットカードは使えますか？','kurejitto kādo wa tsukaemasu ka','카드 되나요?'],
 ['請給我袋子','Could I have a bag, please?','袋をください。','fukuro o kudasai','봉투 주세요.']]],
['住宿',[
 ['我有訂房','I have a reservation.','予約しています。','yoyaku shite imasu','예약했어요.'],
 ['可以寄放行李嗎？','Can I leave my luggage here?','荷物を預かってもらえますか？','nimotsu o azukatte moraemasu ka','짐을 맡길 수 있나요?'],
 ['Wi-Fi 密碼是什麼？','What is the Wi-Fi password?','Wi-Fiのパスワードは何ですか？','waifai no pasuwādo wa nan desu ka','와이파이 비밀번호가 뭐예요?'],
 ['幾點退房？','What time is check-out?','チェックアウトは何時ですか？','chekkuauto wa nanji desu ka','체크아웃이 몇 시예요?'],
 ['廁所在哪裡？','Where is the restroom?','トイレはどこですか？','toire wa doko desu ka','화장실이 어디예요?']]],
['求助',[
 ['請幫幫我','Please help me.','助けてください。','tasukete kudasai','도와주세요.'],
 ['請叫救護車','Please call an ambulance.','救急車を呼んでください。','kyūkyūsha o yonde kudasai','구급차를 불러 주세요.'],
 ['請報警','Please call the police.','警察を呼んでください。','keisatsu o yonde kudasai','경찰을 불러 주세요.'],
 ['我不舒服','I don\'t feel well.','体調が悪いです。','taichō ga warui desu','몸이 안 좋아요.'],
 ['醫院在哪裡？','Where is the hospital?','病院はどこですか？','byōin wa doko desu ka','병원이 어디예요?'],
 ['我的護照不見了','I lost my passport.','パスポートをなくしました。','pasupōto o nakushimashita','여권을 잃어버렸어요.'],
 ['我的手機不見了','I lost my phone.','携帯電話をなくしました。','keitai denwa o nakushimashita','휴대폰을 잃어버렸어요.']]],
];

/* 短句的離線譯文：只有一兩個字時，離線模型常翻得很離譜，所以直接用這裡的。每行是 中文說法,別的說法|英文|日文|韓文 */
const SHORT=`早安,早上好,早|Good morning|おはようございます|좋은 아침이에요
午安,下午好|Good afternoon|こんにちは|안녕하세요
晚上好|Good evening|こんばんは|안녕하세요
晚安|Good night|おやすみなさい|안녕히 주무세요
你好,您好,哈囉,嗨|Hello|こんにちは|안녕하세요
謝謝,謝謝你,謝謝您,多謝,感謝|Thank you|ありがとうございます|감사합니다
不客氣|You're welcome|どういたしまして|천만에요
對不起,抱歉|I'm sorry|ごめんなさい|죄송합니다
不好意思,請問|Excuse me|すみません|저기요
沒關係|It's okay|大丈夫です|괜찮아요
再見|Goodbye|さようなら|안녕히 계세요
掰掰,拜拜|Bye-bye|バイバイ|안녕
好的,好|Okay|わかりました|알겠어요
是,對,是的|Yes|はい|네
不是|No|いいえ|아니요
不要|No, thank you|いりません|필요 없어요
可以|That's fine|いいですよ|괜찮아요
不行,不可以|No, you can't|だめです|안 돼요
沒有|No, there isn't|ありません|없어요
等一下,請等一下,稍等|Just a moment|ちょっと待ってください|잠깐만요
加油|Good luck|頑張って|힘내세요
辛苦了|Thank you for your hard work|お疲れ様です|수고하셨습니다
恭喜|Congratulations|おめでとうございます|축하합니다
好吃,很好吃|Delicious|おいしいです|맛있어요
好喝,很好喝|This tastes good|おいしいです|맛있어요
乾杯|Cheers|乾杯|건배
我吃飽了|I'm full|お腹がいっぱいです|배불러요
開動,我開動了|Let's eat|いただきます|잘 먹겠습니다
買單,結帳,埋單|Check, please|お会計をお願いします|계산해 주세요
外帶|To go|持ち帰りで|포장이요
內用|For here|店内で食べます|먹고 갈게요
救命,救命啊|Help!|助けて！|살려 주세요!
小心|Be careful|気をつけて|조심하세요
便宜一點,算便宜一點|Could you make it cheaper?|少し安くしてもらえますか？|좀 깎아 주세요
歡迎光臨|Welcome|いらっしゃいませ|어서 오세요
初次見面|Nice to meet you|はじめまして|처음 뵙겠습니다
請多指教|Nice to meet you|よろしくお願いします|잘 부탁드립니다
捷運|MRT|地下鉄|지하철
機車|Scooter|バイク|오토바이
塑膠袋|Plastic bag|ビニール袋|비닐봉지
吸管|Straw|ストロー|빨대
冷氣|Air conditioner|エアコン|에어컨
行動電源|Power bank|モバイルバッテリー|보조 배터리
芭樂|Guava|グアバ|구아바
馬鈴薯|Potato|じゃがいも|감자
高麗菜|Cabbage|キャベツ|양배추
優格|Yogurt|ヨーグルト|요거트
泡麵|Instant noodles|カップラーメン|라면
便當|Boxed lunch|お弁当|도시락
珍珠奶茶|Bubble tea|タピオカミルクティー|버블티
冰塊|Ice|氷|얼음
去冰|No ice|氷なしで|얼음 빼 주세요
少冰|Less ice|氷少なめで|얼음 적게요
少糖|Less sugar|甘さ控えめで|덜 달게 해 주세요
無糖|No sugar|無糖で|무설탕으로요`;
const bareQ=t=>t.trim().toLowerCase().replace(/[\s。．.！!？?~～，,、]+$/,'');
const Short={zh:new Map(),back:{en:new Map(),ja:new Map(),ko:new Map()}};
{const add=(zs,en,ja,ko)=>{const o={en,ja,ko};for(const z of zs)if(!Short.zh.has(z))Short.zh.set(z,o);for(const k in o){const b=bareQ(o[k]);if(!Short.back[k].has(b))Short.back[k].set(b,zs[0])}};
for(const l of SHORT.split('\n')){const [z,en,ja,ko]=l.split('|');add(z.split(','),en,ja,ko)}
for(const [,ps] of PHRASES)for(const [z,en,ja,,ko] of ps)add([bareQ(z)],en,ja,ko)}
/** 整句剛好是常用短句就回傳譯文（中文是繁體）；翻成別的語言時回傳英文，讓後面的模型接手 */
function shortOf(q,from,to){
  const k=bareQ(q);
  if(from==='zh'){const o=Short.zh.get(k)||(Zh.s2t&&Short.zh.get(Zh.s2t(k)));return o?o[to]?{t:o[to]}:{en:o.en}:null}
  const z=to==='zh'&&Short.back[from]?.get(k);return z?{t:z}:null;
}
