// 在電腦的 Chromium 裡跑 App 畫面，用假的系統功能（window.N）模擬麥克風、朗讀和翻譯回應。
// 執行：node test.mjs   （需要 playwright；截圖存到 build/）
import {createRequire} from 'module';
import assert from 'assert';
import fs from 'fs';
const {chromium}=createRequire(process.env.PW_FROM||import.meta.url)('playwright');
const DICT={'Where is the station?':'車站在哪裡？','Where is':'哪裡','Good morning everyone, welcome to the tour.':'大家早安，歡迎參加這次的行程。',
  'Good morning everyone':'大家早安','The bus leaves at half past nine,':'巴士九點半出發，','The bus leaves at half past nine, so please be back on time.':'巴士九點半出發，請準時回來。',
  'We will stop at the harbour for lunch':'我們會在港口停留吃午餐','請問附近有便利商店嗎？':'すみません、この近くにコンビニはありますか？','車站在哪裡？':'Where is the station?',
  '本日のおすすめ':'今日推薦','唐揚げ定食':'炸雞定食','焼き魚定食':'烤魚定食','天ぷらそば':'天婦羅蕎麥麵','生ビール':'生啤酒','営業中':'營業中','非常口 EXIT':'緊急出口 EXIT',
  'アレルギーをお持ちのお客様は、ご注文の前にスタッフまでお申し付けください。':'有過敏的客人，請在點餐前告知店員。','Last order is 21:30. Please pay at the counter on your way out.':'最後點餐時間為 21:30，離開時請到櫃台結帳。'};
const fake=dict=>{
  const log=window.LOG=[];window.NET='ok';
  const reply=(id,url,body)=>{
    if(url.includes('er-api'))return rx(id,window.NET==='down'?0:200,JSON.stringify({result:'success',time_last_update_unix:1798156951,rates:{JPY:4.907962,USD:0.030274,KRW:40.365,CNY:0.2028,EUR:0.0283,THB:1.0278,VND:787.4,GBP:0.0238,HKD:0.2376}}));
    if(url.includes('api.github'))return window.REL?rx(id,200,JSON.stringify(window.REL)):rx(id,404,'');
    const google=url.includes('googleapis'),q=google?decodeURIComponent(body.slice(2)):new URL(url).searchParams.get('q');
    log.push([google?'google':'memory',q]);
    if(window.NET==='down'||(google&&window.NET==='nogoogle'))return rx(id,0,'');
    const t=q.split('\n').map(l=>dict[l]||(/^[\d,]+円$/.test(l)?l:'['+l+']')).join('\n');
    rx(id,200,google?JSON.stringify([[[t,q,null,null,10],[null,null,'Sumimasen, kono chikaku ni konbini wa arimasu ka?']],url.includes('dt=bd')&&q==='station'?[['noun',['車站'],[['車站',['station','stop'],null,.6],['站',['station']],['電台',['station']]],'station',1],['verb',['駐紮'],[['駐紮',['station']]],'station',2]]:null,/[\u3040-\u30ff]/.test(q)?'ja':/[a-z]/i.test(q)?'en':'zh-TW'])
      :JSON.stringify({responseData:{translatedText:t},responseStatus:200}));
  };
  window.N=window.App=window.Ov=new Proxy({http:(i,u,b)=>setTimeout(reply,window.NET==='slow'?4000:30,i,u,b),askMic:()=>setTimeout(()=>ev('granted',null)),photo:()=>setTimeout(()=>ev('photo',null)),
    selfTest:k=>setTimeout(()=>ev('test',{kind:k,state:'ok',note:'正常',...window.PHONE?.[k]}),20),
    check:()=>setTimeout(()=>ev('check',window.CHECK||{mic:true,recog:{label:'Google',pkg:'g',mic:true},tts:{label:'Google 語音服務',google:true}})),
    packs:()=>setTimeout(()=>{ev('asr',window.ASR||{installed:['en-US'],pending:[],supported:['ja-JP','cmn-Hant-TW','cmn-Hans-CN'],online:['ko-KR']});ev('voices',window.VOICES||[['en-US',true,false,'en-us-x-a-local'],['zh-TW',true,false,'cmn-tw-x-a-local'],['ko-KR',false,false,'ko-kr-x-a-network'],['ja-JP',false,false,'ja-jp-x-a-network'],['ja-JP',false,true,'ja-jp-x-a-local']])}),paste:()=>'Where is the station?',overlayMode:()=>window.OVER||'',readLog:()=>'12-26 10:00:00.000  測試',device:()=>'Xiaomi 測試機',hasKey:s=>!!(window.KEYS||{})[s],setKey:(s,k)=>{(window.KEYS||={})[s]=k;return true},
    api:(i,s,b)=>setTimeout(()=>{const d=JSON.parse(b);if(window.APIERR)return rx(i,window.APIERR,window.APIBODY||'');
      if(/^(openai|claude|gemini)/.test(s)){ // 假的 AI：檢查請求的格式，照三家各自的格式回
        const [sys,q,back]=s==='openai'?[d.messages[0].content,d.messages[1].content,t=>({choices:[{message:{content:t}}]})]:s==='claude'?[d.system,d.messages[0].content,t=>({content:[{type:'thinking',thinking:'x'},{type:'text',text:'```json\n'+t+'\n```'}]})]:[d.systemInstruction.parts[0].text,d.contents[0].parts[0].text,t=>({candidates:[{content:{parts:[{text:'想一下',thought:true},{text:t}]}}]})];
        const t=(JSON.parse(q).text||[]).map(x=>'AI:'+(dict[x]||x));if(window.AIBAD)t.pop();
        return rx(i,200,JSON.stringify(back(window.AIRAW||JSON.stringify({src:/[\u3040-\u30ff]/.test(q)?'ja-JP':/[a-z]{3}/i.test((JSON.parse(q).text||[]).join(''))?'en':'zh-Hant',t,...(sys.includes('"r"')?{r:'yomikata'}:{})}))));
      }
      if(s==='deepl')rx(i,200,JSON.stringify({translations:d.text.map(x=>({text:'DL:'+(dict[x]||x),detected_source_language:'EN'}))}));else rx(i,200,JSON.stringify({data:{translations:d.q.map(x=>({translatedText:'GC:'+(dict[x]||x),detectedSourceLanguage:'en'}))}}))},20),edition:()=>window.LITE_?'lite':'full',ram:()=>window.RAM||16000,listModels:()=>setTimeout(()=>ev('models',window.HAVE||[]))},
    {get:(o,k)=>(...a)=>{if(k!=='http')log.push([k,...a]);return o[k]?.(...a)}});
};
{ // 各個檔案的程式共用同一個空間，名稱重複會讓整個畫面不能用
  const h=fs.readFileSync(new URL('assets/index.html',import.meta.url),'utf8'),all=[...h.matchAll(/<script src="([^"]+)"/g)].map(m=>fs.readFileSync(new URL('assets/'+m[1],import.meta.url),'utf8')).concat([...h.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1])).join('\n');
  new (await import('vm')).Script(all);
}
const b=await chromium.launch();
const MODEL_DIR=process.env.MODEL_DIR; // 離線翻譯模型（ja-en、en-ja、zh-en、en-zh 四個資料夾），沒有就跳過那段測試
const open=async(scheme='light',h=800,page='index.html',init='')=>{
  for(const old of b.contexts())await old.close(); // 一次只開一頁，不然記憶體會不夠
  const c=await b.newContext({viewport:{width:393,height:h},deviceScaleFactor:2,colorScheme:scheme});
  const p=await c.newPage();p.errors=[];p.on('pageerror',e=>p.errors.push(e.message));
  await p.route('https://appassets.androidplatform.net/**',r=>{
    const f=new URL(r.request().url()).pathname; // 和 MainActivity.localFile 一樣的對應
    if(f.startsWith('/photos/'))return p.gone?r.fulfill({status:404,body:''}):r.fulfill({body:fs.readFileSync(new URL('fixtures/menu.jpg',import.meta.url)),headers:{'Access-Control-Allow-Origin':'*'},contentType:'image/jpeg'});
    const m=f.match(/^\/model\/([a-z-]+)\/(.+)/);
    if(m&&m[1]==='ocr-ko')return r.fulfill({body:fs.readFileSync(new URL('assets/ocr/rec.onnx',import.meta.url)),headers:{'Access-Control-Allow-Origin':'*'}});
    r.fulfill({body:fs.readFileSync(m?MODEL_DIR+'/'+m[1]+'/'+m[2]:new URL(f==='/photo.jpg'?'fixtures/menu.jpg':f==='/doc.bin'?'fixtures/sample.docx':'assets'+f,import.meta.url)),headers:{'Access-Control-Allow-Origin':'*'},
      contentType:f.endsWith('js')?'text/javascript':f.endsWith('.wasm')?'application/wasm':f.endsWith('.jpg')?'image/jpeg':'application/octet-stream'})});
  if(init)await p.addInitScript(init);await p.addInitScript(fake,DICT);await p.goto(new URL('assets/'+page,import.meta.url).href);return p};
const pick=async(p,k,c)=>{await p.click('#'+k);await p.locator('#pickList button',{hasText:c==='auto'?'自動偵測':await p.evaluate(c=>lang(c)[1],c)}).first().click()};
// 打開設定裡的某個區塊
const sec=async(p,k)=>{if(await p.evaluate(()=>!!SB&&!wideSet()))await p.evaluate(()=>back());await p.click(`#blocks [data-b="${k}"]`)};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const log=(p,k)=>p.evaluate(k=>LOG.filter(x=>x[0]===k),k);

// 1. 打字：停一下才送、附拼音、存一筆紀錄、對調
let p=await open();
await pick(p,'to','ja');await p.click('#typing');assert.equal(await p.evaluate(()=>document.activeElement.id),'q','按文字翻譯要能直接打字');
await p.locator('#q').pressSequentially('請問附近有便利商店嗎？',{delay:20});
await wait(700);
assert.equal(await p.textContent('#t'),'すみません、この近くにコンビニはありますか？');
assert.match(await p.textContent('#r'),/konbini/);
assert.equal((await log(p,'google')).length,1,'打字中不該每個字都送');
await p.screenshot({path:'build/1-text.png'});
await wait(2100);
assert.equal(await p.evaluate(()=>H.length),1);
await pick(p,'to','en');await p.fill('#q','車站在哪裡？');await wait(600);
await p.click('#say');assert.deepEqual((await log(p,'speak')).at(-1),['speak','Where is the station?','en-US',1]);

// 2. 連續翻譯：邊說邊翻、說完換行、自動重新聽、逾時繼續
await p.click('#start');await wait(60);
assert.deepEqual((await log(p,'listen')).at(-1),['listen','en-US',true],'英文套件已安裝，要優先用');
await p.evaluate(()=>{ev('partial','Good morning');ev('partial','Good morning everyone')});await wait(400);
assert.equal(await p.textContent('#live article .t'),'大家早安','還沒說完就要看到譯文');
await p.evaluate(()=>ev('final','Good morning everyone, welcome to the tour.'));await wait(500);
assert.equal(await p.textContent('#live article .t'),'大家早安，歡迎參加這次的行程。');
let n=(await log(p,'listen')).length;assert.equal(n,2,'說完一句要自動繼續聽');
await p.evaluate(()=>ev('err',7));await wait(200);
assert.equal((await log(p,'listen')).length,3,'沒人說話也要繼續聽');
await p.evaluate(()=>{ev('partial','The bus leaves at half past nine,')});await wait(100);
await p.evaluate(()=>ev('final','The bus leaves at half past nine, so please be back on time.'));await wait(400);
await p.evaluate(()=>{ev('partial','We will stop at the harbour for lunch');ev('level',.6)});await wait(400);
await p.screenshot({path:'build/2-live.png'});
// 只有過程、沒有最後結果就出錯：那句要留下來
await p.evaluate(()=>ev('err',7));await wait(300);
assert.equal(await p.locator('#live article').count(),3);

// 3. 自動朗讀：朗讀時停止聽，讀完再聽
await p.click('#auto');n=(await log(p,'listen')).length;
await p.evaluate(()=>ev('final','Where is the station?'));await wait(300);
assert.deepEqual((await log(p,'speak')).at(-1),['speak','車站在哪裡？','zh-TW',1]);
assert.equal(await p.evaluate(()=>L.speaking),true);
const before=(await log(p,'listen')).length;await wait(300);
assert.equal((await log(p,'listen')).length,before,'朗讀中不能聽');
await p.evaluate(()=>ev('spoken',null));await wait(300);
assert.equal((await log(p,'listen')).length,before+1);

// 4. 對調方向後改聽中文
await p.click('#swap');await wait(400);
assert.deepEqual((await log(p,'listen')).at(-1),['listen','zh-TW',false]);
await p.click('#stop');await wait(100);
assert.equal(await p.textContent('#title'),'已停止');
n=(await log(p,'listen')).length;await p.evaluate(()=>ev('final','晚到的結果'));await wait(200);
assert.equal((await log(p,'listen')).length,n,'停止後不能再聽');
assert.equal(await p.locator('#live article').count(),4);

// 5. 紀錄：重開 App 還在、打得開、返回鍵
await p.reload();await p.click('#openHist');
assert.equal(await p.locator('#hist .item').count(),2);
await p.screenshot({path:'build/3-history.png'});
await p.locator('#hist .open').first().click();
assert.equal(await p.locator('#live article').count(),4);
assert.equal(await p.evaluate(()=>back()),true);assert.equal(await p.evaluate(()=>back()),false);
assert.deepEqual(p.errors,[]);

// 6. Google 連不上換備援；全斷網要有提示，恢復後可重試
p=await open('dark');
await p.evaluate(()=>{NET='nogoogle'});
await p.fill('#q','Where is the station?');await pick(p,'to','zh-TW');await wait(1500);
assert.equal(await p.textContent('#t'),'車站在哪裡？');assert.ok((await log(p,'memory')).length);
await p.screenshot({path:'build/4-dark.png'});
await p.evaluate(()=>{NET='down'});await p.click('#start');await wait(60);
await p.evaluate(()=>ev('final','Where is the station?'));await wait(400);
assert.match(await p.textContent('#live .t'),/翻譯失敗/);
await p.evaluate(()=>{NET='ok'});await p.click('#live .t');await wait(300);
assert.equal(await p.textContent('#live .t'),'車站在哪裡？');
await p.screenshot({path:'build/5-live-dark.png'});
await p.evaluate(()=>ev('err',12));await wait(400);
assert.deepEqual((await log(p,'listen')).at(-1),['listen','en-US',false],'套件不行要換線上辨識');
await p.evaluate(()=>ev('err',12));await wait(50);
assert.match(await p.textContent('#toast'),/不支援/);assert.equal(await p.evaluate(()=>view),'set');assert.equal(await p.evaluate(()=>L.on),false);
assert.deepEqual(p.errors,[]);

// 7. 鍵盤打開時的矮畫面；備援分段不掉字
p=await open('light',430);await p.fill('#q','Where is the station?');await wait(600);await p.screenshot({path:'build/6-keyboard.png'});
const long='這是一段很長的文字，沒有句號'.repeat(30)+'。\n最後一句。';
const parts=await p.evaluate(s=>chunks(s),long);
assert.equal(parts.join(''),long);assert.ok(parts.every(x=>Buffer.byteLength(x)<=500));
assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));

// 字體大小：會變大、到頂會停、重開還記得、窄螢幕標題列不爆版
p=await open();
const fs0=()=>p.evaluate(()=>Math.round(parseFloat(getComputedStyle($('q')).fontSize)*$('q').currentCSSZoom*10)/10); // 實際看到的大小
assert.equal(await fs0(),22);await p.click('#bigger');assert.equal(await fs0(),25.3);
for(let i=0;i<4;i++)await p.click('#bigger');
assert.equal(await fs0(),44);assert.equal(await p.isDisabled('#bigger'),true);
await p.reload();assert.equal(await fs0(),44);
await p.fill('#q','Good morning everyone, welcome to the tour.');await pick(p,'to','zh-TW');await wait(600);
await p.setViewportSize({width:360,height:740});await p.screenshot({path:'build/13-big.png'});
assert.ok(await p.evaluate(()=>{const h=$('head');return h.scrollWidth<=h.clientWidth&&document.documentElement.scrollWidth<=innerWidth}),'標題列超出螢幕');
await p.click('#start');await wait(60);await p.evaluate(()=>ev('final','Good morning everyone, welcome to the tour.'));await wait(300);
await p.screenshot({path:'build/14-big-live.png'});
while(!await p.isDisabled('#smaller'))await p.click('#smaller');
assert.equal(await p.evaluate(()=>S.size),.8);assert.deepEqual(p.errors,[]);

// 配色：八種都套得上、文字對比夠、狀態列同色、重開還在、深色可以手動開
p=await open();await p.click('#openSet');await wait(100);await sec(p,'look');
const css=(s,k='backgroundColor')=>p.evaluate(([s,k])=>getComputedStyle(document.querySelector(s))[k],[s,k]);
const lum=c=>{const v=c.match(/\d+/g).slice(0,3).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return .2126*v[0]+.7152*v[1]+.0722*v[2]};
const contrast=(a,b)=>{const [x,y]=[lum(a),lum(b)].sort((m,n)=>n-m);return (x+.05)/(y+.05)};
assert.equal(await p.locator('#looks button').count(),8);
for(const mode of ['淺色','深色'])for(let i=0;i<8;i++){
  await p.locator('#modes button',{hasText:mode}).click();await p.locator('#looks button').nth(i).click();
  assert.ok(contrast('rgb(255,255,255)',await css('.sign'))>=4.5&&contrast('rgb(20,24,29)',await css('.tiles svg'))>=4.5,'對比不足：'+i);
  for(const bg of [await css('body'),await css('#src'),])for(const fg of [await css('#src .row','color'),await css('#openCap svg','color'),await css('body','color')])assert.ok(contrast(fg,bg)>=4.5,'文字對比不足：'+mode+i+' '+fg+' '+bg);
  if(i===4)await p.screenshot({path:`build/15-look-${mode==='淺色'?'light':'dark'}.png`});
}
await p.locator('#looks button',{hasText:'森林綠'}).click();const argb=async()=>{const [r,g,b]=(await css('body')).match(/\d+/g).map(Number);return (255<<24|r<<16|g<<8|b)|0};
assert.ok(lum(await css('body'))<.02);assert.deepEqual((await log(p,'tint')).at(-1),['tint',await argb(),false]);
await p.reload();assert.equal(await css('.sign'),'rgb(8, 90, 48)');
await p.click('#start');await wait(60);assert.deepEqual((await log(p,'tint')).at(-1),['tint',(0xff085a30)|0,false]);
await p.evaluate(()=>ev('final','Good morning everyone, welcome to the tour.'));await wait(300);await p.screenshot({path:'build/16-green-live.png'});
await p.evaluate(()=>back());await p.click('#openSet');await sec(p,'look');await p.locator('#modes button',{hasText:'淺色'}).click();
assert.ok(lum(await css('body'))>.8);assert.deepEqual((await log(p,'tint')).at(-1),['tint',await argb(),true]);
await p.locator('#looks button',{hasText:'湖水青'}).click();await p.evaluate(()=>{back();back()});await p.fill('#q','Good morning everyone');await pick(p,'to','zh-TW');await wait(600);
await p.screenshot({path:'build/17-teal.png'});assert.deepEqual(p.errors,[]);

// 8. 語音翻譯：說一句，翻完唸出來，不會一直聽
p=await open();
await pick(p,'to','ja');await p.click('#voice');await wait(60);
assert.deepEqual((await log(p,'listen')).at(-1),['listen','zh-TW',false]);
assert.match(await p.getAttribute('#q','placeholder'),/請說 繁體中文/);
await p.evaluate(()=>{ev('partial','請問附近');ev('level',.7)});await wait(50);
await p.screenshot({path:'build/7-voice.png'});
await p.evaluate(()=>ev('final','請問附近有便利商店嗎？'));await wait(200);
assert.deepEqual((await log(p,'speak')).at(-1),['speak','すみません、この近くにコンビニはありますか？','ja-JP',1]);
assert.equal((await log(p,'listen')).length,1);assert.equal(await p.evaluate(()=>V.on),false);
await p.click('#voice');await wait(60);await p.evaluate(()=>ev('err',7));await wait(50);
assert.match(await p.textContent('#toast'),/沒有聽到/);
await p.click('#voice');await wait(60);assert.equal(await p.evaluate(()=>back()),true);assert.equal(await p.evaluate(()=>V.on),false);

// 9. 拍照翻譯：真的跑模型認字，譯文蓋回圖上，可看原圖、改語言、存紀錄
await pick(p,'to','zh-TW');await p.click('#takePhoto');
await p.waitForFunction(()=>P.blocks.length&&P.blocks[0].t,null,{timeout:60000});
const got=await p.evaluate(()=>P.blocks.map(b=>[b.text,b.t]));
for(const s of ['本日のおすすめ','唐揚げ定食','営業中','1,080円','アレルギーをお持ちのお客様は、ご注文の前にスタッフまでお申し付けください。','Last order is 21:30. Please pay at the counter on your way out.'])
  assert.ok(got.some(g=>g[0]===s),'沒認到：'+s);
