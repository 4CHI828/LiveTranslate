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
無糖|No sugar|無糖で|무설탕으로요
刷卡,可以刷卡嗎,能刷卡嗎|Do you accept credit cards?|クレジットカードは使えますか？|카드 되나요?
我要外帶,可以外帶嗎,幫我外帶|To go, please|持ち帰りでお願いします|포장해 주세요
我聽不懂,聽不懂|I don't understand|わかりません|이해하지 못했어요
你會說中文嗎|Do you speak Chinese?|中国語は話せますか？|중국어 할 줄 아세요?
可以幫我拍照嗎,可以幫我拍張照嗎|Could you take a picture for me?|写真を撮ってもらえますか？|사진 좀 찍어 주시겠어요?
可以拍照嗎|Can I take photos?|写真を撮ってもいいですか？|사진 찍어도 돼요?
可以幫我叫計程車嗎|Could you call a taxi for me?|タクシーを呼んでもらえますか？|택시 좀 불러 주시겠어요?
我只是看看|I'm just looking|見ているだけです|그냥 구경하는 거예요
要等多久|How long is the wait?|どのくらい待ちますか？|얼마나 기다려야 해요?
幾點退房|What time is check-out?|チェックアウトは何時ですか？|체크아웃이 몇 시예요?
幾點入住|What time is check-in?|チェックインは何時ですか？|체크인이 몇 시예요?
可以晚一點退房嗎|Can I check out late?|チェックアウトを遅らせることはできますか？|늦게 체크아웃할 수 있나요?
幾點開門,幾點開始營業|What time do you open?|何時に開きますか？|몇 시에 열어요?
幾點關門,幾點打烊,營業到幾點|What time do you close?|何時に閉まりますか？|몇 시에 닫아요?
月台在哪裡,請問月台在哪裡|Where is the platform?|ホームはどこですか？|승강장이 어디예요?
我坐過站了|I missed my stop|乗り過ごしてしまいました|내릴 역을 지나쳤어요
不要香菜,我不要香菜|No cilantro, please|パクチー抜きでお願いします|고수 빼 주세요
不要蔥,不要放蔥,可以不要放蔥嗎|No green onions, please|ネギ抜きでお願いします|파 빼 주세요
不要冰,不要冰塊|No ice, please|氷なしでお願いします|얼음 빼 주세요
辣不辣,會辣嗎,這個會辣嗎|Is it spicy?|辛いですか？|매워요?
這個怎麼吃|How do you eat this?|これはどうやって食べますか？|이거 어떻게 먹어요?
推薦哪一個|Which one do you recommend?|どれがおすすめですか？|어떤 걸 추천하세요?
可以便宜一點嗎|Could you make it cheaper?|少し安くしてもらえますか？|좀 깎아 주실 수 있어요?
幫我包起來|Please wrap it|包んでください|포장해 주세요
我想退貨,可以退貨嗎|I'd like to return this|返品したいのですが|반품하고 싶어요
冷氣壞了,房間的冷氣壞了|The air conditioner is broken|エアコンが壊れています|에어컨이 고장 났어요
沒有熱水|There's no hot water|お湯が出ません|뜨거운 물이 안 나와요
網路連不上,連不上網路|I can't connect to the internet|インターネットにつながりません|인터넷이 안 돼요
我手機沒電了|My phone is dead|携帯の充電が切れました|휴대폰 배터리가 없어요
直走,一直走|Go straight|まっすぐ行ってください|직진하세요
右轉|Turn right|右に曲がってください|오른쪽으로 가세요
左轉|Turn left|左に曲がってください|왼쪽으로 가세요
走路會到嗎,走路可以到嗎|Can I walk there?|歩いて行けますか？|걸어서 갈 수 있어요?
我想換日幣|I'd like to exchange money for yen|日本円に両替したいです|엔화로 환전하고 싶어요
加滿,加滿油|Fill it up, please|満タンでお願いします|가득 넣어 주세요
報警,請幫我報警|Call the police, please|警察を呼んでください|경찰을 불러 주세요
叫救護車|Call an ambulance, please|救急車を呼んでください|구급차를 불러 주세요
我頭暈,我頭很暈|I feel dizzy|めまいがします|어지러워요
我拉肚子,拉肚子|I have diarrhea|下痢をしています|설사를 해요
我發燒了|I have a fever|熱があります|열이 나요
我的護照不見了,我的護照掉了|I lost my passport|パスポートをなくしました|여권을 잃어버렸어요
我對蝦子過敏,我對蝦過敏|I'm allergic to shrimp|エビアレルギーがあります|저는 새우 알레르기가 있어요
香菜|Cilantro|パクチー|고수
鳳梨|Pineapple|パイナップル|파인애플
耳機|Earphones|イヤホン|이어폰
我的耳機壞了,耳機壞了|My earphones are broken|イヤホンが壊れました|이어폰이 고장 났어요
我要靠窗的位子,靠窗的位子,靠窗|A window seat, please|窓側の席をお願いします|창가 자리로 주세요
靠走道,我要靠走道的位子|An aisle seat, please|通路側の席をお願いします|통로 쪽 자리로 주세요
趕不上飛機了,我趕不上飛機了|I'm going to miss my flight|飛行機に乗り遅れそうです|비행기를 놓칠 것 같아요
熱的還是冰的|Hot or iced?|ホットですか、アイスですか？|따뜻한 거예요, 차가운 거예요?
啤酒兩杯,兩杯啤酒|Two beers, please|ビールを二つください|맥주 두 잔 주세요
麵可以硬一點嗎,麵硬一點|Could you make the noodles firmer?|麺を硬めにしてもらえますか？|면을 덜 익혀 주시겠어요?
在前面右轉,前面右轉|Turn right up ahead|その先を右に曲がってください|앞에서 오른쪽으로 가세요
在前面左轉,前面左轉|Turn left up ahead|その先を左に曲がってください|앞에서 왼쪽으로 가세요
可以寫下來嗎|Could you write it down?|書いてもらえますか？|써 주시겠어요?
可以試吃嗎|Can I try a sample?|試食できますか？|시식할 수 있나요?
這個可以帶上飛機嗎|Can I take this on the plane?|これは飛行機に持ち込めますか？|이거 비행기에 가지고 탈 수 있나요?
月台在幾樓,請問月台在幾樓|What floor is the platform on?|ホームは何階ですか？|승강장이 몇 층이에요?
我要半熟蛋,半熟蛋|A soft-boiled egg, please|半熟卵をお願いします|반숙란 주세요`;
/* 告示、菜單、店員常說的話：外文|繁體中文。只用在翻成中文 */
const SIGNS={ja:`いらっしゃいませ|歡迎光臨
何名様ですか|請問幾位？
お召し上がりですか,こちらでお召し上がりですか,店内でお召し上がりですか|內用嗎？
お持ち帰りですか|外帶嗎？
お持ち帰り|外帶
袋はご利用ですか,袋はご利用になりますか,袋はいりますか,レジ袋はご利用ですか|需要袋子嗎？
温めますか,お弁当温めますか|要加熱嗎？
ポイントカードはお持ちですか|有集點卡嗎？
ただいま満席です,満席です,満席|目前客滿
少々お待ちください|請稍等
お会計はこちら|結帳在這裡
お会計|結帳
危ないですから黄色い線の内側までお下がりください|很危險，請退到黃線內側
まもなく電車が参ります|電車即將進站
次は、天神です|下一站是天神
次は、博多です|下一站是博多
営業時間|營業時間
営業中|營業中
準備中|準備中（尚未營業）
定休日|公休日
本日休業,本日は休業いたします|今日公休
撮影禁止|禁止拍照
立入禁止,立ち入り禁止,関係者以外立入禁止|禁止進入
土足厳禁|請脫鞋入內
禁煙|禁止吸菸
喫煙所|吸菸區
故障中,使用禁止|故障，暫停使用
注意|注意
押す,押|推
引く,引|拉
出口|出口
入口|入口
非常口|緊急出口
お手洗い,トイレ,化粧室|洗手間
券売機|售票機
改札口,改札|剪票口
乗り場|乘車處
両替|換錢
免税|免稅
税込,税込み|含稅
税抜,税抜き,税別|未稅
割引|折扣
半額|半價
売り切れ,売切れ,完売|賣完了
おかわり自由|免費續加
食べ放題|吃到飽
飲み放題|無限暢飲
食券をお買い求めください,食券|請先購買餐券
替え玉,替玉|加麵
大盛り,大盛|大碗
並盛,並|普通份量
もつ鍋|牛雜鍋（內臟鍋）
明太子|明太子
水炊き|水炊雞肉鍋
お通し|開胃小菜（會收費）
おすすめ|推薦
本日のおすすめ|今日推薦
日替わり定食,日替わりランチ|每日特餐
定食|定食套餐
お冷|冰水
ご自由にお取りください,ご自由にどうぞ|請自由取用
現金のみ,現金のみです|只收現金
予約制|預約制
要予約|需要預約
受付|櫃台
当店|本店
大変申し訳ございません,申し訳ございません|非常抱歉
かしこまりました|好的，沒問題
お酒は20歳になってから|未滿 20 歲請勿飲酒
足元にご注意ください|請小心腳下`,
en:`Sold out|賣完了
Out of order|故障，暫停使用
Mind the gap|小心月台間隙
Boarding pass, please|請出示登機證
Boarding pass|登機證
Gate change|登機門變更
Last call,Final call|最後登機廣播
Would you like a bag?|需要袋子嗎？
For here or to go?|內用還是外帶？
How was everything?|餐點還可以嗎？
Exit|出口
Entrance|入口
Push|推
Pull|拉
No smoking|禁止吸菸
No entry,Do not enter|禁止進入
Do not touch|請勿觸摸
Staff only|閒人勿進
Soup of the day|今日例湯
Rare|三分熟以下
Medium rare|三到四分熟
Medium|五分熟
Medium well|七分熟
Well done|全熟
Cash only|只收現金
Closed|休息中
Open|營業中
Free Wi-Fi|免費 Wi-Fi
Restroom,Restrooms|洗手間
Tax included|含稅
Buy one get one free|買一送一
Customs|海關
Baggage claim|行李提領處
Vacancy|有空房
No vacancy|客滿
Checkout|結帳`};
const bareQ=t=>t.trim().toLowerCase().replace(/[\s。．.！!？?~～，,、]+$/,'');
const Short={zh:new Map(),back:{en:new Map(),ja:new Map(),ko:new Map()}};
{const add=(zs,en,ja,ko)=>{const o={en,ja,ko};for(const z of zs)if(!Short.zh.has(z))Short.zh.set(z,o);for(const k in o){const b=bareQ(o[k]);if(!Short.back[k].has(b))Short.back[k].set(b,zs[0])}};
for(const l of SHORT.split('\n')){const [z,en,ja,ko]=l.split('|');add(z.split(','),en,ja,ko)}
for(const k in SIGNS)for(const l of SIGNS[k].split('\n')){const i=l.lastIndexOf('|');for(const a of l.slice(0,i).split(k==='en'?/,(?! )/:','))Short.back[k].set(bareQ(a),l.slice(i+1))}
for(const [,ps] of PHRASES)for(const [z,en,ja,,ko] of ps)add([bareQ(z)],en,ja,ko)}
/* 離線模型不認得的台灣說法，先換成它認得的（實測換了會變好的才放） */
const TAIWAN=[['冷氣機?','空调'],['公休','关门'],['打烊','关门'],['退貨','退款'],['鳳梨','菠萝'],['芭樂','番石榴'],['高麗菜','卷心菜'],['優格','酸奶'],['便當','饭盒'],['刷卡','用信用卡付款'],['好玩的','值得去的地方'],['頭很暈','头晕'],['拉肚子','腹泻'],['隨身碟','U盘'],['發票','收据'],['提款機','自动取款机'],['捷運','地铁'],['泡麵','方便面'],['(?<![拉泡炒湯涼烏])麵(?![包粉條])','面条']].map(([a,b])=>[new RegExp(a,'g'),b]);
/** 送進離線模型之前：換掉台灣說法、補句尾標點（沒有標點時，模型常把整句當成標題亂翻） */
function forModel(t,b){
  if(b==='zh'){for(const [a,c] of TAIWAN)t=t.replace(a,c);t=Zh.t2s(t)}
  const ask=/[吗呢]$|什么|哪|谁|几[点个楼层号张]|多[少久远大]|怎么/.test(t)&&!/都|知道|不懂|不会/.test(t);
  return (b==='zh'&&t.length>3||b==='ja'&&t.length>4)&&!/[\p{P}\p{S}]$/u.test(t)?t+(b==='zh'&&ask?'？':'。'):t;
}
/** 歐洲語言都用英文字母，看特有的字母和常見的小字分辨；分不出來就當成英文 */
function latin(q){
  const t=' '+q.toLowerCase().replace(/[^\p{L}\p{M}]+/gu,' ')+' ',n=s=>s.split(' ').filter(w=>t.includes(' '+w+' ')).length;
  if(/[ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/.test(t))return 'vi';
  const one=[['fr','bonjour|bonsoir|merci|oui'],['de','danke|bitte|guten|tschüss'],['es','gracias|hola|buenos|buenas'],['it','grazie|buongiorno|buonasera|quanto costa'],['pt','obrigad[oa]|bom dia|boa (tarde|noite)']].find(x=>new RegExp(' ('+x[1]+') ').test(t));
  if(one)return one[0];
  const s={en:n('the is are where what how do you i my to a of and for please this it can no not in on at with your'),
    fr:n('le la les est où je vous un une des du et pour avec s il plaît pas ce cette nous merci bonjour combien au de l d')+/[çœùêëûî]/.test(t),
    de:n('der die das ist wo ich sie ein eine und für mit nicht bitte wie viel haben wir danke zu den im von')+2*/[ßäöü]/.test(t),
    es:n('el la los las es está dónde yo un una y para con por favor no cuánto gracias hola qué de que del')+2*/[ñ¿¡]/.test(q),
    it:n('il lo la gli è dove io un una e per con favore non quanto grazie ciao che di vorrei sono del')+/[òì]/.test(t),
    pt:n('o a os as é onde eu um uma e para com por favor não quanto obrigado obrigada que de do da fica')+2*/[ãõ]/.test(t)};
  const k=Object.keys(s).reduce((a,b)=>s[b]>s[a]?b:a);return s[k]>=2||k!=='en'&&s[k]&&/[à-ÿ¿¡œ]/.test(t+q)?k:'en';
}
/* 日文才有的漢字：整句都是漢字時（出口、営業中），靠這個分辨不是中文 */
const JAKANJI=/[営円駅売気払発図験帰鉄続読黒焼様県検険薬楽価観権芸広拡雑択沢渋覚総桜栄厳畳込働毎済剤塩髪児両満絵経転軽関麺応単戦歩従専糸脳臓覧闘覇仏]/;
const jaOnly=q=>JAKANJI.test(q)||Short.back.ja.has(bareQ(q))&&!Short.zh.has(bareQ(q))&&!/^(出口|入口|注意|引|押|並|禁煙|免税|半額|明太子)$/.test(bareQ(q));

/** 整句剛好是常用短句就回傳譯文（中文是繁體）；翻成別的語言時回傳英文，讓後面的模型接手 */
function shortOf(q,from,to){
  const k=bareQ(q);
  if(from==='zh'){const o=Short.zh.get(k)||(Zh.s2t&&Short.zh.get(Zh.s2t(k)));return o?o[to]?{t:o[to]}:{en:o.en}:null}
  const z=to==='zh'&&Short.back[from]?.get(k);return z?{t:z}:null;
}
