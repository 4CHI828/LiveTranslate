'use strict';
/* 離線翻譯：模型都是「某語言↔英文」，其他組合經過英文轉一次。
   模型由 Core.java 下載、核對校驗碼後放在手機裡，這裡只負責載入和翻譯。 */
const LOCAL='https://appassets.androidplatform.net/';
const bytes=async p=>{const r=await fetch(LOCAL+p);if(!r.ok)throw Error(p);return new Uint8Array(await r.arrayBuffer())};

/* ---- 簡繁轉換（OpenCC 字典） ---- */
const Zh={ready:null,s2t:null,t2s:null};
function loadZh(){
  return Zh.ready||=(async()=>{
    const gz=new Blob([await bytes('zh/s2t.dat')]).stream().pipeThrough(new DecompressionStream('gzip'));
    const all=[0,1,2,3].map(()=>({map:new Map(),max:1}));
    for(const l of (await new Response(gz).text()).split('\n')){
      const [n,a,b]=l.split('\t');if(b===undefined)continue;
      const t=all[n];t.map.set(a,b);t.max=Math.max(t.max,a.length);
    }
    const tables=all.slice(0,3),back=all[3].map;
    const run=(s,t)=>{let o='';for(let i=0;i<s.length;){let n=Math.min(t.max,s.length-i),h;for(;n>0;n--)if((h=t.map.get(s.substr(i,n)))!==undefined)break;if(n>0){o+=h;i+=n}else o+=s[i++]}return o};
    Zh.s2t=s=>tables.reduce(run,s).replace(/臺/g,'台');
    // 繁轉簡是另一張單字表。不能把上面的反過來用：有些字會變成罕用字（吃→喫、麼→幺），翻譯模型就看不懂了
    Zh.t2s=s=>[...s.replace(/(?<![顯顕土原編專巨名])著(?![名作者稱述])/g,'着')].map(c=>back.get(c)||c).join('');
  })();
}

/* ---- 翻譯引擎：在背景執行緒跑，畫面才不會卡 ---- */
function fxCore(){ // 這段會原封不動搬到 Worker 裡執行，不能用到外面的東西
  const E=new Map();let fx;
  return {
    init:({wasm})=>{fx=loadFx(wasm);return true},
    load:({pair,model,sv,tv,lex})=>{E.set(pair,new fx.Translator(model,sv,tv,lex));return true},
    run:({pair,text})=>E.get(pair).translate_long(text),
    free:({pair})=>{const e=E.get(pair);if(e)e.free();E.delete(pair);return true},
  };
}
const Fx={call:null,ready:null};
function startFx(){
  return Fx.ready||=(async()=>{
    const wasm=await bytes('fx/fxtranslate.wasm');
    try{
      const glue=new TextDecoder().decode(await bytes('fx/fxtranslate.js'));
      const w=new Worker(URL.createObjectURL(new Blob([glue+';const C=('+fxCore+')();onmessage=e=>{const{id,k,a}=e.data;try{postMessage({id,v:C[k](a)})}catch(x){postMessage({id,e:String(x)})}}'],{type:'text/javascript'})));
      const wait=new Map();let n=0;
      w.onmessage=({data:d})=>{const p=wait.get(d.id);wait.delete(d.id);d.e?p[1](Error(d.e)):p[0](d.v)};
      const call=(k,a,move=[])=>new Promise((ok,no)=>{wait.set(++n,[ok,no]);w.postMessage({id:n,k,a},move)});
      await Promise.race([call('init',{wasm}),new Promise((_,no)=>{w.onerror=()=>no(Error('worker'));setTimeout(()=>no(Error('worker 沒有回應')),8000)})]);
      Fx.call=call;Fx.worker=true;
    }catch(e){ // 這個 WebView 不能開背景執行緒，就在畫面執行緒跑
      N.log('離線翻譯改在前景執行：'+e.message);
      const C=fxCore();C.init({wasm});Fx.call=async(k,a)=>C[k](a);
    }
  })().catch(e=>{Fx.ready=null;throw e});
}