assert.ok(got.some(g=>g[1]==='有過敏的客人，請在點餐前告知店員。'));
await wait(100);await p.screenshot({path:'build/8-photo.png'});
await p.click('#picCopy');assert.match((await log(p,'copy')).at(-1)[1],/炸雞定食[\s\S]*營業中/);await p.click('#picShare');{const j=Buffer.from((await log(p,'shareImage')).at(-1)[1],'base64');assert.ok(j[0]===0xff&&j[1]===0xd8&&j.length>50000,'要分享翻好的 JPG')}
await p.locator('#shot').evaluate(e=>e.scrollTop=e.scrollHeight*.55);await p.screenshot({path:'build/9-photo-list.png'});
await p.click('#flip');assert.equal(await p.textContent('#flip'),'看譯文');
await p.evaluate(()=>{NET='down'});await pick(p,'to','en');await wait(400);
assert.match(await p.textContent('#picMsg'),/重試/);
await p.evaluate(()=>{NET='ok'});await p.click('#picMsg');await wait(300);assert.equal(await p.isHidden('#picMsg'),true);
await p.evaluate(()=>back());await p.click('#openHist');await p.locator('#hist .open').first().click();
// 紀錄裡的照片可以再打開：重新認字、蓋上譯文，換語言還是同一筆；沒網路也看得到之前翻好的
const drawn=()=>p.waitForFunction(()=>P.rec&&P.blocks.length&&P.blocks[0].t&&!$('picActs').hidden,null,{timeout:60000});await drawn();
assert.equal(await p.locator('#picList article').count(),got.length);assert.equal(await p.isVisible('#pic'),true);
{const kept=(await log(p,'keepPhoto'))[0];assert.match(kept[1],/^\d{13}$/);assert.equal(await p.evaluate(()=>String(H.find(r=>r.k==='photo').id)),kept[1]);
const n=await p.evaluate(()=>H.length);assert.equal((await log(p,'keepPhoto')).length,1,'打開舊照片不用再存一次');await pick(p,'to','zh-TW');await p.waitForFunction(()=>P.blocks[0].t==='今日推薦');await wait(200);assert.deepEqual(await p.evaluate(()=>[H.length,H.find(r=>r.k==='photo').to]),[n,'zh-TW']);
await p.evaluate(()=>{back();NET='down';googleDownUntil=0;memo.clear()});await p.click('#openHist');await p.locator('#hist .open',{hasText:'拍照'}).first().click();await drawn();await wait(300);assert.equal(await p.isHidden('#picMsg'),true);assert.equal((await p.textContent('#picList')).split('980円').length,3);assert.ok(!/NT\$[^）]*）（約/.test(await p.textContent('#picList')),'台幣不能標兩次');
await p.evaluate(()=>{back();NET='ok';googleDownUntil=0;H.find(r=>r.k==='photo').id=1});p.gone=true;await p.click('#openHist');await p.locator('#hist .open',{hasText:'拍照'}).first().click();await wait(300);assert.match(await p.textContent('#picMsg'),/照片已經不在/);assert.equal(await p.locator('#picList article').count(),got.length);p.gone=false;await p.evaluate(()=>back());
await p.click('#openHist');await p.locator('#hist .item',{hasText:'拍照'}).first().locator('button').last().click();assert.deepEqual((await log(p,'keepPhoto')).at(-1),['keepPhoto','','']);await p.evaluate(()=>back());
await p.evaluate(()=>{S.keepPic=false});await p.click('#takePhoto');await p.waitForFunction(()=>P.rec);assert.equal((await log(p,'keepPhoto')).filter(x=>x[1]).length,1,'關掉就不留照片');assert.equal(await p.evaluate(()=>P.rec.id),undefined);await p.evaluate(()=>{S.keepPic=true;back()})}

// 10. 設定：權限檢查、語音套件下載
await p.click('#openSet');await wait(200);
await sec(p,'packs');
const row=n=>p.locator('.pk',{hasText:n});
assert.match(await row('英文').textContent(),/已安裝已安裝/);assert.match(await row('韓文').textContent(),/只能連網/);
await p.screenshot({path:'build/10-set.png'});
await row('日文').locator('button').first().click();
assert.deepEqual((await log(p,'getPack')).at(-1),['getPack','ja-JP']);
await p.evaluate(()=>ev('pack',{tag:'ja-JP',state:'progress',pct:42}));assert.match(await row('日文').textContent(),/42%/);
await p.evaluate(()=>{ASR={installed:['en-US','ja-JP'],pending:[],supported:[],online:[]};ev('pack',{tag:'ja-JP',state:'done',pct:100})});await wait(100);
assert.match(await row('日文').textContent(),/已安裝/);
// 「唸」也是按了直接下載，不跳去別的畫面；裝好會自己變成已安裝
await row('日文').locator('button').click();
assert.deepEqual((await log(p,'getVoice')).at(-1),['getVoice','ja-jp-x-a-local']);assert.equal((await log(p,'voiceList')).length,0);
assert.match(await row('日文').textContent(),/已安裝下載中…/);await p.screenshot({path:'build/12-download.png'});
await p.evaluate(()=>{VOICES=[['ja-JP',true,false,'ja-jp-x-a-local'],['fr-FR',false,true,'fr-fr-x-a-local']]});await wait(3400);
assert.match(await row('日文').textContent(),/已安裝已安裝/);assert.match(await p.textContent('#toast'),/日文.*下載完成/);
// 服務不回報進度：靠定時查詢；兩分鐘沒好就把按鈕還回來
await p.evaluate(()=>{ASR={installed:[],pending:[],supported:['fr-FR'],online:[]};N.packs()});await wait(100);
await row('法文').locator('button').first().click();await p.evaluate(()=>ev('pack',{tag:'fr-FR',state:'scheduled',pct:0}));
assert.match(await row('法文').textContent(),/下載中…/);
await p.evaluate(()=>{ASR.installed=['fr-FR'];N.packs()});await wait(100);assert.match(await row('法文').textContent(),/已安裝/);
await row('法文').locator('button').click();await p.evaluate(()=>{A.say.fr-=200000;N.packs()});await wait(100);
assert.match(await row('法文').textContent(),/開清單/);
await p.evaluate(()=>{CHECK={mic:false,recog:{label:'Google',pkg:'g',mic:false},tts:null};ASR={error:14};refresh()});await wait(200);
await p.evaluate(()=>back());assert.match(await p.locator('#blocks [data-b="check"]').textContent(),/3 項要處理/);await p.screenshot({path:'build/60-blocks-bad.png'});await sec(p,'check');
assert.equal(await p.locator('.chk.bad').count(),3);await p.screenshot({path:'build/11-set-bad.png',fullPage:true});
await p.locator('.chk.bad button').first().click();assert.equal((await log(p,'fixMic')).length,1);
// 繁簡和各種代碼寫法不能配錯
assert.deepEqual(await p.evaluate(()=>[matchTag('zh-TW',['cmn-Hans-CN','cmn-Hant-TW']),matchTag('zh-CN',['zh-TW']),matchTag('yue',['zh-HK']),matchTag('pt',['pt-PT','pt-BR']),matchTag('id',['in-ID']),matchTag('es',['es-US'])]),
  ['cmn-Hant-TW',null,'zh-HK','pt-BR','in-ID','es-US']);
assert.deepEqual(p.errors,[]);

// 11. 語言選單：100 種以上、中英文都能搜、最近用過排前面、選到一樣的會對調
p=await open();
assert.ok(await p.evaluate(()=>LANGS.length)>=100);
assert.equal(await p.evaluate(()=>new Set(LANGS.map(l=>l[0])).size===LANGS.length&&LANGS.every(l=>l.length===3&&l[0]&&l[1].includes(' ')||/中文|廣東/.test(l[1])||/世界語|拉丁/.test(l[1]))),true);
await p.click('#to');await p.fill('#find','荷蘭');assert.equal(await p.locator('#pickList button').count(),2); // 荷蘭文、南非荷蘭文
await p.fill('#find','thai');await p.screenshot({path:'build/20-pick.png'});await p.locator('#pickList button').first().click();
assert.match(await p.textContent('#to'),/泰文/);
await p.click('#to');await p.screenshot({path:'build/21-pick-all.png'});assert.match(await p.locator('#pickList button').first().textContent(),/泰文/);
await p.evaluate(()=>back());assert.equal(await p.evaluate(()=>view),'text');
await pick(p,'from','en');await pick(p,'to','en');assert.deepEqual(await p.evaluate(()=>[S.text.from,S.text.to]),['th','en']);

// 12. 雙人對話：各說各的，對面看到譯文並唸出來
await p.evaluate(()=>{S.talk={from:'zh-TW',to:'ja'}});await p.click('#openTalk');
await p.locator('#sideA .mic').click();await wait(60);assert.equal((await log(p,'listen')).at(-1)[1],'zh-TW');
await p.evaluate(()=>ev('final','請問附近有便利商店嗎？'));await wait(200);
assert.equal(await p.textContent('#sideB .t'),'すみません、この近くにコンビニはありますか？');assert.equal(await p.textContent('#sideA .t'),'請問附近有便利商店嗎？');
assert.deepEqual((await log(p,'speak')).at(-1),['speak','すみません、この近くにコンビニはありますか？','ja-JP',1]);
await p.screenshot({path:'build/22-talk.png'});
await p.locator('#sideB .mic').click();await wait(60);assert.equal((await log(p,'listen')).at(-1)[1],'ja-JP');
await p.evaluate(()=>{ev('partial','営業中');ev('err',7)});await wait(200);
assert.equal(await p.textContent('#sideA .t'),'營業中');assert.equal(await p.evaluate(()=>H[0].k==='talk'&&H[0].items.length),2);
await p.evaluate(()=>back());

// 13. 放大、收藏、常用句
await p.fill('#q','車站在哪裡？');await pick(p,'from','auto');await wait(600);
await p.click('#fav');await p.click('#enlarge');assert.equal(await p.textContent('#bigT'),'Where is the station?');
assert.ok(await p.evaluate(()=>{const b=$('bigBox');return b.scrollHeight<=b.clientHeight&&parseFloat($('bigT').style.fontSize)>50}),'放大要夠大又不超出');
await p.click('#bigFlip');await p.screenshot({path:'build/23-big.png'});assert.equal(await p.evaluate(()=>back()),true);assert.equal(await p.isHidden('#big'),true);
await p.click('#openPhr');assert.equal(await p.locator('#phrList article').count(),6);await p.screenshot({path:'build/24-phrase.png'});
await p.locator('#cats button',{hasText:'收藏'}).click();assert.equal(await p.locator('#phrList article').count(),1);
await p.locator('#cats button',{hasText:'過敏'}).click();
assert.match(await p.locator('#phrList article').first().textContent(),/花生.*ピーナッツアレルギー/);
await p.click('#phrTo');await p.fill('#find','泰文');await p.locator('#pickList button').first().click();await wait(300);
assert.match(await p.locator('#phrList article').first().textContent(),/\[我對花生過敏\]/);
await p.evaluate(()=>{NET='down'});await p.locator('#cats button',{hasText:'收藏'}).click();await p.locator('#cats button',{hasText:'過敏'}).click();
assert.match(await p.locator('#phrList article').first().textContent(),/\[我對花生過敏\]/,'翻過的常用句離線也要看得到');
await p.evaluate(()=>{NET='ok'});await p.evaluate(()=>back());
assert.ok(await p.evaluate(()=>PHRASES.every(c=>c[1].every(x=>x.length===5&&x.every(Boolean)))));

// 14. 從別的 App 選字進來、桌面捷徑
await p.evaluate(()=>ev('text','Good morning everyone'));await pick(p,'to','zh-TW');await wait(500);
assert.equal(await p.textContent('#t'),'大家早安');
await p.evaluate(()=>ev('go','talk'));assert.equal(await p.evaluate(()=>view),'talk');await p.evaluate(()=>back());

// 15. 紀錄搜尋、匯出、字幕視窗寫進來的紀錄
await wait(2100);await p.click('#openHist');const all=await p.locator('#hist .item').count();
await p.fill('#histFind','便利商店');assert.equal(await p.locator('#hist .item').count(),1);
await p.click('#export');const [,name,txt]=(await log(p,'save')).at(-1);assert.match(name,/^即時翻譯紀錄-\d{4}-\d\d-\d\d\.txt$/);assert.match(txt,/便利商店[\s\S]*コンビニ/);assert.ok(!txt.includes('Good morning'));
await p.screenshot({path:'build/25-search.png'});
await p.fill('#histFind','');await p.evaluate(()=>{const h=JSON.parse(localStorage.hist);h.unshift({k:'cap',from:'en',to:'zh-TW',at:Date.now(),items:[{s:'Hi',t:'嗨'}]});localStorage.hist=JSON.stringify(h);ev('resume')});
assert.equal(await p.locator('#hist .item').count(),all+1);await p.evaluate(()=>back());

// 16. 外幣換算
const money=(t,pl)=>p.evaluate(([t,pl])=>prices(t,pl).map(x=>x.cur+x.twd),[t,pl]);
await p.evaluate(()=>loadRate());
assert.deepEqual(await money('980円','ja'),['JPY200']);assert.deepEqual(await money('税込1,150円 / ¥2,000','ja'),['JPY234','JPY408']);
assert.deepEqual(await money('￥35','zh-CN'),['CNY173']);assert.deepEqual(await money('NT$300 100元','zh-TW'),[]);assert.deepEqual(await money('US$12.50 €8','en'),['USD413','EUR283']);
assert.deepEqual(await money('12,000원 2026年 10:30','ko'),['KRW297']);
await p.click('#takePhoto');await p.waitForFunction(()=>P.blocks.length&&P.blocks[0].t,null,{timeout:60000});await wait(100);
assert.equal(await p.evaluate(()=>P.blocks.find(b=>b.text==='980円').note),'NT$200');assert.match(await p.textContent('#rateNote'),/1 日圓 ≈ 0\.204 台幣/);
await p.screenshot({path:'build/26-price.png'});await p.evaluate(()=>back());

// 17. 懸浮翻譯和離線模型的管理
await p.click('#openScreen');await p.click('#floatActs button');assert.deepEqual((await log(p,'startOverlay')).at(-1),['startOverlay','screen']);
await p.screenshot({path:'build/27-float.png'});await p.evaluate(()=>{OVER='screen';ev('resume')});assert.match(await p.textContent('#floatActs'),/關閉螢幕翻譯/);
await p.evaluate(()=>{OVER='';back()});await p.click('#openCap');await p.locator('#floatActs button').first().click();
assert.equal((await log(p,'getModel')).at(-1)[1],'asr');await p.evaluate(()=>ev('model',{id:'asr',state:'progress',pct:40}));assert.match(await p.textContent('#floatActs'),/40%/);
await p.evaluate(()=>{HAVE=['asr/model.int8.onnx','asr/tokens.txt'];ev('model',{id:'asr',state:'done',pct:100});ev('models',HAVE)});
await p.screenshot({path:'build/28-cap.png'});await p.locator('#floatActs button',{hasText:'手機播放'}).click();await wait(60);assert.deepEqual((await log(p,'startOverlay')).at(-1),['startOverlay','caption']);
await p.locator('#floatActs button',{hasText:'麥克風'}).click();await wait(60);assert.deepEqual((await log(p,'startOverlay')).at(-1),['startOverlay','mic']);
await pick(p,'from','fr');assert.match(await p.textContent('#floatActs'),/下載多語言模型（879 MB），才聽得懂法文/);await pick(p,'from','uk');assert.match(await p.textContent('#floatModel'),/還聽不懂烏克蘭文，請用麥克風/);await p.evaluate(()=>back());
await p.click('#openSet');await wait(200);
await p.screenshot({path:'build/61-blocks.png'});assert.equal(await p.locator('#blocks button').count(),12);assert.ok(await p.evaluate(()=>$('blocks').scrollHeight<=$('blocks').clientHeight+1),'手機上 12 格要一頁看完');await sec(p,'offline');
const off=p.locator('#offs .off',{hasText:'日文'});assert.match(await off.textContent(),/209 MB（含中文）/);await off.locator('button').click();
const asked=(await log(p,'getModel')).slice(-4);assert.deepEqual(asked.map(a=>a[1]).sort(),['en-ja','en-zh','ja-en','zh-en']);
assert.match(asked[0][2],/^\[\["[^"]+","https:\/\/cdn\.jsdelivr\.net\/npm\/@langle\/mt-[a-z-]+@2026\.\d+\.0\/[^"]+",\d+,"[0-9a-f]{64}"\]/);
await p.evaluate(()=>{for(const i of ['ja-en','en-ja','zh-en','en-zh'])ev('model',{id:i,state:'progress',pct:50})});assert.match(await p.locator('#offs .off',{hasText:'韓文'}).textContent(),/MB（含中文）下載$/,'別的語言不能也顯示下載中');assert.match(await off.textContent(),/下載中 50%/);
await off.scrollIntoViewIfNeeded();await p.screenshot({path:'build/29-offline.png'});
await p.evaluate(()=>{HAVE=['ja-en','en-ja','zh-en','en-zh'].flatMap(p=>Object.values(MODELS[p].f).flat().map(f=>p+'/'+f[0]));for(const i of ['ja-en','en-ja','zh-en','en-zh'])ev('model',{id:i,state:'done',pct:100});ev('models',HAVE)});
assert.match(await off.textContent(),/已下載，10[45] MB刪除/);
// 更新
await sec(p,'about');assert.match(await p.textContent('#about'),/檢查更新/);await p.evaluate(()=>{REL={tag_name:'v9.0.1',assets:[{name:'LiveTranslate-chi828-v9.0.1.apk',browser_download_url:'https://x/a.apk'}]}});
await p.locator('#about button',{hasText:'開啟'}).click();assert.deepEqual((await log(p,'web')).at(-1),['web','https://github.com/4CHI828/LiveTranslate']);await p.locator('#about button',{hasText:'檢查更新'}).click();await wait(100);assert.match(await p.textContent('#about'),/更新到 9\.0\.1/);await p.evaluate(()=>back());assert.match(await p.locator('#blocks [data-b="about"]').textContent(),/有新版 9\.0\.1/);await p.evaluate(()=>back());
assert.equal(await p.isVisible('#upd'),true);await p.click('#upd');assert.deepEqual((await log(p,'update')).at(-1),['update','https://x/a.apk']);
await p.evaluate(()=>ev('update',[45e6,1e8]));assert.equal(await p.textContent('#upd'),'45%');await p.screenshot({path:'build/30-home.png'});
assert.deepEqual(await p.evaluate(()=>[newer('1.0.10','1.0.9'),newer('1.0.0','1.0.0'),newer('0.9.9','1.0.0')]),[true,false,false]);
assert.ok(await p.evaluate(()=>$('title').clientHeight<40),'標題不能折行');
await p.setViewportSize({width:360,height:740});assert.ok(await p.evaluate(()=>$('head').scrollWidth<=$('head').clientWidth&&$('title').scrollWidth<=$('title').clientWidth),'有更新字樣時標題列不能爆版');await p.screenshot({path:'build/31-home-small.png'});
assert.deepEqual(p.errors,[]);

// 18. 離線翻譯：斷網時用真的模型翻
if(MODEL_DIR){
  await p.evaluate(()=>{NET='down';googleDownUntil=0;S.offline=false});
  const T=(q,f,t)=>p.evaluate(async([q,f,t])=>(await translate(q,f,t)).t,[q,f,t]);
  const out=[await T('すみません、この近くにコンビニはありますか？','ja','zh-TW'),await T('請問附近有便利商店嗎？','zh-TW','en'),await T('Good morning everyone, welcome to the tour.\n\nThe bus leaves at half past nine.','en','zh-TW'),await T('次の電車は十時半に出発します。','auto','zh-TW'),await T('软件和鼠标','zh-CN','zh-TW')];
  console.log(out);
  assert.match(out[0],/附近.*便利.*？/);assert.match(out[1],/convenience store/i);assert.equal(out[2].split('\n').length,3);assert.ok(!/[这来欢门车]/.test(out.join('')),'要是繁體');
  assert.equal(await p.evaluate(()=>Offline.loaded.length),3);assert.equal(await p.evaluate(()=>Fx.worker),true,'要在背景執行緒跑');
  // 翻譯時畫面不能停：量畫面執行緒的最長停頓
  const gap=await p.evaluate(async()=>{let m=0,l=performance.now(),on=true;const f=()=>{const n=performance.now();m=Math.max(m,n-l);l=n;if(on)setTimeout(f,5)};f();for(let i=0;i<4;i++)await Offline.translate('The bus leaves at half past nine, so please be back on time. We will stop at the harbour for lunch.','en','zh-TW');on=false;return m});
  console.log('離線翻譯時畫面最長停頓',Math.round(gap),'毫秒');assert.ok(gap<120,'畫面卡住了');
  assert.deepEqual(p.errors,[]);
}

// 20. 說完的內容和最後一次即時結果相同，也要朗讀和存檔
p=await open();await p.evaluate(()=>{S.auto=true});await p.click('#start');await wait(60);
await p.evaluate(()=>ev('partial','Where is the station?'));await wait(400);await p.evaluate(()=>ev('final','Where is the station?'));await wait(300);
assert.equal((await log(p,'speak')).length,1,'自動朗讀漏掉了');assert.equal(await p.evaluate(()=>H.length),1);await p.evaluate(()=>back());

// 21. 離線模型不中斷聽：不再每句重開；朗讀時暫停；對調重開；壞掉改用手機辨識
await p.evaluate(()=>{HAVE=['asr/model.int8.onnx','asr/tokens.txt'];ev('models',HAVE);S.auto=false;LOG.length=0});
await p.click('#start');await wait(80);assert.deepEqual((await log(p,'hearMic')).at(-1),['hearMic','asr/en']);assert.equal((await log(p,'listen')).length,0);
assert.match(await p.textContent('#live'),/正在準備/);await p.evaluate(()=>ev('cueState','on'));assert.match(await p.textContent('#live'),/請說話/);
await p.evaluate(()=>{ev('cue',{s:'Good morning everyone',last:false,lang:'en'})});await wait(200);
await p.evaluate(()=>{ev('cue',{s:'Good morning everyone, welcome to the tour.',last:true,lang:'en'});ev('cue',{s:'Where is the station?',last:true,lang:'en'})});await wait(300);
assert.equal(await p.locator('#live article').count(),2);assert.equal(await p.locator('#live .t').last().textContent(),'車站在哪裡？');assert.equal((await log(p,'hearMic')).length,1);
await p.locator('#live article button').first().click();await wait(50);assert.deepEqual((await log(p,'hearPause')).at(-1),['hearPause',true]);
await p.evaluate(()=>ev('spoken',null));await wait(250);assert.deepEqual((await log(p,'hearPause')).at(-1),['hearPause',false]);
await p.click('#swap');await wait(500);assert.deepEqual((await log(p,'hearMic')).at(-1),['hearMic','asr/zh']);
await p.evaluate(()=>ev('cue',{s:'请问附近有便利店吗',last:true,lang:'zh'}));await wait(200);assert.equal(await p.locator('#live .s').last().textContent(),'請問附近有便利店嗎','要轉成繁體');
await p.evaluate(()=>ev('cueErr','x'));await wait(100);assert.equal((await log(p,'listen')).at(-1)[1],'zh-TW');
await p.click('#stop');await p.evaluate(()=>back());

// 22. 對話免按：自動分辨誰在說
await p.evaluate(()=>{S.talk={from:'zh-TW',to:'ja'};LOG.length=0});await p.click('#openTalk');await p.click('#free');await wait(300);
assert.deepEqual((await log(p,'hearMic')).at(-1),['hearMic','asr/auto']);await p.evaluate(()=>ev('cueState','on'));
await p.evaluate(()=>ev('cue',{s:'请问附近有便利商店吗？',last:true,lang:'zh'}));await wait(250);
assert.equal(await p.textContent('#sideA .t'),'請問附近有便利商店嗎？');assert.equal(await p.textContent('#sideB .t'),'すみません、この近くにコンビニはありますか？');
assert.deepEqual((await log(p,'hearPause')).at(-1),['hearPause',true]);await p.evaluate(()=>ev('spoken',null));assert.deepEqual((await log(p,'hearPause')).at(-1),['hearPause',false]);
await p.evaluate(()=>ev('cue',{s:'営業中',last:true,lang:'ja'}));await wait(250);assert.equal(await p.textContent('#sideA .t'),'營業中');
await p.evaluate(()=>ev('cue',{s:'Yeah.',last:true,lang:'en'}));await wait(100);assert.equal(await p.textContent('#sideA .t'),'營業中','不是這兩種語言要忽略');
await p.screenshot({path:'build/40-free.png'});await p.click('#free');assert.equal((await log(p,'hearDrop')).length,1);
await p.evaluate(()=>{S.talk.to='fr'});await p.click('#free');await wait(50);assert.match(await p.textContent('#toast'),/下載多語言模型，才聽得懂法文/);assert.equal(await p.isVisible('#earsRow'),true);await p.evaluate(()=>{while(view!=='text')back()});

// 23. 固定譯名：先換再翻、翻回來反過來用、英文只認整個字
await p.evaluate(()=>{G=[{s:'station',t:'車站大廳',to:'zh-TW'},{s:'奇奇828',t:'Chichi828',to:'en'}]});
assert.deepEqual(await p.evaluate(()=>[useTerms('the station, stations','en','zh-TW').q,useTerms('我是奇奇828','zh-TW','en').q,useTerms('I am Chichi828','en','zh-TW').q,useTerms('我是奇奇828','zh-TW','ja').q]),['the 車站大廳, stations','我是Chichi828','I am 奇奇828','我是奇奇828']);
await p.evaluate(()=>{G=[];save('gloss',G)});await p.click('#openSet');await wait(200);await sec(p,'gloss');
await p.fill('#gs','奇奇828');await p.fill('#gt','Chichi828');await p.click('#gl');await p.locator('#pickList button',{hasText:'English'}).first().click();
assert.equal(await p.inputValue('#gs'),'奇奇828','選語言不能清掉打好的字');assert.equal(await p.textContent('#title'),'固定譯名');await p.locator('#glossForm .act').click();
assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.gloss)),[{s:'奇奇828',t:'Chichi828',to:'en'}]);await p.screenshot({path:'build/41-gloss.png'});await p.evaluate(()=>back());

// 24. 朗讀速度、官方翻譯服務
await p.click('#blocks [data-b="rate"]');await p.locator('#rates button',{hasText:'稍慢'}).click();assert.equal((await log(p,'speak')).at(-1)[3],.8);
await sec(p,'engine');await p.locator('#engines button',{hasText:'DeepL'}).click();await p.fill('#key','abc:fx');await p.click('#keySave');await wait(150);
assert.match(await p.textContent('#toast'),/可以用了：你好 → DL:/);assert.equal(await p.inputValue('#key'),'');assert.ok(!(await p.evaluate(()=>JSON.stringify(localStorage))).includes('abc:fx'),'金鑰不能存在網頁裡');
await p.locator('#engines').scrollIntoViewIfNeeded();await p.screenshot({path:'build/42-engine.png'});
assert.equal(await p.evaluate(async()=>(await translate('Good morning everyone\n\nWhere is the station?','en','zh-TW')).t),'DL:大家早安\n\nDL:車站在哪裡？');
assert.deepEqual(JSON.parse((await log(p,'api')).at(-1)[3]),{text:['Good morning everyone','Where is the station?'],target_lang:'ZH-HANT',source_lang:'EN'});
assert.equal(await p.evaluate(async()=>(await translate('Where is the station?','en','zh-TW',true)).t),'車站在哪裡？','還沒說完的句子不用付費服務');
await p.evaluate(()=>{APIERR=456});assert.equal(await p.evaluate(async()=>(await translate('Where is the station?','en','zh-TW')).t),'車站在哪裡？');assert.match(await p.textContent('#toast'),/額度用完/);
let apis=(await log(p,'api')).length;await p.evaluate(()=>translate('Where is','en','zh-TW'));assert.equal((await log(p,'api')).length,apis,'額度用完後先不要再試');
await p.evaluate(()=>{APIERR=0;S.engine='google';paid.until=0});assert.equal(await p.evaluate(async()=>(await translate('Where is the station?','auto','zh-TW')).t),'GC:車站在哪裡？');
// 連續翻譯：說的時候用免費的，說完用官方的
await p.evaluate(()=>{back();back();HAVE=[];ev('models',[])});await p.click('#start');await wait(60);await p.evaluate(()=>{S.live={from:'en',to:'zh-TW'};ev('partial','Good morning everyone')});await wait(300);
assert.equal(await p.locator('#live .t').last().textContent(),'大家早安');await p.evaluate(()=>ev('final','Good morning everyone'));await wait(300);assert.equal(await p.locator('#live .t').last().textContent(),'GC:大家早安');
await p.evaluate(()=>{back();S.engine='free'});

// 25. 備份還原：合併不蓋掉、壞檔擋下
await p.click('#openSet');await wait(150);await sec(p,'backup');await p.click('#backup');const bk=(await log(p,'save')).at(-1);assert.match(bk[1],/^即時翻譯備份-.*\.json$/);const old=await p.evaluate(()=>H.length);assert.ok(old>0);
await p.evaluate(()=>{H=[{k:'text',from:'en',to:'zh-TW',at:5,items:[{s:'x',t:'y'}]}];keep();F=[];G=[];save('gloss',G);S.look='green'});
await p.evaluate(t=>ev('restore',t),bk[2]);assert.equal(await p.evaluate(()=>H.length),old+1);assert.equal(await p.evaluate(()=>G.length),1);assert.match(await p.textContent('#toast'),new RegExp('多了 '+old+' 筆'));
await p.evaluate(t=>ev('restore',t),bk[2]);assert.equal(await p.evaluate(()=>H.length),old+1,'還原兩次不能重複');
for(const bad of ['','{}','[1]','{"app":"livetranslate","data":{"hist":[{"items":5}],"set":{"text":3}}}'])await p.evaluate(t=>ev('restore',t),bad);
assert.equal(await p.evaluate(()=>H.length),old+1);assert.equal(await p.evaluate(()=>typeof S.text),'object');

// 26. 運作紀錄、快速跳轉
await sec(p,'about');await wait(50);await p.screenshot({path:'build/43-about.png'});await sec(p,'log');
assert.match(await p.textContent('#logText'),/Xiaomi 測試機[\s\S]*測試/);await p.click('#logCopy');assert.ok(!(await log(p,'copy')).at(-1)[1].includes('Good morning'),'紀錄不能有翻譯內容');await p.screenshot({path:'build/44-log.png'});
await p.evaluate(()=>{back();back()});assert.equal(await p.evaluate(()=>view),'text');

// 27. 照片：兩指縮放、點兩下、返回；韓文要先下載模型，下載好自動認
await pick(p,'from','auto');await pick(p,'to','zh-TW');await p.click('#takePhoto');await p.waitForFunction(()=>P.blocks.length&&P.blocks[0].t,null,{timeout:60000});await p.click('#pic');
const scale=()=>p.evaluate(()=>+/scale\(([\d.]+)/.exec($('zoomPic').style.transform)[1]);const z0=await scale();
await p.evaluate(()=>{const z=$('zoom'),e=(t,i,x,y)=>z.dispatchEvent(new PointerEvent(t,{pointerId:i,clientX:x,clientY:y,bubbles:true}));z.setPointerCapture=()=>{};e('pointerdown',1,150,300);e('pointerdown',2,250,300);e('pointermove',1,100,300);e('pointermove',2,300,300);e('pointerup',1,100,300);e('pointerup',2,300,300)});
assert.ok(Math.abs(await scale()/z0-2)<.05,'兩指拉開一倍要放大一倍');await p.screenshot({path:'build/45-zoom.png'});assert.equal(await p.evaluate(()=>back()),true);assert.equal(await p.isHidden('#zoom'),true);
await pick(p,'from','ko');await p.click('#shoot');await p.waitForFunction(()=>/韓文認字模型/.test($('picMsg').textContent));await p.click('#picMsg');
const ko=(await log(p,'getModel')).at(-1);assert.equal(ko[1],'ocr-ko');assert.match(ko[2],/modelscope\.cn.*korean_PP-OCRv5_rec_mobile\.onnx",0,"cd6e2ea5/);
await p.evaluate(()=>ev('model',{id:'ocr-ko',state:'progress',pct:30}));assert.match(await p.textContent('#picMsg'),/30%/);
await p.evaluate(()=>{HAVE=['ocr-ko/rec.onnx'];ev('model',{id:'ocr-ko',state:'done',pct:100});ev('models',HAVE)});
await p.waitForFunction(()=>/失敗/.test($('picMsg').textContent)||P.blocks.length,null,{timeout:60000}); // 測試用的是別的模型，字表對不上要擋下來，不能亂認
assert.match(await p.textContent('#picMsg'),/認字失敗/);
for(const [k,n] of [['ko',11947],['th',526],['cy',852],['el',356],['ta',515],['te',542]])assert.equal(fs.readFileSync(new URL('assets/ocr/dict-'+k+'.txt',import.meta.url),'utf8').replace(/\n$/,'').split('\n').length+2,n,k+' 字表行數');
assert.deepEqual(p.errors,[]);

// 28. 平板：字預設放大、橫放左右並排、照片整張看得到、按鈕一列、不超出畫面
for(const [w,h] of [[1340,893],[893,1340],[1524,1016]]){
  p=await open('light',h);await p.setViewportSize({width:w,height:h});await p.reload();const wide=w>h;
  assert.equal(await p.evaluate(()=>S.size),1.3);assert.equal(new Set(await p.locator('.tiles button').evaluateAll(b=>b.map(x=>Math.round(x.getBoundingClientRect().top)))).size,1,'按鈕要排成一列');
  await pick(p,'to','ja');await p.fill('#q','請問附近有便利商店嗎？');await wait(600);await p.screenshot({path:`build/50-tab-${w}-1.png`});
  const box=s=>p.evaluate(s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]},s),a=await box('#src'),b=await box('#out');
  assert.ok(wide?a[2]<=b[0]+20&&Math.abs(a[1]-b[1])<20:a[3]<=b[1]+20);
  await pick(p,'to','zh-TW');await p.click('#takePhoto');await p.waitForFunction(()=>P.blocks.length&&P.blocks[0].t,null,{timeout:60000});await wait(150);await p.screenshot({path:`build/50-tab-${w}-2.png`});
  if(wide){const c=await box('#pic'),l=await box('#picList');assert.ok(c[3]<=h&&c[2]<=l[0]+2,'照片要整張在左邊');assert.ok(await p.evaluate(()=>$('picList').scrollHeight>$('picList').clientHeight));assert.equal(await p.evaluate(()=>$('picList').scrollTop),0,'清單要從第一句開始')}
  await p.click('#pic');assert.equal(await p.isVisible('#zoom'),true);assert.match(await p.textContent('#zoomInfo'),/點照片上的字/);
  {const at=i=>p.evaluate(i=>{const b=P.blocks[i],m=new DOMMatrix(getComputedStyle($('zoomPic')).transform);return [b.cx*m.a+m.e,b.cy*m.a+m.f]},i),n=await p.evaluate(()=>P.items.findIndex(i=>i.s.includes('唐揚')));
   await p.mouse.click(...await at(n));await wait(60);assert.match(await p.textContent('#zoomInfo'),/唐揚げ定食炸雞定食/);await p.screenshot({path:`build/98-tap-${w}.png`});await p.click('#ziSay');assert.deepEqual((await log(p,'speak')).at(-1).slice(1,3),['炸雞定食','zh-TW']);await p.click('#ziOrig');assert.deepEqual((await log(p,'speak')).at(-1).slice(1,3),['唐揚げ定食','ja-JP']);await p.click('#ziCopy');assert.equal((await log(p,'copy')).at(-1)[1],'唐揚げ定食\n炸雞定食');
   await p.click('#ziMap');assert.deepEqual((await log(p,'map')).at(-1),['map','唐揚げ定食']);await p.click('#ziBig');assert.equal(await p.textContent('#bigT'),'炸雞定食');await p.evaluate(()=>back());await wait(400);await p.mouse.click(5,300);await wait(60);assert.equal(await p.isVisible('#zoomInfo'),false,'點空白處收起來')}
  await p.evaluate(()=>{back();back()});
  await p.click('#openSet');await wait(150);await p.screenshot({path:`build/50-tab-${w}-3.png`});if(wide){assert.equal(await p.isVisible('#blocks')&&await p.isVisible('#checks'),true,'橫放時左邊區塊右邊內容');await sec(p,'offline');assert.equal(await p.isVisible('#offs'),true);await p.screenshot({path:`build/50-tab-${w}-4.png`})}else{assert.equal(await p.isVisible('#checks'),false)}await sec(p,'check');assert.ok((await box('#checks'))[2]-(await box('#checks'))[0]<=862);
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.evaluate(()=>{while(back());});
  await p.click('#smaller');await p.reload();assert.equal(await p.evaluate(()=>S.size),1.15,'自己調過就不要再改');assert.deepEqual(p.errors,[]);
}
// 只下載一半的離線語言要看得出來（使用者的平板上韓文就是這樣）
p=await open('light',800,'index.html',"window.HAVE=null");await p.evaluate(()=>{HAVE=['en-ja','en-zh','ja-en','ko-en','zh-en'].flatMap(p=>Object.values(MODELS[p].f).flat().map(f=>p+'/'+f[0]));ev('models',HAVE)});
await p.click('#openSet');await wait(200);assert.match(await p.locator('#blocks [data-b="offline"]').textContent(),/已下載 2 種/);await sec(p,'offline');assert.match(await p.locator('#offs .off',{hasText:'韓文'}).textContent(),/只下載了一半，還差 52 MB/);assert.match(await p.locator('#offs .off',{hasText:'日文'}).textContent(),/已下載/);

// 19. 懸浮視窗：螢幕翻譯
p=await open('light',800,'overlay.html#screen');await wait(1500);
await p.evaluate(()=>ev('shot'));await p.waitForFunction(()=>P.blocks.length,null,{timeout:60000});await wait(100);
assert.equal(await p.isHidden('#msg'),true);await p.screenshot({path:'build/32-ov-screen.png'});
await p.click('#flip');assert.equal(await p.textContent('#flip'),'看譯文');await p.click('#close');assert.equal((await log(p,'close')).length,1);assert.deepEqual(p.errors,[]);
// 內部聲音字幕：邊講邊翻、講完換句、存紀錄、簡體轉繁體
p=await open('light',190,'overlay.html#caption',"window.HAVE=['asr/model.int8.onnx','asr/tokens.txt']");await wait(300);
assert.deepEqual((await log(p,'hear')).at(-1),['hear','asr/en']);
await p.evaluate(()=>{ev('cueState','on');ev('cue',{s:'Good morning everyone',last:false})});await wait(200);assert.equal(await p.textContent('#cap .t'),'大家早安');
await p.evaluate(()=>ev('cue',{s:'Good morning everyone, welcome to the tour.',last:true}));await wait(300);
await p.evaluate(()=>ev('cue',{s:'Where is the station?',last:true}));await wait(300);
assert.equal(await p.locator('#cap div').count(),2);await p.screenshot({path:'build/33-ov-cap.png'});
assert.equal(await p.evaluate(()=>JSON.parse(localStorage.hist)[0].items.length),2);
const c0=await p.evaluate(()=>parseFloat(getComputedStyle(document.querySelector('#cap .t')).fontSize));await p.evaluate(()=>ev('size',1));assert.ok(await p.evaluate(()=>parseFloat(getComputedStyle(document.querySelector('#cap .t')).fontSize))>c0,'字幕要能放大');
await p.evaluate(()=>ev('cueState','silent'));assert.match(await p.textContent('#cap'),/改用麥克風/);assert.deepEqual(p.errors,[]);
p=await open('light',190,'overlay.html#mic');await wait(900);let m0=(await log(p,'listen')).length;assert.ok(m0>=1);
await p.evaluate(()=>{ev('partial','Good morning');ev('final','Good morning everyone')});await wait(300);assert.equal((await log(p,'listen')).length,m0+1);assert.equal(await p.textContent('#cap .t'),'大家早安');
await p.evaluate(()=>ev('err',9));assert.match(await p.textContent('#cap'),/權限/);assert.deepEqual(p.errors,[]);
// 手機橫放：八個按鈕都看得到，原文、譯文、按鈕不重疊
p=await open();await p.fill('#q','Where is the station?');await wait(700);
for(const [w,h] of [[800,360],[873,393]]){await p.setViewportSize({width:w,height:h});await wait(60);await p.screenshot({path:`build/70-side-${w}.png`});
  assert.ok(await p.evaluate(()=>[...document.querySelectorAll('.tiles button')].every(b=>{const r=b.getBoundingClientRect();return r.bottom<=innerHeight&&r.top>=$('langs').getBoundingClientRect().bottom})),'橫放時按鈕被切掉 '+w);
  assert.ok(await p.evaluate(()=>{const r=s=>document.querySelector(s).getBoundingClientRect();return r('#src').right<=r('#out').left&&r('#out').right<=r('.tiles').left}));}
// 設定的功能區塊：小螢幕最長的狀態不超出、逐格打開只看到那一項、返回順序、轉向
p=await open('dark',640);await p.setViewportSize({width:360,height:640});await p.click('#openSet');await wait(200);
await p.evaluate(()=>{U.url='x';U.ver='10.10.10';D.dl.asr={pct:100,phase:'down'};paid.why='x';S.engine='google';G=Array.from({length:120},()=>({s:'a',t:'b'}));drawBlocks()});
assert.ok(await p.evaluate(()=>[...document.querySelectorAll('#blocks button')].every(b=>b.scrollWidth<=b.clientWidth&&[...b.children].every(c=>c.getBoundingClientRect().right<=b.getBoundingClientRect().right))),'區塊文字不能超出');
await p.screenshot({path:'build/62-blocks-360.png'});await p.evaluate(()=>{G=[];paid.why='';S.engine='free';delete D.dl.asr});
for(const k of await p.evaluate(()=>BLOCKS.flatMap(g=>g[1]).map(b=>b[0]))){
  await sec(p,k);await wait(30);
  if(k==='log'){assert.equal(await p.textContent('#title'),'運作紀錄');await p.evaluate(()=>back());assert.equal(await p.isVisible('#blocks'),true,'紀錄返回要回到區塊');continue}
  assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('#setBox section')].filter(x=>x.offsetParent).map(x=>x.dataset.b)),[k]);
  assert.equal(await p.textContent('#title'),await p.evaluate(k=>blockOf(k)[1],k));
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&$('setBox').scrollWidth<=$('setBox').clientWidth),true,k+' 不能左右超出');
}
await p.evaluate(()=>back());assert.equal(await p.isVisible('#blocks'),true);await p.evaluate(()=>back());assert.equal(await p.isVisible('#setView'),false,'再返回要回首頁');assert.equal(await p.textContent('#title'),'翻譯');
// 麥克風權限錯誤要開到權限檢查；轉成橫放變左右並排，轉回來還在同一項
await p.evaluate(()=>openSet('check'));assert.equal(await p.isVisible('#checks'),true);
await p.setViewportSize({width:1340,height:893});await wait(100);assert.equal(await p.isVisible('#blocks')&&await p.isVisible('#checks'),true);
await p.setViewportSize({width:360,height:640});await wait(100);assert.equal(await p.isVisible('#blocks'),false);assert.equal(await p.isVisible('#checks'),true);
await p.evaluate(()=>{back();back()});