/* ---- 翻譯 ---- */
const Offline={
  have:new Set(),loaded:[],
  base:c=>({'zh-TW':'zh','zh-CN':'zh'}[c]||c),
  guess:q=>/[\u4e00-\u9fff]/.test(q)&&!/[\u3040-\u30ff\uac00-\ud7af]/.test(q)&&jaOnly(q)?'ja':/[\u3040-\u30ff]/.test(q)?'ja':/[\uac00-\ud7af]/.test(q)?'ko':/[\u4e00-\u9fff]/.test(q)?'zh-TW':/[\u0400-\u04ff]/.test(q)?'ru':/[\u0600-\u06ff]/.test(q)?'ar':/[\u0e00-\u0e7f]/.test(q)?'th':/[\u0900-\u097f]/.test(q)?'hi':/[\u0370-\u03ff]/.test(q)?'el':latin(q),
  route(from,to){const a=this.base(from),b=this.base(to);return a===b?[]:a==='en'?['en-'+b]:b==='en'?[a+'-en']:[a+'-en','en-'+b]},
  can(q,from,to){return this.have.size>0&&this.route(from==='auto'?this.guess(q):from,to).every(p=>this.have.has(p))},
  async use(pair){
    await startFx();
    if(this.loaded.includes(pair)){this.loaded=[...this.loaded.filter(p=>p!==pair),pair];return} // 最近用過的放最後
    while(this.loaded.length>=(N.ram?.()>5500?4:3))await Fx.call('free',{pair:this.loaded.shift()}); // 每個約 100 MB；外文和中文互翻要 4 個，少一個的話對話時每次換人都要重新載入
    const f=MODELS[pair].f,part=async k=>{const ps=await Promise.all(f[k].map(p=>bytes('model/'+pair+'/'+p[0]))),o=new Uint8Array(ps.reduce((n,p)=>n+p.length,0));let i=0;for(const p of ps){o.set(p,i);i+=p.length}return o};
    const sv=await part(f.vocab?'vocab':'srcvocab'),tv=f.vocab?sv.slice():await part('trgvocab'),model=await part('model'),lex=await part('lex');
    await Fx.call('load',{pair,model,sv,tv,lex},[model.buffer,sv.buffer,tv.buffer,lex.buffer]);this.loaded.push(pair);
  },
  /** 一次只翻一段，避免同時載入好幾個模型 */
  translate(q,from,to){return this.last=(this.last||Promise.resolve()).catch(()=>{}).then(()=>this.run(q,from,to))},
  /** 先把模型載入好，第一句才不用等 */
  warm(from,to){if(this.can('',from,to))this.last=(this.last||Promise.resolve()).then(async()=>{for(const p of this.route(from,to))await this.use(p)}).catch(()=>{})},
  async run(q,from,to){
    const src=from==='auto'?this.guess(q):from;
    if(this.base(src)==='zh'||this.base(to)==='zh')await loadZh();
    const out=[];
    for(const line of q.split('\n')){
      let t=line.trim(),way=this.route(src,to);
      const s=t&&way.length&&shortOf(t,this.base(src),this.base(to));
      if(s?.t){out.push(to==='zh-CN'?Zh.t2s(s.t):s.t);continue}
      if(s){t=s.en;way=way.slice(1)}
      const plain=!/[\p{P}\p{S}]$/u.test(t);
      if(!s&&t)t=forModel(t,this.base(src));
      if(t)for(const p of way){await this.use(p);t=await Fx.call('run',{pair:p,text:t})}
      t=t.replace(/<0x[0-9A-F]{2}>/g,'').trim();if(plain&&t.length>1)t=t.replace(/([^.。])[.。]$/,'$1'); // 模型吐出的亂碼、自己補的句點
      if(this.base(to)==='zh'){
        t=t.replace(/([\u4e00-\u9fff」』）])\s*([,?!:;])\s*/g,(m,a,b)=>a+{',':'，','?':'？','!':'！',':':'：',';':'；'}[b]);
        if(to==='zh-TW')t=Zh.s2t(t).replace(/公交車/g,'公車').replace(/早上好/g,'早安').replace(/地鐵站/g,'捷運站');
      }
      out.push(t);
    }
    return {t:out.join('\n'),r:'',src,local:true};
  },
};
/** 要讓某語言能離線翻，需要哪些模型（中文是一定要的） */
const offlineNeeds=c=>{const b=Offline.base(c);return [...new Set([b+'-en','en-'+b,'zh-en','en-zh'])].filter(p=>MODELS[p])};