/* ---- 功能強化 ---- */
{
const typeIn=async(p,s,ms=700)=>{await p.fill('#q',s);await wait(ms)},txt=(p,s)=>p.textContent(s);
// 自動分方向：打中文翻成外文、打外文翻成中文，語言列顯示實際的方向
p=await open();await p.evaluate(()=>{S.recent=['ja','en'];S.phrase='ja'});await pick(p,'to','zh-TW');await typeIn(p,'Where is the station?');
assert.equal(await txt(p,'#t'),'車站在哪裡？');assert.equal(await txt(p,'#from'),'偵測：英文');assert.equal(await txt(p,'#to'),'繁體中文');
await p.evaluate(()=>S.recent=['zh-TW','ja','en']);await typeIn(p,'請問附近有便利商店嗎？');
assert.match(await txt(p,'#t'),/コンビニ/);assert.equal(await txt(p,'#from'),'偵測：繁體中文');assert.equal(await txt(p,'#to'),'日本語 日文');assert.equal(await p.evaluate(()=>S.text.to),'zh-TW','不能偷改使用者選的語言');
await p.click('#say');assert.deepEqual((await log(p,'speak')).at(-1).slice(2,3),['ja-JP']);
await wait(2100);assert.deepEqual(await p.evaluate(()=>[H[0].from,H[0].to]),['zh-TW','ja']);
await p.click('#swap');await wait(500);assert.deepEqual(await p.evaluate(()=>[S.text.from,S.text.to]),['ja','zh-TW']);assert.match(await p.inputValue('#q'),/コンビニ/);
await pick(p,'from','auto');await typeIn(p,'');assert.equal(await txt(p,'#from'),'自動偵測');assert.equal(await txt(p,'#to'),'繁體中文');
// 說中文按選語言後，不能還留著上一句的方向
await typeIn(p,'請問附近有便利商店嗎？');await pick(p,'to','en');assert.equal(await txt(p,'#to'),'English 英文');await wait(500);assert.equal(await p.evaluate(()=>result.to),'en');

// 單字查詢、確認意思、台幣、復原
p=await open();await pick(p,'from','en');await pick(p,'to','zh-TW');await typeIn(p,'station');
assert.match(await txt(p,'#dict'),/名詞車站、站、電台/);assert.match(await txt(p,'#dict'),/動詞駐紮/);await p.screenshot({path:'build/80-dict.png'});
await typeIn(p,'Where is the station?');assert.equal(await p.isVisible('#dict'),false);
await p.click('#verify');await wait(300);assert.equal(await txt(p,'#backT'),'翻回英文：Where is the station?');await p.screenshot({path:'build/81-verify.png'});
await typeIn(p,'It costs 20 dollars');assert.equal(await p.isVisible('#backT'),false);assert.equal(await txt(p,'#money'),'約 NT$'+Math.round(20/.030274));
await typeIn(p,'Good morning everyone');assert.equal(await p.isVisible('#money'),false);
await p.click('#clear');assert.equal(await p.inputValue('#q'),'');assert.equal(await txt(p,'#clear'),'復原');await p.click('#clear');assert.equal(await p.inputValue('#q'),'Good morning everyone');assert.equal(await txt(p,'#clear'),'清除');await wait(300);assert.equal(await txt(p,'#t'),'大家早安');

// 翻過的句子不再問網站；沒網路時從紀錄找回來
let n0=(await log(p,'google')).length;await typeIn(p,'Where is the station?');assert.equal((await log(p,'google')).length,n0,'同一句不用再問一次');assert.equal(await txt(p,'#t'),'車站在哪裡？');
await wait(2000);await p.reload();await p.evaluate(()=>{NET='down'});await typeIn(p,'Where is the station?');assert.equal(await txt(p,'#t'),'車站在哪裡？','沒網路也要找得到翻過的');
await typeIn(p,'Never seen before',1800); // 用備援時會等久一點才送
assert.match(await txt(p,'#t'),/翻不出來/);
await p.click('#openSet');await wait(300);assert.match(await txt(p,'#blocks [data-b="check"]'),/1 項要處理/,'檢查連線不能被快取騙過');

// 長文分段：超過 4,000 字每段都送到、換行不變；只改最後一段時不重翻前面
p=await open();await pick(p,'from','en');await pick(p,'to','zh-TW');
const long=Array.from({length:260},(_,i)=>'line '+i+' abcdefghijklmnopqrstuvwxyz').join('\n');await typeIn(p,long,1200);
let g=await log(p,'google');assert.ok(g.length>=2&&g.every(x=>x[1].length<=4000));assert.equal((await txt(p,'#t')).split('\n').length,260);assert.match(await txt(p,'#t'),/^\[line 0 [\s\S]*line 259 a.*\]$/);
n0=g.length;await typeIn(p,long+'!',1200);assert.equal((await log(p,'google')).length,n0+1);

// 紀錄：分類、最多 500 筆、空間滿了從最舊的丟
p=await open();await p.evaluate(()=>{H=[];for(let i=0;i<600;i++)H.push({k:i%3?'text':'live',from:'en',to:'zh-TW',at:Date.now()-i*6e4,items:[{s:'s'+i,t:'t'+i}]});keep()});assert.equal(await p.evaluate(()=>load('hist',[]).length),500);
await p.click('#openHist');assert.deepEqual(await p.locator('#histCats button').allTextContents(),['全部','文字','連續']);await p.locator('#histCats button',{hasText:'連續'}).click();await p.evaluate(()=>{while(histMore)histMore()});assert.equal(await p.locator('#hist .item').count(),167);await p.screenshot({path:'build/82-hist.png'});
await p.click('#export');assert.equal((await log(p,'save')).at(-1)[2].split('――――――――――').length,167,'匯出要跟著分類');
await p.evaluate(()=>{H=Array.from({length:500},(_,i)=>({k:'text',from:'en',to:'zh-TW',at:i,items:[{s:'x'.repeat(15000)+i,t:'y'}]}));keep()});
assert.deepEqual(await p.evaluate(()=>[load('hist',[])[0].at,load('hist',[]).length===H.length,H.length>100&&H.length<500]),[0,true,true]);

// 我的常用句：加入、換語言自動翻、刪除、沒網路也看得到、進備份
p=await open();await p.evaluate(()=>{S.phrase='fr'});await p.click('#openPhr');await p.locator('#cats button',{hasText:'我的'}).click();assert.match(await txt(p,'#phrList'),/常說的話/);
for(const s of ['我們有四個人','請問附近有便利商店嗎？']){await p.fill('#mineIn',s);await p.click('#mineForm button');await wait(250)}
assert.equal(await p.locator('#phrList article').count(),2);assert.match(await txt(p,'#phrList article:first-child'),/コンビニ/);await p.screenshot({path:'build/83-mine.png'});
await p.evaluate(()=>{NET='down'});await p.locator('#cats button',{hasText:'問候'}).click();assert.equal(await p.isVisible('#mineForm'),false);await p.locator('#cats button',{hasText:'我的'}).click();assert.match(await txt(p,'#phrList article:first-child'),/コンビニ/);
await p.locator('#phrList article').first().locator('button').last().click();assert.equal(await p.locator('#phrList article').count(),1);
await p.evaluate(()=>{$('backup').click()});const bk2=JSON.parse((await log(p,'save')).at(-1)[2]);assert.deepEqual(bk2.data.mine,['我們有四個人']);await p.evaluate(b=>{MY=['別的'];restore(b)},JSON.stringify(bk2));assert.deepEqual(await p.evaluate(()=>MY),['別的','我們有四個人']);

// 對話：前面說過的留著，台幣只在自己這邊
p=await open();await p.click('#openTalk');
for(const s of ['請問附近有便利商店嗎？','車站在哪裡？']){await p.locator('#sideA .mic').click();await wait(60);await p.evaluate(s=>ev('final',s),s);await wait(250)}
assert.equal(await p.locator('#sideA .old p').count(),1);assert.match(await txt(p,'#sideA .old'),/便利商店/);assert.match(await txt(p,'#sideB .old'),/コンビニ/);assert.equal(await txt(p,'#sideA .t'),'車站在哪裡？');
await p.locator('#sideB .mic').click();await wait(60);assert.equal(await p.locator('#sideA .old p').count(),2);assert.equal(await txt(p,'#sideA .t'),'');await p.evaluate(()=>ev('final','これは1,200円です'));await wait(400);
assert.match(await txt(p,'#sideA .money'),/約 NT\$245/);assert.equal(await p.isVisible('#sideB .money'),false);await p.screenshot({path:'build/84-talk.png'});
for(let i=0;i<14;i++){await p.locator('#sideA .mic').click();await wait(30);await p.evaluate(i=>ev('final','這是第 '+i+' 句比較長的對話內容'),i);await wait(90)}
assert.ok(await p.evaluate(()=>['sideA','sideB'].every(k=>{const s=document.querySelector('#'+k+' .say'),t=s.querySelector('.t').getBoundingClientRect(),b=s.getBoundingClientRect();return s.scrollHeight>s.clientHeight&&t.top>=b.top-1&&t.bottom<=b.bottom+1})),'最新一句要看得到');await p.screenshot({path:'build/85-talk-long.png'});

// 連續翻譯的台幣
p=await open();await p.evaluate(()=>Object.assign(S.live,{from:'ja',to:'zh-TW'}));await p.click('#start');await wait(60);await p.evaluate(()=>ev('final','全部で3,980円です'));await wait(400);assert.match(await txt(p,'#live .money'),/約 NT\$811/);

// 出國前一次準備好
p=await open();await p.click('#openSet');await wait(200);await sec(p,'offline');
assert.match(await txt(p,'#ready'),/下載後沒網路也能用日文/);assert.equal(await p.locator('#ready .chk').count(),6);await p.screenshot({path:'build/86-ready.png'});
await p.locator('#ready > .act').click();await wait(100);const got=(await log(p,'getModel')).map(x=>x[1]);assert.deepEqual(got.sort(),['asr','en-ja','en-zh','ja-en','zh-en']);assert.equal((await log(p,'getPack')).at(-1)[1],'ja-JP');assert.equal((await log(p,'getVoice')).at(-1)[1],'ja-jp-x-a-local');
assert.match(await txt(p,'#ready'),/下載中/);assert.equal(await p.locator('#ready > .act').count(),0,'都在下載就不用再按');
await p.evaluate(()=>{D.dl={};ASR={installed:['ja-JP'],pending:[],supported:[],online:[]};VOICES=[['ja-JP',true,false,'x']];ev('asr',ASR);ev('voices',VOICES);ev('models',['asr/model.int8.onnx','asr/tokens.txt',...['ja-en','en-ja','zh-en','en-zh'].flatMap(p=>Object.values(MODELS[p].f).flat().map(f=>p+'/'+f[0]))])});
assert.equal(await p.locator('#ready .chk.ok').count(),6);await p.locator('#ready').getByText('換語言').click();await p.fill('#find','泰文');await p.locator('#pickList button').first().click();
assert.match(await txt(p,'#ready'),/沒網路也能用泰文/);assert.match(await txt(p,'#ready'),/常用句還有 \d+ 句沒翻好/);await p.screenshot({path:'build/87-ready-th.png'});
await p.locator('#ready > .act').click();await wait(900);assert.match(await txt(p,'#ready'),/常用句都翻好了/);assert.deepEqual(p.errors,[]);
// 手機的語音辨識不能用：語音翻譯和對話自動改用離線語音模型
const NOPACK="window.ASR={error:14}";
p=await open('light',800,'index.html',NOPACK);await p.evaluate(()=>{HAVE=['asr/model.int8.onnx','asr/tokens.txt'];ev('models',HAVE);ev('asr',ASR)});await pick(p,'from','ja');await pick(p,'to','zh-TW');
await p.click('#voice');await wait(60);assert.equal((await log(p,'listen')).at(-1)[1],'ja-JP');await p.evaluate(()=>ev('err',12));await wait(60);
assert.deepEqual((await log(p,'hearMic')).at(-1),['hearMic','asr/ja']);assert.equal(await p.getAttribute('#q','placeholder'),'正在準備…');await p.evaluate(()=>{ev('cueState','load');ev('cueState','on')});assert.equal(await p.getAttribute('#q','placeholder'),'請說 日文…');
await p.evaluate(()=>{ev('level',.5);ev('cue',{s:'駅は',last:false})});assert.equal(await p.inputValue('#q'),'駅は');await p.evaluate(()=>ev('cue',{s:'本日のおすすめ',last:true}));await wait(300);
assert.equal(await txt(p,'#t'),'今日推薦');assert.equal(await p.evaluate(()=>V.on||E.on),false);assert.equal((await log(p,'hearDrop')).length,1);assert.deepEqual((await log(p,'speak')).at(-1).slice(1,3),['今日推薦','zh-TW']);
let ln=(await log(p,'listen')).length;await p.click('#voice');await wait(60);assert.equal((await log(p,'listen')).length,ln,'剛失敗過就直接用模型');assert.equal((await log(p,'hearMic')).length,2);await p.click('#voice');assert.equal(await p.evaluate(()=>E.on),false,'按停止要真的停');
await p.click('#voice');await wait(60);await p.evaluate(()=>ev('cueErr','壞了'));assert.match(await txt(p,'#toast'),/離線語音停止了/);assert.equal(await p.evaluate(()=>V.on||E.on),false);
await p.click('#voice');await wait(60);assert.equal((await log(p,'listen')).length,ln+1,'模型壞了要回到手機的辨識');await p.evaluate(()=>{ev('partial','本日の');ev('err',2)});await wait(300);assert.equal(await p.evaluate(()=>E.on),false,'聽到一半斷線照原本的收尾');await p.evaluate(()=>stopAll());
await p.click('#openTalk');await p.evaluate(()=>{E.until=0;S.talk.from='zh-TW';S.talk.to='ja'});await p.locator('#sideB .mic').click();await wait(60);await p.evaluate(()=>ev('err',13));await wait(60);assert.deepEqual((await log(p,'hearMic')).at(-1),['hearMic','asr/ja']);
await p.evaluate(()=>{ev('cueState','on');ev('cue',{s:'これは1,200円です',last:true,lang:'ja'})});await wait(400);assert.equal(await txt(p,'#sideB .t'),'これは1,200円です');assert.match(await txt(p,'#sideA .money'),/NT\$245/);assert.equal(await p.evaluate(()=>K.on===null&&!E.on),true);
// 不支援的語言照舊；沒下載模型時帶去下載；設定裡寫清楚
await p.evaluate(()=>{back();E.until=0});await pick(p,'from','th');await p.click('#voice');await wait(60);await p.evaluate(()=>ev('err',2));await wait(60);assert.equal(await p.evaluate(()=>E.on),false);await p.evaluate(()=>stopAll());
await p.evaluate(()=>openSet('packs'));await wait(150);assert.match(await txt(p,'#packs'),/自動改用離線語音模型/);assert.match(await txt(p,'#packs'),/日文用離線模型/);await p.screenshot({path:'build/90-nopack.png'});
await p.evaluate(()=>{HAVE=[];ev('models',[]);back();back()});await pick(p,'from','ja');await p.click('#voice');await wait(60);await p.evaluate(()=>ev('err',12));await wait(100);assert.match(await txt(p,'#toast'),/下載離線語音模型就可以/);assert.equal(await p.isVisible('#earsRow'),true);
await p.evaluate(()=>openSet('packs'));await wait(150);assert.match(await txt(p,'#packs'),/下載離線語音模型/);await p.screenshot({path:'build/91-nopack2.png'});await p.evaluate(()=>openSet('offline'));await wait(150);assert.match(await txt(p,'#ready'),/下載上面的模型就能用/);assert.deepEqual(p.errors,[]);

// A- A+ 調整整個畫面：按鈕、標題、設定都跟著變；每種螢幕、每種大小都不能超出或被切掉
{
  p=await open();const seen=s=>p.evaluate(s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.width,r.height]},s);
  const t0=(await seen('#title'))[1],b0=(await seen('#typing svg'))[1];await p.click('#bigger');assert.ok(Math.abs((await seen('#title'))[1]/t0-1.15)<.03,'標題要一起放大');assert.ok(Math.abs((await seen('#typing svg'))[1]/b0-1.15)<.03,'按鈕要一起放大');
  await p.click('#openSet');await wait(150);assert.equal(await p.isVisible('#bigger'),true,'設定頁也能調');const s0=(await seen('#blocks button'))[1];await p.click('#smaller');assert.ok((await seen('#blocks button'))[1]<s0*.95);
  await p.reload();assert.equal(await p.evaluate(()=>S.size),1);
  for(const [w,h] of [[360,640],[375,751],[393,800],[813,1169],[1169,813],[800,360]]){
    p=await open('light',h);await p.setViewportSize({width:w,height:h});await p.evaluate(()=>{H=[{k:'text',from:'en',to:'zh-TW',at:1,items:[{s:'a',t:'b'}]},{k:'live',from:'en',to:'zh-TW',at:1,items:[{s:'a',t:'b'}]}];keep();S.phrase='ja'});await p.fill('#q','Good morning everyone');await wait(600);
    while(!await p.isDisabled('#smaller'))await p.click('#smaller');let last=0;
    for(let i=0;;i++){
      const at=w+'×'+h+' 第 '+i+' 級',f=await p.evaluate(()=>parseFloat(getComputedStyle($('t')).fontSize)*$('t').currentCSSZoom),b=await p.evaluate(()=>$('typing').getBoundingClientRect().height);
      assert.ok(f>last,at+' 譯文要越來越大');last=f;
      const bad=async where=>{const x=await p.evaluate(()=>{const W=innerWidth+1,Hh=innerHeight+1,out=[];if(document.documentElement.scrollWidth>innerWidth)out.push('頁面');
        for(const e of document.querySelectorAll('header button,header h1,#langs button,.tiles button,.bar button,#blocks button,.freebar,.half .row button,#phrTop>*')){if(!e.offsetParent)continue;const r=e.getBoundingClientRect();if(r.left<-1||r.right>W||(!e.closest('#blocks')&&(r.top<-1||r.bottom>Hh))||e.scrollWidth>e.clientWidth+1)out.push(e.id||e.textContent)}
        const hs=[...document.querySelectorAll('header>*')].filter(e=>e.offsetParent).map(e=>e.getBoundingClientRect());for(let i=1;i<hs.length;i++)if(hs[i].left<hs[i-1].right-1.5)out.push('標題列重疊');
        const z=document.body.currentCSSZoom;for(const s of ['#src','#out']){const o=document.querySelector(s);if(!o.offsetParent)continue;const R=o.getBoundingClientRect();for(const e of o.querySelectorAll('.row button')){const r=e.getBoundingClientRect();if(r.height>50*z||r.right>R.right-4*z)out.push('按鈕折行或超出 '+e.textContent)}}
        if($('langs').offsetParent){const L=$('langs').getBoundingClientRect();for(const e of document.querySelectorAll('#langs span'))if(e.scrollWidth>e.clientWidth)out.push('語言被截斷 '+e.textContent);for(const e of document.querySelectorAll('.tiles button'))if(e.offsetParent&&e.getBoundingClientRect().top<L.bottom)out.push('按鈕蓋到語言列')}
        return out});assert.deepEqual(x,[],at+' '+where)};
      await bad('首頁');
      if(i===0||i===4||await p.isDisabled('#bigger')){
        for(const [n,go] of [['設定','#openSet'],['對話','#openTalk'],['常用句','#openPhr'],['紀錄','#openHist'],['連續','#start']]){await p.click(go);await wait(120);await bad(n);if(await p.isDisabled('#bigger')&&['設定','常用句'].includes(n))await p.screenshot({path:`build/95-${w}-${go.slice(1)}.png`});await p.evaluate(()=>{while(back());})}
        await p.screenshot({path:`build/94-${w}-${i}.png`});
      }
      if(await p.isDisabled('#bigger'))break;await p.click('#bigger');
    }
    assert.deepEqual(p.errors,[]);
  }
  // 小米 17 的實際寬度：預設大小時圖示要在、最長的語言名稱不能被截斷
  p=await open('light',751);await p.setViewportSize({width:375,height:751});await p.reload();await p.evaluate(()=>{S.recent=['ja'];S.text={from:'auto',to:'zh-TW'};drawLangs()});await p.fill('#q','請問附近有便利商店嗎？');await wait(700);
  assert.equal(await p.textContent('#from'),'偵測：繁體中文');assert.equal(await p.textContent('#to'),'日本語 日文');assert.equal(await p.isVisible('#openSet svg'),true);assert.ok(await p.evaluate(()=>[...document.querySelectorAll('#langs span')].every(e=>e.scrollWidth<=e.clientWidth)&&$('head').scrollWidth<=$('head').clientWidth));await p.screenshot({path:'build/99-375.png'});
  // 鍵盤打開不能讓畫面突然變小
  p=await open('light',1169);await p.setViewportSize({width:813,height:1169});await p.reload();const u0=await p.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--u'));await p.setViewportSize({width:813,height:620});await wait(80);assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--u')),u0);
}

// 只看譯文、要不要自動唸、常用句搜尋、標示離線、分享對話
p=await open();await p.evaluate(()=>Object.assign(S.live,{from:'en',to:'zh-TW'}));await p.click('#start');await wait(60);await p.evaluate(()=>ev('final','Where is the station?'));await wait(300);assert.equal(await p.isVisible('#live .s'),true);
await p.click('#only');assert.equal(await p.isVisible('#live .s'),false);assert.equal(await p.isVisible('#live .t'),true);await p.screenshot({path:'build/96-only.png'});await p.reload();await p.click('#start');await wait(60);assert.equal(await p.getAttribute('#only','aria-pressed'),'true');await p.click('#only');await p.evaluate(()=>back());
await pick(p,'from','en');await pick(p,'to','zh-TW');await p.click('#openSet');await sec(p,'rate');await p.click('#autoSay');await p.evaluate(()=>back());assert.match(await txt(p,'#blocks [data-b="rate"]'),/不自動唸/);await p.evaluate(()=>back());
let sp=(await log(p,'speak')).length;await p.click('#voice');await wait(60);await p.evaluate(()=>ev('final','Where is the station?'));await wait(300);assert.equal(await txt(p,'#t'),'車站在哪裡？');
await p.evaluate(()=>{S.talk.from='zh-TW';S.talk.to='ja'});await p.click('#openTalk');assert.equal(await p.isVisible('#talkShare'),false);await p.locator('#sideA .mic').click();await wait(60);await p.evaluate(()=>ev('final','請問附近有便利商店嗎？'));await wait(300);assert.equal((await log(p,'speak')).length,sp,'關掉就不能自動唸');
await p.click('#talkShare');assert.match((await log(p,'share')).at(-1)[1],/便利商店[\s\S]*コンビニ/);await p.evaluate(()=>back());
await p.evaluate(()=>{S.phrase='ja';MY=['車站附近集合']});await p.click('#openPhr');await p.fill('#phrFind','車站');await wait(200);assert.equal(await p.locator('#phrList article').count(),2);assert.equal(await p.isVisible('#cats'),false);await p.fill('#phrFind','アレルギー');await wait(100);assert.equal(await p.locator('#phrList article').count(),4);await p.screenshot({path:'build/97-find.png'});await p.fill('#phrFind','zzz');assert.match(await txt(p,'#phrList'),/找不到/);await p.fill('#phrFind','');assert.equal(await p.locator('#phrList article').count(),6);assert.equal(await p.isVisible('#cats'),true);
await p.evaluate(()=>{back();NET='nogoogle'});await typeIn(p,'Good morning everyone, welcome to the tour.',900);assert.equal(await txt(p,'#via'),'備援翻譯');await p.evaluate(()=>{NET='ok';googleDownUntil=0});await typeIn(p,'Good morning everyone');assert.equal(await txt(p,'#via'),'');assert.deepEqual(p.errors,[]);

// 語音翻譯自動分辨語言：聽到日文翻中文、聽到中文翻日文，只問一次；模型壞了回到原本的方式
p=await open();await p.evaluate(()=>{HAVE=['asr/model.int8.onnx','asr/tokens.txt'];ev('models',HAVE);S.recent=['ja'];S.text={from:'auto',to:'zh-TW'};drawLangs()});
await p.click('#voice');await wait(80);assert.deepEqual((await log(p,'hearMic')).at(-1),['hearMic','asr/auto']);assert.equal((await log(p,'listen')).length,0);await p.evaluate(()=>ev('cueState','on'));assert.match(await p.getAttribute('#q','placeholder'),/自動分辨語言/);
await p.evaluate(()=>ev('cue',{s:'本日のおすすめ',last:true,lang:'ja'}));await wait(300);assert.equal(await txt(p,'#t'),'今日推薦');assert.equal(await txt(p,'#from'),'偵測：日文');assert.deepEqual((await log(p,'speak')).at(-1).slice(1,3),['今日推薦','zh-TW']);
let gn=(await log(p,'google')).length;await p.click('#voice');await wait(80);await p.evaluate(()=>{ev('cueState','on');ev('cue',{s:'請問附近有便利商店嗎？',last:true,lang:'zh'})});await wait(300);assert.match(await txt(p,'#t'),/コンビニ/);assert.equal(await txt(p,'#to'),'日本語 日文');assert.equal((await log(p,'speak')).at(-1)[2],'ja-JP');assert.equal((await log(p,'google')).length,gn+1);
await p.click('#voice');await wait(80);await p.evaluate(()=>ev('cueErr','x'));await p.click('#voice');await wait(80);assert.equal((await log(p,'listen')).at(-1)[1],'en-US');await p.evaluate(()=>stopAll());

// 朗讀再按一次就停；唸完之後再按是重唸；自動唸不受影響
await typeIn(p,'Where is the station?');await p.evaluate(()=>{LOG.length=0});const cnt=async()=>[(await log(p,'speak')).length,(await log(p,'hush')).length];
await p.click('#say');assert.deepEqual(await cnt(),[1,0]);await p.click('#say');assert.deepEqual(await cnt(),[1,1]);await p.click('#say');await p.evaluate(()=>ev('spoken',null));await p.click('#say');assert.deepEqual(await cnt(),[3,1]);

// 對話裡用常用句：語言跟著對方、按返回不影響、選了就翻給對方看並唸出來；分享附時間
await p.evaluate(()=>{S.phrase='ko';S.talk={from:'zh-TW',to:'ja'};F=[{s:'甲',t:'A',from:'zh-TW',to:'en'},{s:'乙',t:'おつ',from:'zh-TW',to:'ja'}]});await p.click('#openTalk');await p.click('#talkPhr');
assert.match(await txt(p,'#title'),/說給對方聽/);assert.equal(await txt(p,'#phrTo span'),'翻成日文');assert.equal(await p.isDisabled('#phrTo'),true);await p.locator('#cats button',{hasText:'收藏'}).click();assert.equal(await p.locator('#phrList article').count(),1,'只列日文的收藏');
await p.evaluate(()=>back());assert.equal(await p.isVisible('#talkView'),true);assert.equal(await p.evaluate(()=>S.phrase),'ko');
await p.click('#talkPhr');await p.locator('#cats button',{hasText:'餐廳'}).click();await p.locator('#phrList .t').first().click();await wait(80);
const said=await p.evaluate(()=>{const i=K.rec.items.at(-1);return [K.rec.items.length,i.to,i.t,H[0]===K.rec]});assert.deepEqual([said[0],said[1],said[3]],[1,'ja',true]);assert.equal(await txt(p,'#sideB .t'),said[2]);assert.deepEqual((await log(p,'speak')).at(-1).slice(1,3),[said[2],'ja-JP']);assert.equal(await p.evaluate(()=>S.phrase),'ko');await p.screenshot({path:'build/100-talk.png'});
await p.click('#talkShare');assert.match((await log(p,'share')).at(-1)[1],/^\d+\/\d+\/\d+ \d\d:\d\d　中文|^\d+\/\d+\/\d+ \d\d:\d\d　繁體中文 → 日文\n\n\d\d:\d\d\n/);await p.evaluate(()=>back());
await p.click('#openPhr');assert.equal(await p.isDisabled('#phrTo'),false);await p.locator('#cats button',{hasText:'餐廳'}).click();await p.locator('#phrList .t').first().click();assert.equal(await p.isVisible('#big'),true,'平常點常用句還是放大');assert.deepEqual(p.errors,[]);

// 網路慢：有離線翻譯時 2.5 秒就先用離線的，接下來 20 秒直接用；沒有離線翻譯就照樣等
p=await open();await p.evaluate(()=>{S.text={from:'en',to:'zh-TW'};drawLangs();Offline.can=()=>!window.NOOFF;Offline.translate=async q=>({t:'離線：'+q,r:'',src:'en',local:true});NET='slow'});
await typeIn(p,'Where is the station?',2600);assert.notEqual(await txt(p,'#t'),'離線：Where is the station?');await wait(700);assert.equal(await txt(p,'#t'),'離線：Where is the station?');assert.match(await txt(p,'#via'),/^離線翻譯，網路比較慢/);
await typeIn(p,'Good morning everyone',700);assert.equal(await txt(p,'#t'),'離線：Good morning everyone');await p.evaluate(()=>{googleDownUntil=0;window.NOOFF=true});await typeIn(p,'Where is the station?',5000);assert.equal(await txt(p,'#t'),'車站在哪裡？');
await p.click('#openSet');await sec(p,'ocr');await p.click('#keepPic');assert.equal(await p.evaluate(()=>load('set',{}).keepPic),false);await p.screenshot({path:'build/101-ocr.png'});assert.deepEqual(p.errors,[]);

// 一鍵測試：全部跑完、真的認字和離線翻譯；壞掉的要標出來、沒下載的算略過；結果寫進運作紀錄
p=await open();await p.click('#openSet');await sec(p,'check');assert.equal(await p.isVisible('#testCopy'),false);await p.click('#testGo');assert.equal(await p.isDisabled('#testGo'),true);
const done=()=>p.waitForFunction(()=>!T.on&&T.rows.length,null,{timeout:90000}),rows=()=>p.evaluate(()=>T.rows.map(x=>x[0]+' '+x[1]+' '+x[2]));
await done();let rs=await rows();assert.equal(rs.length,9);assert.match(rs[0],/^ok 連網翻譯 Google 翻譯正常，/);assert.match(rs[1],/^wait 離線翻譯 還沒下載/);assert.match(rs[2],/^ok 拍照認字 認得正確/);assert.ok(rs.slice(3).every(x=>x.startsWith('ok ')),rs.join('\n'));
assert.deepEqual((await log(p,'selfTest')).map(x=>x[1]),['camera','mic','say','hear','float']);assert.equal((await log(p,'log')).filter(x=>/^測試 /.test(x[1])).length,9);assert.match(await txt(p,'#testNote'),/沒有發現問題。有 1 項還沒下載/);
await p.locator('#testNote').scrollIntoViewIfNeeded();await p.screenshot({path:'build/110-test.png'});await p.click('#testCopy');assert.equal((await log(p,'copy')).length,1);
await p.evaluate(()=>{NET='down';window.PHONE={say:{state:'bad',note:'沒有中文語音'},hear:{state:'wait',note:'還沒下載'}}});await p.click('#testGo');await done();rs=await rows();
assert.match(rs[0],/^bad 連網翻譯 連不上/);assert.match(rs[5],/^bad 朗讀 沒有中文語音$/);assert.match(rs[6],/^wait 離線語音模型/);assert.match(await txt(p,'#testNote'),/^2 項有問題.*有 2 項還沒/);await p.locator('#testNote').scrollIntoViewIfNeeded();await p.screenshot({path:'build/111-test-bad.png'});assert.deepEqual(p.errors,[]);
if(MODEL_DIR){p=await open('dark');await p.evaluate(()=>{HAVE=['en-zh','zh-en','ja-en'].flatMap(p=>Object.values(MODELS[p].f).flat().map(f=>p+'/'+f[0]));ev('models',HAVE)});await p.click('#openSet');await sec(p,'check');await p.click('#testGo');await done();rs=await rows();assert.match(rs[1],/^ok 離線翻譯 .*→.*、/);await p.screenshot({path:'build/112-test-dark.png'});assert.deepEqual(p.errors,[])}

// 照片放大的五個按鈕：窄手機、整個畫面放到最大也要塞得下，不能折行
for(const w of [393,340]){p=await open('light',750);await p.setViewportSize({width:w,height:750});await p.evaluate(()=>{for(let i=0;i<8;i++)size(1)});await p.click('#takePhoto');await p.waitForFunction(()=>P.blocks.length&&P.blocks[0].t,null,{timeout:60000});await p.click('#pic');await wait(100);
 const c=await p.evaluate(()=>{const i=P.items.findIndex(i=>i.s.includes('唐揚')),b=P.blocks[i],m=new DOMMatrix(getComputedStyle($('zoomPic')).transform);return [b.cx*m.a+m.e,b.cy*m.a+m.f]});await p.mouse.click(...c);await wait(80);await p.screenshot({path:`build/114-zoom-${w}.png`});assert.match(await txt(p,'#zoomInfo .s'),/唐揚/);
 assert.deepEqual(await p.locator('#zoomInfo .row button').evaluateAll(b=>b.filter(x=>{const r=document.createRange();r.selectNodeContents(x);const t=r.getBoundingClientRect(),o=x.getBoundingClientRect();return t.left<o.left+3||t.right>o.right-3||r.getClientRects().length>1}).map(x=>x.textContent)),[]);assert.deepEqual(p.errors,[])}

// 連續翻譯：話沒說完就按停止，剩下的要補回同一句；整句都還沒出來也要留下；重新開始後舊的尾巴不能混進來
p=await open();await p.evaluate(()=>{S.live={from:'en',to:'zh-TW'};HAVE=['asr/model.int8.onnx','asr/tokens.txt'];ev('models',HAVE)});await p.click('#start');await wait(80);await p.evaluate(()=>ev('cueState','on'));assert.match(await txt(p,'#live'),/請說話/);
await p.evaluate(()=>ev('cue',{s:'Good morning everyone',last:false,lang:'en'}));await wait(300);await p.click('#stop');await p.evaluate(()=>ev('cue',{s:'Good morning everyone, welcome to the tour.',last:true,tail:true,lang:'en'}));await wait(600);
assert.equal(await p.locator('#live article').count(),1);assert.equal(await txt(p,'#live article .t'),'大家早安，歡迎參加這次的行程。');assert.equal(await p.evaluate(()=>H[0].items[0].t),'大家早安，歡迎參加這次的行程。','紀錄也要是完整的');
await p.evaluate(()=>back());await p.click('#start');await wait(80);await p.click('#stop');assert.match(await txt(p,'#live'),/沒有聽到內容/);await p.evaluate(()=>ev('cue',{s:'Where is the station?',last:true,tail:true,lang:'en'}));await wait(300);assert.equal(await txt(p,'#live article .t'),'車站在哪裡？');assert.equal(await p.evaluate(()=>H[0].items.length),1);
await p.click('#resume');await wait(80);await p.evaluate(()=>ev('cue',{s:'Good morning everyone',last:true,tail:true,lang:'en'}));await wait(200);assert.equal(await p.locator('#live article').count(),1);await p.evaluate(()=>stopAll());
await p.evaluate(()=>{ev('cue',{s:'x',last:true,tail:true,lang:'en'});ev('cueState','end');ev('cue',{s:'y',last:true,tail:true,lang:'en'})});await wait(200);assert.equal(await p.locator('#live article').count(),2,'辨識完就不再收');assert.ok((await log(p,'log')).some(x=>/^連續翻譯停止，共 1 句，翻好 1 句/.test(x[1])));assert.deepEqual(p.errors,[]);

// 點餐單：價錢配對（右邊、下面、同一行、只有數字、含稅、兩欄）、加總、放大給店員看
p=await open();await p.evaluate(()=>loadRate());
const dish=L=>p.evaluate(L=>dishes(L.map(([text,cx,cy,w])=>({text,cx,cy,w,h:30,lineH:30,ux:1,uy:0}))).map(d=>[d.s,d.v,d.cur]),L);
assert.deepEqual(await dish([['唐揚げ定食',100,50,120],['980円',400,52,60],['生ビール',100,100,100],['550円',400,101,60],['本日のおすすめ',100,10,150]]),[['唐揚げ定食',980,'JPY'],['生ビール',550,'JPY'],['本日のおすすめ',null,null]].map(x=>x.map(v=>v??undefined)).map(x=>x).map(a=>a[1]?a:[a[0],undefined,undefined]));
assert.deepEqual((await dish([['ラーメン',100,50,120],['850',100,85,60],['餃子',400,50,80],['1,200',400,85,60]])).map(d=>d.slice(0,2)),[['ラーメン',850],['餃子',1200]],'價錢在名稱下面、只有數字');
assert.deepEqual(await dish([['天ぷらそば……1,080円(税込1,188円)',200,50,300],['鯛',50,100,30],['¥2,000',120,100,60],['TEL 03-1234-5678',200,200,200],['営業時間 11:00',200,240,200]]).then(l=>l.map(d=>[d[0],d[1]])),[['天ぷらそば',1188],['鯛',2000],['TEL 03-1234-5678',null],['営業時間 11:00',null]].map(a=>a[1]?a:[a[0],undefined]));
assert.deepEqual((await dish([['A定食',60,50,80],['700円',150,50,50],['B定食',300,50,80],['800円',390,50,50]])).map(d=>d.slice(0,2)),[['A定食',700],['B定食',800]],'兩欄不能配錯');
assert.deepEqual((await dish([['Fish and chips',100,50,150],['12.50',400,50,50],['Coke',100,100,50],['£3.00',400,100,50]])),[['Fish and chips',12.5,'GBP'],['Coke',3,'GBP']]);assert.deepEqual((await dish([['김치찌개',100,50,120],['9,000',400,50,60]])),[['김치찌개',9000,'KRW']]);
await p.click('#takePhoto');await p.waitForFunction(()=>P.blocks.length&&P.blocks[0].t,null,{timeout:60000});await wait(100);await p.screenshot({path:'build/120-photo.png'});await p.click('#picOrder');
assert.deepEqual(await p.locator('#orderList article .t').allTextContents(),['炸雞定食','烤魚定食','天婦羅蕎麥麵','生啤酒']);assert.equal(await p.isDisabled('#orderShow'),true);assert.match(await txt(p,'#orderMore'),/^其他 \d+ 行$/);
const plus=n=>p.locator('#orderList article',{hasText:n}).locator('button').last().click();await plus('炸雞定食');await plus('炸雞定食');await plus('生啤酒');assert.equal(await txt(p,'#orderSum'),'共 3 份，合計 2,510 日圓（約 NT$511）');await p.screenshot({path:'build/121-order.png'});assert.equal(new Set(await p.locator('#orderList article').evaluateAll(a=>a.map(x=>Math.round(x.querySelector('.step').getBoundingClientRect().right)))).size,1,'加減按鈕要對齊');
await p.click('#orderShow');assert.equal(await txt(p,'#bigT'),'注文をお願いします。\n唐揚げ定食　2つ\n生ビール　1つ');await p.screenshot({path:'build/122-order-big.png'});assert.equal(await p.evaluate(()=>{const t=$('bigT');return Math.round(t.offsetHeight/parseFloat(getComputedStyle(t).lineHeight))}),3,'一樣一行，不要折開');await p.click('#bigSay');assert.deepEqual((await log(p,'speak')).at(-1)[2],'ja-JP');await p.evaluate(()=>back());
await p.locator('#orderList article',{hasText:'生啤酒'}).locator('button').first().click();assert.match(await txt(p,'#orderSum'),/^共 2 份，合計 1,960 日圓/);await p.click('#orderMore');assert.ok(await p.locator('#orderList article').count()>4);await plus('緊急出口');assert.match(await txt(p,'#orderSum'),/有 1 項沒算到價錢$/);
await p.evaluate(()=>back());assert.equal(await p.isVisible('#photoView'),true);await p.click('#picOrder');assert.match(await txt(p,'#orderSum'),/^共 3 份/,'回去看照片再進來，選好的還在');await p.evaluate(()=>{back();back()});assert.equal(await p.isVisible('#text'),true);assert.deepEqual(p.errors,[]);
await p.evaluate(()=>{P.blocks=[{text:'出口',t:'出口',cx:9,cy:9,w:9,h:9,lineH:9,ux:1,uy:0}];listPhoto([{s:'出口',t:'出口',from:'ja',to:'zh-TW'}])});assert.equal(await p.evaluate(()=>$('picOrder').hidden),true,'不是菜單就不要出現');

// 對話打字：打完翻給對方看並唸出來；空的不送；返回只關打字
p=await open();await p.evaluate(()=>{S.talk={from:'zh-TW',to:'ja'}});await p.click('#openTalk');await p.screenshot({path:'build/123-talk.png'});await p.click('#talkKey');assert.equal(await p.evaluate(()=>document.activeElement.id),'typeIn');assert.equal(await p.isVisible('#sideB'),false);
await p.click('#typeBox .go');assert.equal(await p.isVisible('#typeBox'),true);await p.evaluate(()=>back());assert.equal(await p.isVisible('#sideB'),true);assert.equal(await p.isVisible('#talkView'),true);
await p.click('#talkKey');await p.fill('#typeIn','請問附近有便利商店嗎？');await p.screenshot({path:'build/124-type.png'});await p.click('#typeBox .go');await wait(150);assert.match(await txt(p,'#sideB .t'),/コンビニ/);assert.deepEqual((await log(p,'speak')).at(-1)[2],'ja-JP');
await p.click('#talkKey');await p.click('#typeWho');assert.match(await p.getAttribute('#typeIn','placeholder'),/日本語/);await p.fill('#typeIn','営業中');await p.click('#typeBox .go');await wait(150);assert.equal(await txt(p,'#sideA .t'),'營業中');assert.equal(await p.evaluate(()=>K.rec.items.length),2);assert.deepEqual(p.errors,[]);
for(const w of [393,340]){await p.setViewportSize({width:w,height:750});await p.evaluate(()=>{for(let i=0;i<8;i++)size(1)});await wait(60);await p.screenshot({path:`build/125-talk-${w}.png`});assert.deepEqual(await p.locator('#talkView button:visible').evaluateAll(b=>b.filter(x=>{const r=document.createRange();r.selectNodeContents(x);const t=r.getBoundingClientRect(),o=x.getBoundingClientRect();return t.left<o.left||t.right>o.right||r.getClientRects().length>1||o.right>innerWidth}).map(x=>x.textContent)),[]);await p.click('#talkKey');await p.screenshot({path:`build/126-type-${w}.png`});assert.deepEqual(await p.locator('#typeBox button').evaluateAll(b=>b.filter(x=>{const r=document.createRange();r.selectNodeContents(x);return r.getClientRects().length>1||x.getBoundingClientRect().right>innerWidth}).map(x=>x.textContent)),[]);await p.click('#typeNo')}

// 手機的語音辨識一直沒有字：4 秒後換離線模型；模型聽得到，之後直接用；有字或已經停止就不換
p=await open();await p.evaluate(()=>{S.text={from:'en',to:'zh-TW'};drawLangs();HAVE=['asr/model.int8.onnx','asr/tokens.txt'];ev('models',HAVE)});
await p.click('#voice');await wait(3000);assert.equal((await log(p,'hearMic')).length,0);await wait(1300);assert.deepEqual((await log(p,'hearMic')).at(-1),['hearMic','asr/en']);await p.evaluate(()=>{ev('cueState','on');ev('cue',{s:'Where is the station?',last:true,lang:'en'})});await wait(200);assert.equal(await txt(p,'#t'),'車站在哪裡？');
let heardN=(await log(p,'listen')).length;await p.click('#voice');await wait(80);assert.equal((await log(p,'hearMic')).length,2);assert.equal((await log(p,'listen')).length,heardN,'聽得到就直接用模型');await p.click('#voice');
await p.evaluate(()=>{E.deaf=0});await p.click('#voice');await wait(80);await p.evaluate(()=>ev('partial','Good morning'));await wait(4300);assert.equal((await log(p,'hearMic')).length,2,'已經有字就不換');await p.evaluate(()=>stopVoice());
await p.click('#voice');await wait(80);await p.click('#voice');await wait(4300);assert.equal((await log(p,'hearMic')).length,2,'已經停止就不換');assert.deepEqual(p.errors,[]);