/* ---- 手機裡有哪些模型（ev('models') 的清單），兩個畫面共用 ---- */
const Have={asr:false,big:false,ocr:new Set()};
/** 精簡版：沒有離線語音模型，只能用手機的語音辨識 */
const LITE=N.edition()==='lite';
function setModels(list){
  const have=new Set(list);
  Have.left=['asr','asr-big'].filter(k=>list.some(f=>f.startsWith(k+'/')));
  Have.asr=!LITE&&have.has('asr/model.int8.onnx')&&have.has('asr/tokens.txt');
  Have.big=!LITE&&BIG_FILES.every(f=>have.has('asr-big/'+f));
  Have.ocr=new Set(Object.keys(OCRX).filter(k=>have.has('ocr-'+k+'/rec.onnx')));
  Offline.have=new Set(Object.keys(MODELS).filter(p=>Object.values(MODELS[p].f).flat().every(f=>have.has(p+'/'+f[0]))));
}
/* ---- 離線語音模型：小的（SenseVoice）快，會說出是哪種語言；大的（Qwen3-ASR）語言多，但慢，不會說是哪種語言 ---- */
const BIG_FILES=['conv_frontend.onnx','encoder.int8.onnx','decoder.int8.onnx','vocab.json','merges.txt','tokenizer_config.json'];
const HEAR=LITE?{}:{'zh-TW':'zh','zh-CN':'zh',yue:'yue',en:'en',ja:'ja',ko:'ko'};
const BIG=LITE?{}:{'zh-TW':'Chinese','zh-CN':'Chinese',yue:'Cantonese',en:'English',ja:'Japanese',ko:'Korean',th:'Thai',vi:'Vietnamese',id:'Indonesian',ms:'Malay',tl:'Filipino',fr:'French',de:'German',es:'Spanish',it:'Italian',pt:'Portuguese',ru:'Russian',tr:'Turkish',ar:'Arabic',hi:'Hindi',nl:'Dutch',pl:'Polish',cs:'Czech',hu:'Hungarian',ro:'Romanian',el:'Greek',sv:'Swedish',da:'Danish',fi:'Finnish'};
/** 實測常聽錯，或還沒有錄音可以測的語言 */
const WEAK='th hu ro el sv da fi ms tl'.split(' ');
/** 這種語言現在用哪個模型聽：'asr/ja'、'big/Japanese'；auto 是自動分辨；空的代表聽不懂或還沒下載 */
function earFor(c){
  if(c==='auto')return Have.big?'big/':Have.asr?'asr/auto':'';
  const small=Have.asr&&HEAR[c];
  return Have.big&&BIG[c]&&(S.fine||!small)?'big/'+BIG[c]:small?'asr/'+small:'';
}
/** 小模型只會輸出簡體，大模型簡繁混著出；中日文的字中間多出來的空格也拿掉 */
function hearText(t,c){
  t=t.replace(/([\u3000-\u30ff\u4e00-\u9fff\uff00-\uffef])\s+(?=[\d\u3000-\u30ff\u4e00-\u9fff\uff00-\uffef])|(\d)\s+(?=[\u3000-\u30ff\u4e00-\u9fff])/g,'$1$2');
  return c==='zh-TW'&&Zh.s2t?Zh.s2t(t):c==='zh-CN'&&Zh.t2s?Zh.t2s(t):t;
}