// ChatGPT、Claude、Gemini：設定步驟、請求格式、多行、讀音、錯誤說明、內容不進紀錄
p=await open();await p.click('#openSet');await sec(p,'engine');assert.equal(await p.locator('#engines button').count(),6);assert.equal(await p.isVisible('#aiHow'),false);
for(const [k,n,site,m1,m2] of [['openai','ChatGPT','https://platform.openai.com/','gpt-6-luna','gpt-6.1-terra'],['claude','Claude','https://platform.claude.com/','claude-haiku-5-5','claude-sonnet-5-6'],['gemini','Gemini','https://aistudio.google.com/','gemini-3.5-flash-lite','gemini-3.8-flash']]){
  await p.locator('#engines button',{hasText:n}).click();assert.equal(await txt(p,'#aiHow summary'),'怎麼連結 '+n);assert.equal(await p.evaluate(()=>$('aiHow').open),true);if(k==='openai')await p.screenshot({path:'build/129-openai.png'});assert.ok(await p.locator('#aiHow li').count()>=4);await p.click('#aiKey');await p.click('#aiBill');for(const x of (await log(p,'web')).slice(-2))assert.ok(x[1].startsWith(site),x[1]);
  await p.fill('#key','secret-'+k);await p.click('#keySave');await wait(150);assert.match(await txt(p,'#toast'),/可以用了：你好 → AI:/);assert.equal(await p.evaluate(()=>$('aiHow').open),false);assert.ok(!(await p.evaluate(()=>JSON.stringify(localStorage))).includes('secret-'));
  const [,,svc,body]=(await log(p,'api')).at(-1),d=JSON.parse(body);assert.equal(svc,k==='gemini'?'gemini/'+m1:k);if(k!=='gemini')assert.equal(d.model,m1);
  if(k==='openai')assert.deepEqual([d.reasoning_effort,d.response_format.type,d.max_completion_tokens>1000],['none','json_object',true]);if(k==='claude'){assert.deepEqual([d.thinking,d.output_config,d.max_tokens>1000],[{type:'disabled'},{effort:'low'},true]);assert.ok(!('temperature' in d))}if(k==='gemini')assert.deepEqual([d.generationConfig.responseMimeType,d.generationConfig.thinkingConfig],['application/json',undefined]);
  assert.equal(await p.evaluate(async()=>(await translate('Good morning everyone\n\nWhere is the station?','auto','zh-TW')).t),'AI:大家早安\n\nAI:車站在哪裡？');assert.equal(await p.evaluate(async()=>(await translate('Good morning everyone','auto','zh-TW')).src),'en');
  assert.deepEqual(await p.evaluate(async()=>{const o=await translate('你好','zh-TW','ja');return [o.r,o.src]}),['yomikata','zh-TW']);assert.equal(await p.evaluate(async()=>(await translate('Where is the station?','en','zh-TW',true)).t),'車站在哪裡？','還沒說完的用免費的');
  await p.locator('#aiBest button',{hasText:'翻得更好'}).click();await p.evaluate(()=>translate('Good morning everyone','en','zh-TW'));const [,,s2,b2]=(await log(p,'api')).at(-1),e=JSON.parse(b2);assert.equal(k==='gemini'?s2:e.model,k==='gemini'?'gemini/'+m2:m2);if(k==='claude')assert.equal(e.thinking,undefined);if(k==='gemini')assert.equal(e.generationConfig.thinkingConfig.thinkingLevel,'low');
  if(k==='gemini'){await p.evaluate(()=>$('toast').hidden=true);await p.locator('#engines').scrollIntoViewIfNeeded();await p.screenshot({path:'build/130-gemini.png'})}await p.locator('#aiBest button',{hasText:'快又便宜'}).click();if(k==='claude')await p.screenshot({path:'build/131-claude.png'});
}
// 行數不對、看不懂的回應：改用免費的，紀錄裡不能有內容
for(const [bad,why] of [['AIBAD=true','行數不對'],['AIRAW="Sorry, SECRETWORD"','回應看不懂']]){await p.evaluate(b=>{paid.until=0;memo.clear();window.eval(b)},bad);assert.equal(await p.evaluate(async()=>(await translate('Where is the station?','en','zh-TW')).t),'車站在哪裡？');const l=(await log(p,'log')).at(-1)[1];assert.ok(l.includes(why)&&!/SECRET|station/.test(l),l);await p.evaluate(()=>{AIBAD=false;AIRAW=''})}
for(const [k,code,body,why,wait] of [['openai',401,'{"error":{"message":"Incorrect API key provided: sk-abc"}}',/金鑰不對/,600],['openai',429,'{"error":{"code":"credit_balance_exhausted"}}',/額度用完了，要到官網加值/,600],['openai',429,'{"error":{"code":"rate_limit_exceeded"}}',/用得太快/,60],['claude',400,'{"error":{"message":"Your credit balance is too low to access the Anthropic API"}}',/加值/,600],['claude',401,'{"error":{"message":"invalid x-api-key"}}',/金鑰不對/,600],['claude',529,'{}',/太忙/,60],['claude',402,'{"error":{"type":"billing_error"}}',/加值/,600],['gemini',400,'{"error":{"message":"API key not valid. Please pass a valid API key."}}',/金鑰不對/,600],['gemini',400,'{"error":{"message":"User location is not supported for the API use."}}',/地區不能用/,600],['gemini',429,'{"error":{"message":"You exceeded your current quota, please check your plan and billing details."}}',/今天的次數用完/,60],['gemini',404,'{}',/模型已經停用/,600],['claude',401,'',/還沒有填金鑰/,600]]){
  const o=await p.evaluate(async([k,c,b])=>{S.engine=k;paid.until=0;memo.clear();APIERR=c;APIBODY=b;const o=await translate('Where is the station?','en','zh-TW');return [o.t,paid.why,Math.round((paid.until-Date.now())/1000)]},[k,code,body]);assert.equal(o[0],'車站在哪裡？');assert.match(o[1],why);assert.ok(Math.abs(o[2]-wait)<3,k+code+' '+o[2]);
}
assert.ok(!(await log(p,'log')).some(x=>/sk-abc|credit balance/.test(x[1])));await p.evaluate(()=>drawPrefs());assert.match(await txt(p,'#engNote'),/目前：還沒有填金鑰/);assert.deepEqual(p.errors,[]);
// 語音翻譯：聽的時候用免費的，說完才用自己的服務
await p.evaluate(()=>{APIERR=0;APIBODY='';paid.until=0;paid.why='';back();back();S.engine='gemini';S.text={from:'en',to:'zh-TW'};drawLangs()});let aiN=(await log(p,'api')).length;await p.click('#voice');await wait(60);await p.evaluate(()=>ev('partial','Good morning everyone'));await wait(1100);assert.equal((await log(p,'api')).length,aiN);assert.equal(await txt(p,'#t'),'大家早安');
await p.evaluate(()=>ev('final','Good morning everyone'));await wait(200);assert.equal(await txt(p,'#t'),'AI:大家早安');assert.equal((await log(p,'api')).length,aiN+1);
// 照片整張一起送，行數要對得上
await p.click('#takePhoto');await p.waitForFunction(()=>P.blocks.length&&P.blocks[0].t,null,{timeout:60000});assert.ok(await p.evaluate(()=>P.blocks.every(b=>b.t.startsWith('AI:'))));assert.equal((await log(p,'api')).length,aiN+2);assert.deepEqual(p.errors,[]);
for(const w of [393,340]){p=await open('light',750);await p.setViewportSize({width:w,height:750});await p.evaluate(()=>{for(let i=0;i<8;i++)size(1);S.engine='openai'});await p.click('#openSet');await sec(p,'engine');await p.evaluate(()=>drawPrefs());await p.screenshot({path:`build/132-ai-${w}.png`});assert.deepEqual(await p.locator('#engines button,#aiBest button,#aiHow button').evaluateAll(b=>b.filter(x=>{const r=document.createRange();r.selectNodeContents(x);const t=r.getBoundingClientRect(),o=x.getBoundingClientRect();return t.left<o.left||t.right>o.right||r.getClientRects().length>1||o.right>innerWidth}).map(x=>x.textContent)),[])}

// ---- 1.0.7 檢查出來的問題 ----
// 手機上 App 和懸浮視窗的 WebView 在同一個程序、共用儲存空間。測試用的無痕瀏覽器很忙時偶爾會把兩個視窗分成兩份，那樣測不出東西，整個重開到真的共用為止
const both=async(page,init='',before=()=>{})=>{
  for(let i=0;i<12;i++){
    p=await open('light',800,'index.html',init);await p.evaluate(before);await p.evaluate(()=>localStorage.probe='1');await p.context().addInitScript(fake,DICT);
    const [o]=await Promise.all([p.context().waitForEvent('page'),p.evaluate(u=>{window.open(u)},page)]);o.errors=[];o.on('pageerror',e=>o.errors.push(e.message));await o.waitForLoadState();await wait(200);
    if(await o.evaluate(()=>localStorage.probe)==='1')return o;
  }
  throw Error('兩個視窗沒有共用儲存空間');
};
const words=q=>q.evaluate(()=>JSON.parse(localStorage.hist||'[]').map(r=>r.items[0].s));
{ // 字幕和 App 同時存紀錄，誰都不能蓋掉誰；全部刪除後舊的不能跑回來
  const o=await both('overlay.html#mic',"if(!localStorage.getItem('set'))localStorage.setItem('set',JSON.stringify({live:{from:'en',to:'zh-TW'},talk:{from:'zh-TW',to:'ja'}}))",()=>record({k:'text',from:'en',to:'zh-TW',at:5,items:[{s:'old',t:'舊的'}]}));
  await o.evaluate(()=>ev('final','Good morning everyone'));await wait(300);await typeIn(p,'Where is the station?',2800);assert.deepEqual((await words(p)).sort(),['Good morning everyone','Where is the station?','old'],'App 存的時候要留住字幕');
  await o.evaluate(()=>ev('final','Good morning everyone, welcome to the tour.'));await wait(300);assert.deepEqual((await words(p)).sort(),['Good morning everyone','Where is the station?','old'],'字幕存的時候要留住 App 的');
  await p.evaluate(()=>ev('resume'));assert.equal(await p.evaluate(()=>H.find(r=>r.k==='cap').items.length),2);assert.equal(await p.evaluate(()=>H.includes(draft)),true);
  // 對話中途字幕存過紀錄，回來再說話還是同一筆
  await p.evaluate(()=>{openTalk();return talkDone('from','謝謝')});await o.evaluate(()=>ev('final','Good morning everyone'));await wait(300);await p.evaluate(()=>{ev('resume');return talkDone('from','你好')});assert.deepEqual(await p.evaluate(()=>H.filter(r=>r.k==='talk').map(r=>r.items.length)),[2]);
  await p.evaluate(()=>back());await p.click('#openHist');await p.click('#wipe');await p.click('#wipe');assert.deepEqual(await words(p),[]);await o.evaluate(()=>ev('final','Good morning everyone'));await wait(300);assert.deepEqual(await words(p),['Good morning everyone'],'刪掉的舊紀錄不能跑回來');assert.deepEqual([p.errors,o.errors],[[],[]]);
}
{ // 懸浮按鈕開著時回 App 改設定，下一次按就要用新的
  const o=await both('overlay.html#screen');await p.evaluate(()=>{S.screen={from:'ja',to:'en'};S.engine='gemini';save('set',S);save('gloss',[{s:'a',t:'b',to:''}])});
  await o.evaluate(()=>{ev('shot')});await wait(50);assert.deepEqual(await o.evaluate(()=>[S.screen.to,S.engine,G.length]),['en','gemini',1]);
}
// 打開設定不能用掉自己的額度，寫「Google 翻譯正常」就要真的問過 Google
p=await open();await p.evaluate(()=>{S.engine='gemini';save('set',S);LOG.length=0});await p.click('#openSet');await wait(300);assert.equal((await log(p,'api')).length,0);assert.equal((await log(p,'google')).length,1);await sec(p,'check');assert.match(await txt(p,'#checks'),/Google 翻譯正常/);
await p.evaluate(()=>{NET='nogoogle';refresh()});await wait(300);assert.match(await txt(p,'#checks'),/目前用備援/);await p.evaluate(()=>{NET='down';refresh()});await wait(300);assert.match(await txt(p,'#checks'),/連不上，請檢查網路/);
if(MODEL_DIR){
  await p.evaluate(()=>{HAVE=['en-zh','zh-en'].flatMap(p=>Object.values(MODELS[p].f).flat().map(f=>p+'/'+f[0]));ev('models',HAVE);S.offline=true;refresh()});await p.waitForFunction(()=>A.net==='local',null,{timeout:20000});assert.match(await txt(p,'#checks'),/Google 連不上，目前用離線翻譯/);
  // 優先用離線時，選了自己的服務要說清楚，也能直接關掉
  await p.evaluate(()=>{NET='ok';googleDownUntil=0});await sec(p,'engine');await p.evaluate(()=>drawPrefs());assert.equal(await p.isVisible('#engOff'),true);await p.evaluate(()=>$('toast').hidden=true);await p.screenshot({path:'build/140-engoff.png'});await p.locator('#engOff button').click();assert.equal(await p.evaluate(()=>S.offline),false);assert.equal(await p.isVisible('#engOff'),false);
}
// 金額：千分位和小數點
p=await open();await p.evaluate(()=>loadRate());
for(const [t,v,cur] of [['50.000đ',50000,'VND'],['120.000 VND',120000,'VND'],['12,90 €',12.9,'EUR'],['1.200 €',1200,'EUR'],['€1.234,50',1234.5,'EUR'],['€1,234.50',1234.5,'EUR'],['1,200円',1200,'JPY'],['¥980',980,'JPY'],['12.50€',12.5,'EUR'],['$3.459',3.459,'USD'],['$1,200',1200,'USD'],['1.5万円',15000,'JPY'],['12,000원',12000,'KRW'],['₩9.000',9000,'KRW'],['1,234,567円',1234567,'JPY'],['10,20円',20,'JPY'],['2,000,00 €',2000,'EUR']])assert.deepEqual(await p.evaluate(t=>amounts(t,'')[0],t),{cur,v},t);
assert.deepEqual(await p.evaluate(()=>dishes([['Pizza',100],['12,50',400],['Pasta',100],['9,00 €',400]].map(([text,cx],i)=>({text,cx,cy:50+50*(i>>1),w:80,h:30,lineH:30,ux:1,uy:0}))).map(d=>[d.s,d.v,d.cur])),[['Pizza',12.5,'EUR'],['Pasta',9,'EUR']]);
// 點餐單：留下份量，只去掉含稅
assert.deepEqual(await p.evaluate(()=>['生啤酒（中杯）','咖哩飯（大）980日圓','炸雞（含稅）','炸雞 1,000日圓（含稅1,100日圓）','Curry (large) $12 (tax included)'].map(t=>dishName({b:{t}}))),['生啤酒（中杯）','咖哩飯（大）','炸雞','炸雞','Curry (large)']);
// Google 官方的金鑰填錯要說是金鑰；AI 回應看不懂不能說成網路問題
await p.click('#openSet');await sec(p,'engine');await p.locator('#engines button',{hasText:'Google 官方'}).click();await p.evaluate(()=>{APIERR=400;APIBODY='{"error":{"message":"API key not valid. Please pass a valid API key."}}'});await p.fill('#key','bad');await p.click('#keySave');await wait(150);assert.match(await txt(p,'#toast'),/金鑰不對/);assert.equal(await p.evaluate(()=>paid.bad.size),0);
await p.locator('#engines button',{hasText:'Claude'}).click();await p.evaluate(()=>{APIERR=0;AIRAW='Sorry'});await p.fill('#key','k');await p.click('#keySave');await wait(150);assert.match(await txt(p,'#toast'),/看不懂/);await p.evaluate(()=>{AIRAW=''});
// 語音翻譯用離線模型：按停止要等最後一段；沒人說話就說沒聽到；再按一次不等；雙人對話也一樣
p=await open();const hearing=async()=>{await wait(80);await p.evaluate(()=>ev('cueState','on'))},cue=(s,x={})=>p.evaluate(([s,x])=>ev('cue',{s,last:false,lang:'en',...x}),[s,x]);
await p.evaluate(()=>{HAVE=['asr/model.int8.onnx','asr/tokens.txt'];ev('models',HAVE);S.text={from:'auto',to:'zh-TW'};S.talk={from:'en',to:'zh-TW'};drawLangs()});await p.click('#voice');await hearing();await cue('Where is');await p.click('#voice');assert.equal(await txt(p,'#voice'),'辨識中');assert.equal((await log(p,'hearStop')).length>0,true);
await cue('Where is the station?',{last:true,tail:true});await p.evaluate(()=>ev('cueState','end'));await wait(200);assert.equal(await txt(p,'#t'),'車站在哪裡？');assert.equal(await txt(p,'#voice'),'語音翻譯');assert.equal(await p.inputValue('#q'),'Where is the station?');
await p.click('#voice');await hearing();await p.click('#voice');await p.evaluate(()=>ev('cueState','end'));assert.match(await txt(p,'#toast'),/沒有聽到聲音/);await p.click('#voice');await hearing();await cue('Good morning everyone');await p.click('#voice');await p.click('#voice');await wait(150);assert.equal(await txt(p,'#t'),'大家早安');
await p.click('#voice');await hearing();await p.click('#voice');await p.evaluate(()=>back());await cue('Where is the station?',{last:true,tail:true});await wait(100);assert.equal(await p.inputValue('#q'),'','取消的不能又冒出來');
await p.evaluate(()=>{E.until=Date.now()+1e6;A.asr={error:14}});await p.click('#openTalk');await p.click('#sideA .mic');await hearing();await p.click('#sideA .mic');await cue('Where is the station?',{last:true,tail:true});await p.evaluate(()=>ev('cueState','end'));await wait(200);assert.equal(await txt(p,'#sideB .t'),'車站在哪裡？');assert.equal(await p.evaluate(()=>K.rec.items.length),1);
// 麥克風被佔用只是一時的，下次還是能自動分辨語言
await p.evaluate(()=>back());await p.click('#voice');await hearing();await p.evaluate(()=>ev('cueErr','麥克風打不開，可能被其他 App 佔用'));assert.match(await txt(p,'#toast'),/麥克風打不開/);assert.equal(await p.evaluate(()=>E.bad),false);assert.deepEqual(p.errors,[]);
// 說的就是目標語言：還沒說完不能用到自己的額度
await p.evaluate(()=>{S.engine='gemini';LOG.length=0});await p.click('#voice');await hearing();for(const q of ['請問附近有便利商店','請問附近有便利商店嗎？']){await cue(q,{lang:'zh'});await wait(1100)}assert.equal((await log(p,'api')).length,0);await cue('請問附近有便利商店嗎？',{lang:'zh',last:true});await wait(200);assert.equal((await log(p,'api')).length,1);
// 手機切換深淺色：不重開畫面，顏色跟著換；自己選過的不變
p=await open();const bg=()=>p.evaluate(()=>getComputedStyle(document.body).backgroundColor),day=await bg();await p.evaluate(()=>ev('night',1));assert.notEqual(await bg(),day);await p.evaluate(()=>ev('night',0));assert.equal(await bg(),day);await p.evaluate(()=>{S.mode='light';ev('night',1)});assert.equal(await bg(),day);
// 少見的：備援翻譯切到表情符號、不認得的語言代碼
await p.evaluate(()=>{NET='nogoogle'});assert.ok((await p.evaluate(async()=>(await translate('a'.repeat(149)+'😀 hello','en','zh-TW')).t)).includes('😀'));await p.evaluate(()=>ev('noTts','he'));assert.match(await txt(p,'#toast'),/朗讀語音/);assert.deepEqual(p.errors,[]);

// 兩個離線語音模型：每種語言用哪一個、選擇、免按、字幕、下載
const FAST=['asr/model.int8.onnx','asr/tokens.txt'],MANY=['conv_frontend.onnx','encoder.int8.onnx','decoder.int8.onnx','vocab.json','merges.txt','tokenizer_config.json'].map(f=>'asr-big/'+f),own=(...a)=>p.evaluate(h=>{HAVE=h;ev('models',h)},a.flat());
p=await open();const which=()=>p.evaluate(()=>['zh-TW','yue','ja','th','fr','uk','auto'].map(earFor).join(' '));
assert.equal(await which(),'      ');await own(FAST);assert.equal(await which(),'asr/zh asr/yue asr/ja    asr/auto');await own(MANY.slice(1));assert.equal(await which(),'      ','少一個檔案就不能用');
await own(MANY);assert.equal(await which(),'big/Chinese big/Cantonese big/Japanese big/Thai big/French  big/');await own(FAST,MANY);assert.equal(await which(),'asr/zh asr/yue asr/ja big/Thai big/French  big/');
await p.click('#openSet');await wait(150);assert.match(await txt(p,'#blocks [data-b="ears"]'),/已下載 2 個/);await sec(p,'ears');assert.equal(await p.isVisible('#earsPick'),true);await p.screenshot({path:'build/120-ears.png'});
await p.locator('#earsPick button',{hasText:'多語言'}).click();assert.equal(await which(),'big/Chinese big/Cantonese big/Japanese big/Thai big/French  big/');assert.equal(await p.evaluate(()=>JSON.parse(localStorage.set).fine),true);assert.equal(await p.locator('#earsPick [aria-checked=true]').textContent(),'多語言模型');
await p.click('#earsMore summary');assert.match(await txt(p,'#earsMore'),/泰文.*比較容易聽錯/);await p.screenshot({path:'build/121-ears-more.png'});
await own(FAST);assert.equal(await p.isVisible('#earsPick'),false);await p.locator('#earsRow .off',{hasText:'多語言'}).locator('button').click();assert.deepEqual((await log(p,'getModel')).at(-1),['getModel','asr-big','[]']);await p.evaluate(()=>ev('model',{id:'asr-big',state:'progress',pct:7}));assert.match(await txt(p,'#earsRow'),/下載中 7%/);await p.evaluate(()=>{D.dl={};S.fine=false});
// 連續翻譯聽泰文；大模型的中文簡繁混著出也要轉成繁體，空格拿掉；太慢只提醒
await own(FAST,MANY);await p.evaluate(()=>{while(view!=='text')back();S.live={from:'th',to:'zh-TW'}});await p.click('#start');await wait(80);assert.deepEqual((await log(p,'hearMic')).at(-1),['hearMic','big/Thai']);await p.evaluate(()=>ev('cueState','slow'));assert.match(await txt(p,'#toast'),/太慢/);assert.equal(await p.evaluate(()=>L.on),true);
await p.evaluate(()=>{ev('cueState','on');ev('cue',{s:'ไปไหน',last:true,lang:''})});await wait(150);await p.click('#stop');for(const s of ['ก','ข'])await p.evaluate(s=>ev('cue',{s,last:true,tail:true,lang:''}),s);await p.evaluate(()=>ev('cueState','end'));await wait(150);assert.deepEqual(await p.locator('#live .s').allTextContents(),['ไปไหน','ก','ข'],'停止後還有兩句，都要留下來');
await p.evaluate(()=>ev('cue',{s:'x',last:true,tail:true,lang:''}));assert.equal(await p.locator('#live .s').count(),3);
assert.deepEqual(await p.evaluate(async()=>{await loadZh();return [hearText('請问車站 在 哪里','zh-TW'),hearText('請问車站在哪里','zh-CN'),hearText('日本 は 広い です、 Wi-Fi は OK','ja'),hearText('어디 있어요','ko'),hearText('18 歳 の 時 だっ た。 10 30 分','ja')]}),['請問車站在哪裡','请问车站在哪里','日本は広いです、 Wi-Fi は OK','어디 있어요','18歳の時だった。10 30分']);
// 語音翻譯自動分辨：大模型不會說是哪種語言，看文字；英文字母的交給翻譯服務判斷
await p.evaluate(()=>{back();S.text={from:'auto',to:'zh-TW'};S.recent=['ja'];drawLangs()});await p.click('#voice');await wait(80);assert.deepEqual((await log(p,'hearMic')).at(-1),['hearMic','big/']);await p.evaluate(()=>{ev('cueState','on');ev('cue',{s:'本日のおすすめ',last:true,lang:''})});await wait(300);assert.equal(await txt(p,'#from'),'偵測：日文');
await p.click('#voice');await wait(80);await p.evaluate(()=>{ev('cueState','on');ev('cue',{s:'Where is the station?',last:true,lang:''})});await wait(400);assert.equal(await txt(p,'#t'),'車站在哪裡？');assert.equal(await txt(p,'#from'),'偵測：英文');
await p.click('#voice');await wait(80);await p.evaluate(()=>{ev('cueState','on');ev('cue',{s:'请問附近有便利商店嗎？',last:true,lang:''})});await wait(400);assert.match(await txt(p,'#t'),/コンビニ/);
// 免按：兩邊都有快速模型就用快速的；有一邊沒有就用多語言，看是哪種文字；字母一樣的分不出來
await p.evaluate(()=>{S.talk={from:'zh-TW',to:'ja'}});await p.click('#openTalk');await p.click('#free');await wait(100);assert.deepEqual((await log(p,'hearMic')).at(-1),['hearMic','asr/auto']);await p.click('#free');
await p.evaluate(()=>{S.talk.to='th'});await p.click('#free');await wait(100);assert.deepEqual((await log(p,'hearMic')).at(-1),['hearMic','big/']);await p.evaluate(()=>{ev('cueState','on');ev('cue',{s:'ห้องน้ำอยู่ที่ไหน',last:true,lang:''})});await wait(200);assert.equal(await txt(p,'#sideB .t'),'ห้องน้ำอยู่ที่ไหน');
await p.evaluate(()=>{ev('spoken',null);ev('cue',{s:'请问附近有便利商店吗？',last:true,lang:''})});await wait(200);assert.equal(await txt(p,'#sideA .t'),'請問附近有便利商店嗎？');await p.click('#free');
await p.evaluate(()=>{S.talk={from:'zh-TW',to:'vi'}});await p.click('#free');await wait(100);await p.evaluate(()=>{ev('cueState','on');ev('cue',{s:'Nhà vệ sinh ở đâu?',last:true,lang:''})});await wait(200);assert.equal(await txt(p,'#sideB .t'),'Nhà vệ sinh ở đâu?');await p.click('#free');
await p.evaluate(()=>{S.talk={from:'en',to:'fr'}});await p.click('#free');await wait(50);assert.match(await txt(p,'#toast'),/一樣的字母/);await p.evaluate(()=>{S.talk={from:'zh-TW',to:'uk'}});await p.click('#free');await wait(50);assert.match(await txt(p,'#toast'),/還聽不懂烏克蘭文/);assert.deepEqual(p.errors,[]);
// 記憶體小的手機要先說；出國前準備寫清楚要哪個模型
p=await open('light',800,'index.html','window.RAM=5700');await p.click('#openSet');await sec(p,'ears');assert.match(await txt(p,'#earsRow'),/只有 6 GB，很可能跑不動/);await p.evaluate(()=>{S.ready='th';openSet('offline')});await wait(150);assert.match(await txt(p,'#ready'),/要多語言模型（879 MB）/);await p.locator('#ready > .act').click();await wait(100);assert.ok(!(await log(p,'getModel')).some(x=>x[1].startsWith('asr')),'879 MB 的不能順便下載');await own(MANY);assert.match(await txt(p,'#ready'),/已下載，但比較常聽錯/);assert.deepEqual(p.errors,[]);
// 字幕：知道手機裡有哪個模型之後才開始聽，只開始一次
p=await open('light',190,'overlay.html#caption',"window.HAVE="+JSON.stringify(MANY)+";localStorage.setItem('set',JSON.stringify({live:{from:'fr',to:'zh-TW'}}))");await wait(300);await p.evaluate(()=>ev('models',HAVE));await wait(60);assert.deepEqual(await log(p,'hear'),[['hear','big/French']]);await p.evaluate(()=>ev('cueState','slow'));assert.match(await txt(p,'#cap'),/太慢/);assert.deepEqual(p.errors,[]);
// 更新：兩個版本各抓各的檔案，順序不影響；可以換成另一個版本
const ASSETS=v=>[{name:`LiveTranslate-lite-chi828-v${v}.apk`,browser_download_url:'https://x/lite.apk'},{name:`LiveTranslate-chi828-v${v}.apk`,browser_download_url:'https://x/full.apk'}],got2=()=>log(p,'update').then(l=>l.at(-1)?.[1]);
p=await open();await p.evaluate(a=>{REL={tag_name:'v9.0.0',assets:a}},ASSETS('9.0.0'));await p.click('#openSet');await sec(p,'about');await p.evaluate(()=>checkUpdate(true));await wait(60);await p.locator('#about button',{hasText:'更新到'}).click();assert.equal(await got2(),'https://x/full.apk');
await sec(p,'ears');await p.locator('#edition button').click();await wait(100);assert.equal(await got2(),'https://x/full.apk','更新還在下載，不能再下載另一個');await p.evaluate(()=>ev('update',100));await p.locator('#edition button').click();await wait(100);assert.equal(await got2(),'https://x/lite.apk');await p.evaluate(()=>ev('update',100));
// 還沒有另一個版本、GitHub 上的比較舊（不能降版），都要說清楚
for(const [tag,a] of [['v9.0.0',ASSETS('9.0.0').slice(1)],['v1.0.0',ASSETS('1.0.0')]]){await p.evaluate(([t,a])=>{REL={tag_name:t,assets:a};U.other='';LOG.length=0},[tag,a]);await p.locator('#edition button').click();await wait(100);assert.equal(await got2(),undefined);assert.match(await txt(p,'#toast'),/還沒有另一個版本/)}
// 精簡版：看不到用不了的功能，其他照常
p=await open('light',800,'index.html','window.LITE_=1');await own(FAST,MANY);assert.equal(await which(),'      ','手機裡留著舊的模型也不能用');assert.deepEqual(await p.evaluate(()=>[LITE,Have.asr,Have.big]),[true,false,false]);
await p.click('#openTalk');assert.equal(await p.isVisible('#free'),false);await p.screenshot({path:'build/122-lite-talk.png'});await p.evaluate(()=>back());await p.click('#openCap');assert.match(await txt(p,'#floatModel'),/精簡版只能用麥克風聽/);assert.equal(await p.locator('#floatActs button').count(),1);await p.screenshot({path:'build/123-lite-cap.png'});await p.evaluate(()=>back());
await p.click('#openSet');await wait(150);assert.match(await txt(p,'#blocks [data-b="ears"]'),/這個版本沒有/);await sec(p,'ears');assert.equal(await p.isVisible('#useEars'),false);assert.equal(await p.isVisible('#earsMore'),false);assert.match(await txt(p,'#edition'),/換成完整版/);await p.screenshot({path:'build/124-lite-ears.png'});
await p.locator('#earsRow button').click();assert.deepEqual((await log(p,'dropModel')).map(x=>x[1]),['asr','asr-big']);await own([]);assert.equal(await p.isVisible('#earsRow'),false);
await p.evaluate(a=>{REL={tag_name:'v'+VERSION,assets:a}},ASSETS('x'));await p.locator('#edition button').click();await wait(100);assert.equal(await got2(),'https://x/full.apk');await p.evaluate(()=>ev('update',100));await p.evaluate(a=>{REL={tag_name:'v9.0.0',assets:a};U.at=0;LOG.length=0},ASSETS('9.0.0'));await sec(p,'about');assert.match(await txt(p,'#about'),/精簡版/);await p.evaluate(()=>checkUpdate(true));await wait(60);await p.locator('#about button',{hasText:'更新到'}).click();assert.equal(await got2(),'https://x/lite.apk');
await sec(p,'check');assert.equal(await p.evaluate(()=>TESTS.some(t=>t[0]==='離線語音模型')),false);await p.evaluate(()=>{ASR={error:14};openSet('packs')});await wait(200);assert.ok(!/離線語音模型/.test(await txt(p,'#packs')),'精簡版不能叫人去下載');await p.evaluate(()=>openSet('offline'));await wait(100);assert.ok(!/免按/.test(await txt(p,'#ready')));
await p.evaluate(()=>{while(view!=='text')back();S.live={from:'ja',to:'zh-TW'}});await p.click('#start');await wait(100);assert.equal((await log(p,'hearMic')).length,0);assert.equal((await log(p,'listen')).at(-1)[1],'ja-JP');await p.evaluate(()=>stopAll());assert.deepEqual(p.errors,[]);

// 繁轉簡：不能轉出罕用字，離線翻譯會看不懂
p=await open();assert.equal(await p.evaluate(async()=>{await loadZh();return Zh.t2s('晚餐吃什麼 老闆 兩隻 週末 幾點鐘 牛肉麵 頭髮 床 薑 針 濕 複製 著名 等著')}),'晚餐吃什么 老板 两只 周末 几点钟 牛肉面 头发 床 姜 针 湿 复制 著名 等着');
// 網路慢：先給離線的，連網的到了自動換上，紀錄也換
await p.evaluate(()=>{HAVE=['en-ja','en-zh','ja-en','zh-en'].flatMap(p=>Object.values(MODELS[p].f).flat().map(f=>p+'/'+f[0]));ev('models',HAVE);Offline.translate=async(q,from)=>({t:'離線的',r:'',src:from,local:true});NET='slow';S.text={from:'ja',to:'zh-TW'}});
await p.fill('#q','駅');await wait(3200);assert.equal(await txt(p,'#t'),'離線的');assert.match(await txt(p,'#via'),/等連網的結果/);await wait(2200);assert.equal(await txt(p,'#t'),'[駅]');assert.equal(await txt(p,'#via'),'');await wait(1200);assert.equal(await p.evaluate(()=>H[0].items[0].t),'[駅]');assert.equal(await p.evaluate(()=>onBackup()),false);
// 已經改打別的，晚到的結果不能蓋上來
await p.fill('#q','駅前');await wait(3200);await p.evaluate(()=>{NET=''});await p.fill('#q','出口');await wait(2500);assert.equal(await p.evaluate(()=>$('t').textContent!=='[駅前]'),true);
await p.evaluate(()=>{S.offline=true;return typed()});assert.equal(await p.isVisible('#goNet'),true);await p.screenshot({path:'build/130-gonet.png'});await p.click('#goNet');await wait(300);assert.equal(await txt(p,'#t'),'[出口]');assert.equal(await p.isVisible('#goNet'),false);assert.equal(await p.evaluate(()=>JSON.parse(localStorage.set).offline),false);assert.deepEqual(p.errors,[]);
if(MODEL_DIR&&fs.existsSync(MODEL_DIR+'/en-ja')){p=await open();await p.evaluate(()=>{HAVE=['en-ja','zh-en'].flatMap(p=>Object.values(MODELS[p].f).flat().map(f=>p+'/'+f[0]));ev('models',HAVE)});assert.match(await p.evaluate(async()=>(await Offline.translate('晚餐吃什麼','zh-TW','ja')).t),/夕食.*何.*食べ/)}

// 短句不靠離線模型猜；兩個畫面都要能用，別的句子照樣交給模型
for(const page of ['index.html','overlay.html#caption']){p=await open('light',800,page);assert.deepEqual(await p.evaluate(async()=>{Offline.use=async()=>{};Fx.call=async(k,a)=>'<'+a.pair+':'+a.text+'>';const o=[];for(const a of [['早安','zh-TW','ja'],['晚安。','zh-TW','ja'],['谢谢','zh-CN','ko'],['救命！','auto','en'],['おはようございます。','ja','zh-TW'],['Thank you!','en','zh-CN'],['早安','zh-TW','fr'],['早安大家','zh-TW','ja'],['這個多少錢','zh-TW','ja']])o.push((await Offline.run(...a)).t);return o}),['おはようございます','おやすみなさい','감사합니다','Help!','早安','谢谢','<en-fr:Good morning>','<en-ja:<zh-en:早安大家。>>','これはいくらですか？'])}

// 更新：關於裡要看得到進度、大小、速度和剩下時間；離開再回來還在；不能同時下載兩次；失敗可以重按
p=await open('dark');await p.evaluate(()=>{REL={tag_name:'v9.0.0',assets:[{name:'LiveTranslate-chi828-v9.0.0.apk',browser_download_url:'https://x/full.apk'},{name:'LiveTranslate-lite-chi828-v9.0.0.apk',browser_download_url:'https://x/lite.apk'}]};U.at=0;return checkUpdate()});
await p.click('#openSet');await sec(p,'about');assert.equal(await p.isVisible('#upBox'),false);await p.locator('#about button',{hasText:'更新到'}).click();assert.match(await txt(p,'#upBox'),/正在連線/);
await p.evaluate(()=>{UP.seen=[[Date.now()-2000,0]];ev('update',[4*1048576,40*1048576])});assert.match(await txt(p,'#upBox'),/10%，4\.0 MB \/ 40\.0 MB(2\.0|1\.9) MB\/s，剩 (18|19) 秒/);assert.equal(await p.getAttribute('#upBox i','aria-valuenow'),'10');await p.waitForTimeout(3600);await p.screenshot({path:'build/131-update.png'});
await wait(3500);assert.match(await txt(p,'#upBox'),/等待網路/,'卡住時不能一直顯示舊的速度');
await p.evaluate(()=>{UP.seen=[[Date.now()-1000,UP.done]];ev('update',[4*1048576+300*1024,40*1048576])});assert.match(await txt(p,'#upBox'),/(29\d|300) KB\/s，剩 \d+ 分鐘/);
await p.evaluate(()=>back());await p.evaluate(()=>back());assert.equal(await txt(p,'#upd'),'10%');await p.click('#upd');assert.equal((await log(p,'update')).length,1);
await p.click('#openSet');await sec(p,'about');assert.equal(await p.isVisible('#upBox'),true);await sec(p,'ears');assert.equal(await p.isVisible('#edUp'),true);
await p.evaluate(()=>ev('update',-1));assert.match(await txt(p,'#toast'),/下載失敗/);assert.equal(await p.isVisible('#edUp'),false);await sec(p,'about');await p.locator('#about button',{hasText:'更新到'}).click();assert.equal((await log(p,'update')).length,2);await p.evaluate(()=>{ev('update',[1,1]);ev('update',100)});assert.equal(await p.isVisible('#upBox'),false);assert.deepEqual(p.errors,[]);

// 離線翻譯：自動分辨語言、送進模型前的整理、告示和常用句
p=await open();assert.deepEqual(await p.evaluate(()=>['Où est la gare ?','Merci beaucoup','Wo ist der Bahnhof?','¿Dónde está el baño?','Quanto costa questo?','Onde fica o banheiro?','Nhà vệ sinh ở đâu?','Where is the station?','I am allergic to nuts','Pizza Margherita','営業中','撮影禁止','營業中','东京站在哪里','出口','早安','한국어'].map(q=>Offline.guess(q))),['fr','fr','de','es','it','pt','vi','en','en','en','ja','ja','zh-TW','zh-TW','zh-TW','zh-TW','ko']);
assert.deepEqual(await p.evaluate(async()=>{await loadZh();return ['冷氣太冷','我要一個便當','幾點可以進去','我不知道怎麼走','什麼都可以吃','可以給我一碗麵嗎','我要兩個麵包','鳳梨','好的！謝謝你們'].map(q=>forModel(q,'zh'))}),['空调太冷。','我要一个饭盒。','几点可以进去？','我不知道怎么走。','什么都可以吃。','可以给我一碗面条吗？','我要两个面包。','菠萝','好的！谢谢你们。']);
assert.deepEqual(await p.evaluate(async()=>{Offline.use=async()=>{};Fx.call=async(k,a)=>a.text.includes('亂')||a.text.includes('乱')?'<0xE5><0x96>Hello.':'Hello. <'+a.text+'>.';const o=[];for(const a of [['撮影禁止','auto','zh-TW'],['お持ち帰りですか？','ja','zh-TW'],['Sold out','en','zh-TW'],['Boarding pass, please','en','zh-CN'],['我的耳機壞了','zh-TW','ja'],['亂碼測試看看','zh-TW','en']])o.push((await Offline.run(...a)).t);return o}),['禁止拍照','外帶嗎？','賣完了','请出示登机证','イヤホンが壊れました','Hello']);
assert.equal(await p.evaluate(()=>SHORT.split('\n').every(l=>l.split('|').length===4&&l.split('|').every(x=>x.trim()))),true,'每一行都要有四種語言');assert.deepEqual(p.errors,[]);

// 離線模型：優先用離線時先載入；對話兩個方向都留著；記憶體小的只留 3 個；翻過的不用再翻
for(const [ram,max] of [[16000,4],[4000,3]]){p=await open('light',800,'index.html','window.RAM='+ram);await p.evaluate(()=>{window.LOADS=[];Fx.call=async(k,a)=>{if(k==='load')LOADS.push(a.pair);return k==='run'?'<'+a.text+'>':true};Fx.ready=Promise.resolve();S.offline=true;S.text={from:'zh-TW',to:'ja'};S.talk={from:'zh-TW',to:'ja'};
HAVE=['en-ja','en-zh','ja-en','zh-en'].flatMap(p=>Object.values(MODELS[p].f).flat().map(f=>p+'/'+f[0]));const f=fetch;window.fetch=(u,o)=>String(u).includes('/model/')?Promise.resolve(new Response(new Uint8Array(4))):f(u,o);ev('models',HAVE)});
await wait(1300);assert.deepEqual(await p.evaluate(()=>LOADS),['zh-en','en-ja'],'還沒打字就先載入');await p.click('#openTalk');await wait(1300);assert.equal(await p.evaluate(()=>Offline.loaded.length),max);
const n=await p.evaluate(async()=>{const a=LOADS.length;await translate('我們明天去看海','zh-TW','ja');await translate('明日は海へ行く','ja','zh-TW');await translate('後天去爬山看看','zh-TW','ja');return LOADS.length-a});assert.equal(n===0,max===4);
assert.equal(await p.evaluate(async()=>{let c=0;const f=Fx.call;Fx.call=(k,a)=>{if(k==='run')c++;return f(k,a)};await translate('後天去爬山看看','zh-TW','ja');return c}),0);assert.deepEqual(p.errors,[])}
// 中文字在按鈕裡要對齊中間
p=await open();await p.fill('#q','駅');await wait(500);assert.equal(await p.evaluate(()=>[...document.fonts].filter(f=>f.family==='Overpass').every(f=>f.ascentOverride==='100%')),true);

// 旅伴同步對話：App、轉送服務、對方的網頁一起跑（要先開 relay：npx wrangler dev，網址放在 RELAY_DEV）
p=await open('light',800);await p.click('#openTalk');await p.evaluate(()=>{window.RELAY_WS='ws://127.0.0.1:9'});await p.click('#talkRoom');await p.waitForFunction(()=>/重新連線中/.test($('roomNote').textContent));await p.click('#roomEnd');assert.equal(await p.evaluate(()=>R.on),false);assert.deepEqual(p.errors,[]);
if(process.env.RELAY_DEV){
  const W=process.env.RELAY_DEV,ctx=async(l,h=700)=>{const c=await b.newContext({viewport:{width:393,height:h},locale:l}),q=await c.newPage();q.errors=[];q.on('pageerror',e=>q.errors.push(e.message));return q};
  await p.evaluate(w=>{window.RELAY_WS=w;S.talk={from:'zh-TW',to:'ja'}},W.replace('http','ws'));await p.click('#talkRoom');await p.waitForFunction(()=>R.people===1);
  assert.match(await txt(p,'#roomNote'),/等對方加入/);await p.screenshot({path:'build/141-room-qr.png'});const link=await p.evaluate(()=>roomLink());assert.match(link,/^https:\/\/livetranslate-relay\.chi828\.workers\.dev\/#r=[\w-]{22}&k=[\w-]{43}&l=ja$/);
  const hash=link.slice(link.indexOf('#')),g=await ctx('ja-JP');await g.goto(W+'/'+hash);await p.waitForFunction(()=>R.guests.size===1);await wait(200);
  assert.match(await txt(p,'#roomNote'),/已加入 1 人/);assert.equal(await p.isVisible('#roomQr'),false,'有人加入就收起 QR code');assert.equal(await g.inputValue('#lang'),'ja');assert.equal(await g.isVisible('#note'),false);
  await p.fill('#roomIn','請問附近有便利商店嗎？');await p.click('#roomSend');await g.waitForSelector('.it .t');assert.equal(await txt(g,'.it .t'),'すみません、この近くにコンビニはありますか？');
  await g.fill('#q','次の駅はどこですか？');await g.click('#send');await p.waitForFunction(()=>document.querySelectorAll('.rm').length===2&&document.querySelectorAll('.rm')[1].textContent[0]!=='…');assert.match(await p.locator('.rm').nth(1).textContent(),/次の駅はどこですか/);
  await p.screenshot({path:'build/142-room.png'});await g.screenshot({path:'build/143-guest.png'});assert.equal(await p.evaluate(()=>H[0].items.length),2);assert.equal(await g.locator('.it').count(),2,'自己說的不能出現兩次');
  // 第二個人晚加入，用英文；前面的話要補上；大家都收得到
  const g2=await ctx('en-US');await g2.goto(W+'/'+hash);await g2.waitForFunction(()=>document.querySelectorAll('.it').length===2);await g2.selectOption('#lang','en');await g2.fill('#q','Where is the station?');await g2.click('#send');
  await p.waitForFunction(()=>R.its.length===3);await g.waitForFunction(()=>document.querySelectorAll('.it').length===3);assert.match(await txt(p,'#roomNote'),/已加入 2 人/);
  // 鑰匙不對的人看不到內容，也插不了話
  const bad=await ctx('en-US');await bad.goto(W+'/'+hash.replace(/k=[\w-]{4}/,'k=AAAA'));await wait(500);await bad.fill('#q','hack');await bad.click('#send');await wait(400);assert.equal(await p.evaluate(()=>R.its.length),3);assert.equal(await bad.locator('.it:not(.me)').count(),0);await bad.context().close();
  // 對方重新整理：看得到原本的對話；App 斷線會自己接回來，斷線時對方說的話也會補到
  await g.reload();await g.waitForFunction(()=>document.querySelectorAll('.it').length===3);assert.equal(await g.locator('.it.me').count(),1);
  await p.evaluate(()=>{R.tries=3;R.ws.close()});await wait(200);await g.fill('#q','出口はどこですか');await g.click('#send');await p.waitForFunction(()=>R.its.length===4,null,{timeout:12000});
  // 離開畫面還在連線；說話；結束後對方的網頁也結束
  await p.evaluate(()=>back());assert.equal(await txt(p,'#talkRoom'),'同步中');await p.click('#talkRoom');assert.equal(await p.locator('.rm').count(),4);
  await p.click('#roomMic');await wait(100);assert.equal((await log(p,'listen')).at(-1)[1],'zh-TW');await p.evaluate(()=>ev('partial','謝'));assert.equal(await p.inputValue('#roomIn'),'謝');await p.evaluate(()=>ev('final','謝謝'));await g.waitForFunction(()=>document.querySelectorAll('.it').length===5);assert.equal(await p.inputValue('#roomIn'),'');
  // 對話很長時有人加入：分幾則補送，不能因為太大一直斷線
  await p.evaluate(()=>{window.CL=[];const o=joinRelay;R.ws.addEventListener('close',e=>CL.push(e.code));translate_=translate;translate=async(t,f,to)=>({t:to+':'+t,src:f});return (async()=>{for(let i=0;i<20;i++)await roomSay('字'.repeat(300)+i)})()});
  const g3=await ctx('ko-KR');await g3.goto(W+'/'+hash);await g3.waitForFunction(()=>document.querySelectorAll('.it').length===20);assert.deepEqual(await p.evaluate(()=>CL),[]);assert.equal(await g3.locator('.it .t').first().textContent(),'ko:'+'字'.repeat(300)+0);
  // 一句 1000 字、三種語言；換語言時前面的話也要跟著換
  await p.evaluate(()=>roomSay('長'.repeat(1000)));await g3.waitForFunction(()=>document.querySelectorAll('.it').length===21);assert.deepEqual(await p.evaluate(()=>CL),[]);
  await g3.selectOption('#lang','fr');await g3.waitForFunction(()=>[...document.querySelectorAll('.it .t')].slice(-20).every(x=>x.textContent.startsWith('fr:')));assert.equal(await g3.locator('.it').count(),21);
  // 翻到一半才加入、翻不出來：先看到原文，譯文到了再換掉
  await p.evaluate(()=>{const o=fillFor;fillFor=async(i,l)=>{const w=[...l];await new Promise(r=>setTimeout(r,w.includes('vi')?1200:500));return o(i,w)};fill_=o;roomSay('中途')});const g4=await ctx('vi-VN');await g4.goto(W+'/'+hash);await g4.waitForFunction(()=>[...document.querySelectorAll('.it .t')].at(-1)?.textContent==='vi:中途',null,{timeout:9000});assert.deepEqual(await g4.evaluate(()=>[...document.querySelectorAll('.it')].map(x=>x.n)),await g4.evaluate(()=>[...document.querySelectorAll('.it')].map(x=>x.n).sort((a,b)=>a-b)),'順序不能亂');await p.evaluate(()=>{fillFor=fill_});
  await p.evaluate(()=>{const o=translate;translate=async()=>{throw Error('x')};return roomSay('翻不出來的').then(()=>{translate=o})});await g4.waitForFunction(()=>[...document.querySelectorAll('.it .t')].at(-1).textContent==='翻不出來的');
  // 有人離開：不再替他翻
  await g4.context().close();await g3.context().close();await p.waitForFunction(()=>R.guests.size===2&&!R.here,null,{timeout:9000});assert.deepEqual(await p.evaluate(()=>[...R.guests.values()].sort()),['en','ja']);
  // 沒有朗讀功能的瀏覽器不顯示喇叭
  const g5=await ctx('ja-JP');await g5.addInitScript(()=>Object.defineProperty(window,'speechSynthesis',{value:undefined}));await g5.goto(W+'/'+hash);await g5.waitForFunction(()=>document.querySelectorAll('.it').length>5);assert.equal(await g5.isVisible('#say'),false);assert.equal(await g.isVisible('#say'),true);assert.deepEqual([...g3.errors,...g4.errors,...g5.errors],[]);await g5.context().close();
  await p.evaluate(()=>{translate=translate_});
  await p.click('#roomEnd');await g.waitForFunction(()=>/終了/.test(document.querySelector('#note').textContent));assert.equal(await g.isDisabled('#send'),true);assert.equal(await p.evaluate(()=>view),'talk');assert.deepEqual([...p.errors,...g.errors,...g2.errors,...bad.errors],[]);await g.context().close();await g2.context().close();
  // 斷線時按結束、結束後馬上再邀請：對方都要知道結束了
  for(const how of ['斷線','馬上再邀請']){
    await p.evaluate(()=>openRoom());await p.waitForFunction(()=>R.people===1);const q=await ctx('ja-JP');await q.goto(W+'/#'+(await p.evaluate(()=>roomLink())).split('#')[1]);await p.waitForFunction(()=>R.guests.size===1);
    if(how==='斷線'){await p.evaluate(()=>{R.tries=5;R.ws.close()});await wait(200);await p.evaluate(()=>endRoom())}else await p.evaluate(()=>{endRoom();openRoom()});
    await q.waitForFunction(()=>/終了/.test(document.querySelector('#note').textContent),null,{timeout:8000});await q.context().close();
    if(how!=='斷線'){await p.waitForFunction(()=>R.people===1);assert.match(await txt(p,'#roomNote'),/等對方加入/);await p.evaluate(()=>endRoom())}
  }
  assert.deepEqual(p.errors,[]);
}
// 文件：Word 逐段翻、重複的只翻一次、存檔；純文字；PDF 一頁一頁
p=await open('light',800);await p.evaluate(()=>{S.text={from:'en',to:'zh-TW'};drawLangs();ev('doc',{name:'plan.docx',kind:'docx',pages:0})});await p.waitForFunction(()=>X.ps.length&&!X.busy);assert.equal(await p.evaluate(()=>X.ps.length),7);assert.match(await txt(p,'#docNote'),/翻好 7 \/ 7 段/);assert.match(await txt(p,'#docList'),/車站在哪裡？/);
assert.equal((await log(p,'google')).flatMap(x=>x[1].split('\n')).filter(x=>x==='Cash only').length,1);await p.screenshot({path:'build/144-doc.png'});
await p.click('#docSave');await wait(200);let sv=(await log(p,'saveDocx')).at(-1);assert.equal(sv[1],'plan-繁體中文.docx');fs.writeFileSync('build/out1.xml',sv[2]);await p.click('#docBoth');await p.click('#docSave');await wait(200);fs.writeFileSync('build/out2.xml',(await log(p,'saveDocx')).at(-1)[2]);
await p.evaluate(()=>{window.bytes_=bytes;fetch_=fetch;window.fetch=(u,o)=>String(u).endsWith('/doc.bin')?Promise.resolve(new Response(new TextEncoder().encode('Exit\r\n\r\nWhere is the station?'))):fetch_(u,o);ev('doc',{name:'a.txt',kind:'text',pages:0})});await p.waitForFunction(()=>X.kind==='text'&&X.ps.length&&!X.busy);await p.evaluate(()=>{X.both=false});await p.click('#docSave');assert.match((await log(p,'save')).at(-1)[2],/\n\n車站在哪裡？$/);
await p.evaluate(()=>{window.fetch=(u,o)=>String(u).endsWith('/doc.bin')?Promise.resolve(new Response(new Uint8Array([80,75,3,4,9,9]))):fetch_(u,o);ev('doc',{name:'x.docx',kind:'docx',pages:0})});await wait(200);assert.match(await txt(p,'#toast'),/只能翻/);assert.equal(await p.evaluate(()=>view),'text');
await p.evaluate(()=>ev('doc',{name:'m.pdf',kind:'pdf',pages:3}));await wait(60);assert.deepEqual((await log(p,'pdfPage')).at(-1),['pdfPage',0]);assert.equal(await p.isVisible('#pdfBar'),true);assert.equal(await p.isDisabled('#pdfPrev'),true);const had=await p.evaluate(()=>H.length);
await p.evaluate(()=>{readBlocks=async()=>[{text:'Exit',lines:[],x:5,y:5,w:60,h:20,box:[5,5,65,25]}];drawPhoto=()=>{};fillBlocks=async bs=>{bs[0].t='出口'};ev('pdfPage',0)});await wait(500);await p.click('#pdfNext');assert.deepEqual((await log(p,'pdfPage')).at(-1),['pdfPage',1]);assert.match(await txt(p,'#pdfNo'),/2 \/ 3 頁/);assert.equal(await p.evaluate(()=>H.length),had,'文件不留在紀錄');assert.equal((await log(p,'keepPhoto')).length,0);await p.screenshot({path:'build/145-pdf.png'});
await p.click('#gallery');assert.equal(await p.isVisible('#pdfBar'),false);assert.deepEqual(p.errors,[]);
// PDF 離開後才畫好、換頁後才到的舊頁，都不能搶畫面；分享進來的圖不能帶著 PDF 頁碼
await p.evaluate(()=>{ev('doc',{name:'m.pdf',kind:'pdf',pages:3});pdfGo(1);pdfGo(2);const n=P.seq;ev('pdfPage',1);window.SAME=n===P.seq;back();ev('pdfPage',2)});assert.equal(await p.evaluate(()=>SAME),true);assert.equal(await p.evaluate(()=>view),'text');
await p.evaluate(()=>ev('photo',null));await wait(100);assert.equal(await p.evaluate(()=>view),'photo');assert.equal(await p.isVisible('#pdfBar'),false);
// 舊編碼的文字檔
{const E={'zh-TW':['big5','b4baa86ea6e6afb8a662adfeb8cc'],x:0};const D=await p.evaluate(()=>{const h=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16)),out={};S.text.from='auto';
  out.gbk=decode(h('b3b5d5bed4dac4c4c0efa3bfced2cfebc8a5bbfab3a1'));out.kr=decode(h('bec8b3e7c7cfbcbcbfe42e20bfaac0cc20beeeb5f0c0d4b4cfb1ee3f'));out.sj=decode(h('897782cd82c782b182c582b782a98148'));out.b5=decode(h('a7daadcca6b3a440add3b0ddc344'));
  const u=[255,254];for(const c of 'Hi 車站')u.push(c.charCodeAt(0)&255,c.charCodeAt(0)>>8);out.u16=decode(new Uint8Array(u));out.u8=decode(new TextEncoder().encode('\ufeff車站'));try{decode(new Uint8Array([1,0,2,200]));out.bin='沒擋'}catch(e){out.bin='擋下'}return out});
assert.deepEqual(D,{gbk:'车站在哪里？我想去机场',kr:'안녕하세요. 역이 어디입니까?',sj:'駅はどこですか？',b5:D.b5,u16:'Hi 車站',u8:'車站',bin:'擋下'});assert.match(D.b5,/^我們有一個/)}
// Word：換行和定位點分開翻；附原文時分節和編號不能變兩份
{const M='http://schemas.openxmlformats.org/wordprocessingml/2006/main',P_=x=>'<w:p>'+x+'</w:p>';
await p.evaluate(([M,x])=>{X.xml=new DOMParser().parseFromString('<w:document xmlns:w="'+M+'"><w:body>'+x+'</w:body></w:document>','application/xml');X.ps=[];[...X.xml.getElementsByTagNameNS(M,'p')].forEach((q,at)=>pieces(q).forEach((ts,k)=>X.ps.push({s:ts.map(t=>t.textContent).join(''),t:'譯'+at+k,at,k})));X.kind='docx';X.name='a.docx';X.to='zh-TW';X.both=false;saveDoc();X.both=true;saveDoc()},[M,
  P_('<w:pPr><w:pStyle w:val="L"/><w:tabs><w:tab w:val="left" w:pos="9"/></w:tabs></w:pPr><w:r><w:t>Name</w:t><w:tab/><w:t>Da</w:t></w:r><w:r><w:t>te</w:t><w:br/><w:t>Hello</w:t></w:r>')+P_('<w:pPr><w:pStyle w:val="L"/><w:numPr><w:numId w:val="1"/></w:numPr><w:spacing w:after="1"/><w:sectPr/></w:pPr><w:bookmarkStart w:id="1" w:name="b"/><w:r><w:t>Exit</w:t><w:br w:type="page"/></w:r>')]);
assert.deepEqual(await p.evaluate(()=>X.ps.map(p=>p.s)),['Name','Date','Hello','Exit']);const [one,two]=(await log(p,'saveDocx')).slice(-2).map(x=>x[2]),n=(x,k)=>x.split(k).length-1;
assert.match(one,/譯00<\/w:t><w:tab\/><w:t[^>]*>譯01<\/w:t><\/w:r><w:r><w:t\/><w:br\/><w:t[^>]*>譯02/);assert.equal(n(one,'<w:p>'),2);
assert.deepEqual([n(two,'<w:p>'),n(two,'<w:sectPr'),n(two,'w:val="1"/></w:numPr>'),n(two,'bookmarkStart'),n(two,'w:type="page"')],[4,1,1,1,1]);assert.ok(two.lastIndexOf('<w:sectPr')>two.indexOf('Exit')&&two.indexOf('譯10')>two.lastIndexOf('<w:sectPr'));assert.match(two,/<w:pStyle w:val="L"\/><w:numPr><w:numId w:val="0"\/><\/w:numPr><w:spacing/)}
assert.deepEqual(p.errors,[]);
// 菜單說明：沒有連結 AI 就帶去設定；問過的不再問；回應不對要說
p=await open('dark',800);await p.evaluate(()=>whatIs({s:'もつ鍋'}));assert.match(await txt(p,'#toast'),/先連結/);assert.equal(await p.evaluate(()=>SB),'engine');
await p.evaluate(()=>{S.engine='gemini';back();back();window.AIRAW=JSON.stringify({what:'牛或豬內臟煮的火鍋',made:['牛小腸','高麗菜'],taste:'濃郁',allergens:'大豆、小麥'});return whatIs({s:'もつ鍋'})});assert.match(await txt(p,'#whatText'),/內臟.*牛小腸、高麗菜.*大豆、小麥.*一定要問店員/);await p.screenshot({path:'build/146-what.png'});const c0=(await log(p,'api')).length;await p.evaluate(()=>back());assert.equal(await p.isVisible('#what'),false);await p.evaluate(()=>whatIs({s:'もつ鍋'}));assert.equal((await log(p,'api')).length,c0);
await p.evaluate(()=>{$('whatClose').click();window.AIRAW='壞掉';return whatIs({s:'唐揚げ'})});assert.match(await txt(p,'#whatText'),/問不到/);assert.equal(await p.evaluate(()=>Object.keys(D2).length),1);assert.deepEqual(p.errors,[]);
// 複習收藏：記得的改天再來，忘了的過幾張再出現
p=await open('light',800,'index.html',"localStorage.setItem('fav',JSON.stringify([1,2,3,4].map(i=>({s:'原文'+i,t:'譯文'+i,r:'',from:'zh-TW',to:'ja'}))))");await p.click('#openPhr');await p.locator('#cats button',{hasText:'收藏'}).click();assert.match(await txt(p,'#goCards'),/今天 4 張/);await p.click('#goCards');assert.equal(await p.isVisible('#cardAns'),false);assert.equal(await txt(p,'#cardT'),'');await p.screenshot({path:'build/147-card.png'});
const c1=await txt(p,'#cardS');await p.click('#cardShow');assert.match(await txt(p,'#cardT'),/譯文/);await p.screenshot({path:'build/148-card2.png'});await p.click('#cardNo1');for(let i=0;i<3;i++){assert.notEqual(await txt(p,'#cardS'),c1);await p.click('#cardShow');await p.click('#cardYes')}assert.equal(await txt(p,'#cardS'),c1,'忘了的要再出現');await p.click('#cardShow');await p.click('#cardYes');assert.match(await txt(p,'#cardEnd'),/複習完了，共 4 張/);
await p.click('#cardBack');assert.match(await txt(p,'#goCards'),/再練一次/);assert.equal(await p.evaluate(()=>F.every(f=>f.box===1&&f.due>Date.now())),true);await p.evaluate(()=>{for(let i=0;i<5;i++){openCards(true);while(C.now)gradeCard(true)}});assert.equal(await p.evaluate(()=>F.every(f=>f.box===1)),true,'同一天再練不能往後排');await p.evaluate(()=>{cat=0;openPhr()});assert.equal(await p.evaluate(()=>isFav({s:'原文1',t:'譯文1',to:'ja'})),true);assert.deepEqual(p.errors,[]);
// 小工具和快速設定按鈕
await p.evaluate(()=>ev('go','text'));assert.equal(await p.evaluate(()=>view),'text');await p.evaluate(()=>ev('go','talk'));assert.equal(await p.evaluate(()=>view),'talk');

// 認字在背景跑：一條、兩條、不能開背景時，認出來的字要一樣；放掉後能再載入；認到一半不能放掉
p=await open('light',800);
{const W0=await p.evaluate(async()=>{const im=new Image();im.crossOrigin='';im.src='https://appassets.androidplatform.net/photo.jpg';await im.decode();const go=async()=>(await ocrImage(im)).map(x=>x.text).join('|'),out={};
  N.ram=()=>4000;out.one=await go();out.n1=[Ocr.team.length,Ocr.worker];ocrFree();
  N.ram=()=>12000;Object.defineProperty(navigator,'hardwareConcurrency',{value:8});await loadOcr();await Ocr.more;out.n2=[Ocr.team.length,Ocr.worker];out.two=await go();ocrFree();out.free=Ocr.team.length;
  const st=setTimeout;let rest;window.setTimeout=(g,ms,...a)=>ms===300000?(rest=g,0):st(g,ms,...a);N.ram=()=>4000;const run=go();await new Promise(r=>st(r,600));rest();out.busy=await run;out.kept=Ocr.team.length;rest();out.rested=Ocr.team.length;window.setTimeout=st;
  window.Worker=class{constructor(){throw Error('不給開')}};out.main=await go();out.n0=[Ocr.team.length,Ocr.worker];return out});
assert.match(W0.one,/唐揚げ定食\|980円/);assert.deepEqual([W0.two,W0.busy,W0.main],[W0.one,W0.one,W0.one]);assert.deepEqual([W0.n1,W0.n2,W0.n0,W0.free,W0.kept,W0.rested],[[1,true],[2,true],[1,false],0,1,0]);assert.deepEqual(p.errors,[])}
// 匯率：有舊的先用、在背景更新，同時只問一次；太舊或沒有才等
p=await open('light',800);
assert.deepEqual(await p.evaluate(async()=>{const h=N.http;let n=0,done;N.http=(id,u,b)=>/er-api/.test(u)?(n++,done=()=>rx(id,200,JSON.stringify({result:'success',time_last_update_unix:1,rates:{JPY:5}}))):h.call(N,id,u,b);const quick=q=>Promise.race([q.then(()=>'馬上'),new Promise(r=>setTimeout(()=>r('要等'),60))]),out=[];
  rateAsk=null;rate={at:Date.now()-20*36e5,day:1,r:{JPY:4}};out.push(await quick(loadRate()),await quick(loadRate()),n,rate.r.JPY);done();await new Promise(r=>setTimeout(r,20));out.push(rate.r.JPY);
  rateAsk=null;rate={at:Date.now()-90*36e5,day:1,r:{JPY:4}};out.push(await quick(loadRate()));done();rateAsk=null;rate=null;out.push(await quick(loadRate()));done();return out}),['馬上','馬上',1,4,5,'要等','要等']);assert.deepEqual(p.errors,[]);

// 紀錄很多時先畫 50 筆，往下捲再補
p=await open('light',800,'index.html',"localStorage.setItem('hist',JSON.stringify(Array.from({length:180},(_,i)=>({n:'n'+i,at:Date.now()-i*6e4,k:'text',from:'zh-TW',to:'ja',items:[{s:'原文'+i,t:'訳'+i}]}))))");await p.click('#openHist');assert.equal(await p.locator('#hist .item').count(),50);
for(let i=0;i<8;i++){await p.evaluate(()=>{$('hist').scrollTop=1e9});await wait(60)}assert.equal(await p.locator('#hist .item').count(),180);assert.match(await p.locator('#hist .item').last().textContent(),/原文179/);await p.fill('#histFind','原文17');await wait(300);assert.equal(await p.locator('#hist .item').count(),11);assert.deepEqual(p.errors,[]);

// 螢幕翻譯：點一句看原文、唸、複製；點空白處和看原圖都會收起來
p=await open('light',800,'overlay.html#screen');await wait(500);await p.evaluate(()=>ev('shot'));await p.waitForFunction(()=>P.blocks.length,null,{timeout:60000});await wait(100);
const at=t=>p.evaluate(t=>{const b=P.blocks.find(b=>b.text===t),c=$('pic'),k=Math.min(c.clientWidth/c.width,c.clientHeight/c.height);return [(c.clientWidth-c.width*k)/2+b.cx*k,(c.clientHeight-c.height*k)/2+b.cy*k]},t);
const xy=await at('唐揚げ定食');await p.mouse.click(...xy);await wait(60);assert.equal(await txt(p,'#info .s'),'唐揚げ定食');assert.equal(await txt(p,'#info .t'),'炸雞定食');await p.screenshot({path:'build/113-ov-tap.png'});
await p.click('#iSay');assert.deepEqual((await log(p,'speak')).at(-1).slice(1,3),['炸雞定食','zh-TW']);await p.click('#iOrig');assert.deepEqual((await log(p,'speak')).at(-1).slice(1,3),['唐揚げ定食','ja-JP']);await p.click('#iCopy');assert.equal((await log(p,'copy')).at(-1)[1],'唐揚げ定食\n炸雞定食');
await p.mouse.click(8,200);await wait(60);assert.equal(await p.isVisible('#info'),false);await p.mouse.click(...xy);await p.click('#flip');assert.equal(await p.isVisible('#info'),false);assert.deepEqual(p.errors,[]);
}

await b.close();console.log('全部通過');
