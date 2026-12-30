'use strict';
/* 離線認字：PP-OCRv6 small（找文字位置 + 認字）用 onnxruntime-web 執行。
   模型和執行檔在 assets/ocr/，由 MainActivity 以 OCR_BASE 這個網址提供。 */
const OCR_BASE='https://appassets.androidplatform.net/ocr/';
// 內建模型認不得的文字，另外下載（PP-OCRv5，RapidOCR 官方檔）
const OCRX={
  ko:{file:'korean',name:'韓文',mb:13,sha:'cd6e2ea50f6943ca7271eb8c56a877a5a90720b7047fe9c41a2e541a25773c9b',codes:['ko']},
  th:{file:'th',name:'泰文',mb:8,sha:'de541dd83161c241ff426f7ecfd602a0ba77d686cf3ab9a6c255ea82fd08006e',codes:['th']},
  cy:{file:'cyrillic',name:'俄文、烏克蘭文等',mb:8,sha:'90f761b4bfcce0c8c561c0cb5c887b0971d3ec01c32164bdf7374a35b0982711',codes:['ru','uk','bg','sr','mk','be','kk','ky','tg','mn','tt']},
  el:{file:'el',name:'希臘文',mb:8,sha:'b4368bccd557123c702b7549fee6cd1e94b581337d1c9b65310f109131542b7f',codes:['el']},
  ta:{file:'ta',name:'坦米爾文',mb:8,sha:'a42448808b7dea87597336f12438935f40353f1949e8360acd9e06b4da21bfe1',codes:['ta']},
  te:{file:'te',name:'泰盧固文',mb:8,sha:'a3690451b50028a09a3316a1274f7c05728151ea3f8fd392696397a7fefcbd92',codes:['te']},
};
const ocrNeed=code=>Object.keys(OCRX).find(k=>OCRX[k].codes.includes(code))||null;
const ocrFiles=k=>[['rec.onnx',`https://www.modelscope.cn/models/RapidAI/RapidOCR/resolve/v3.10.0/onnx/PP-OCRv5/rec/${OCRX[k].file}_PP-OCRv5_rec_mobile.onnx`,0,OCRX[k].sha]];
/* 模型在背景執行緒跑，畫面才不會卡；記憶體夠的手機開兩條，一人認一半 */
function ocrCore(){ // 這段會原封不動搬到 Worker 裡執行，不能用到外面的東西
  const M={},run=async(s,data,h,w)=>(await s.run({[s.inputNames[0]]:new ort.Tensor('float32',data,[1,3,h,w])}))[s.outputNames[0]];
  return {
    init:({wasm,mjs})=>{ort.env.wasm.numThreads=1;ort.env.wasm.wasmBinary=wasm;ort.env.wasm.wasmPaths={mjs:URL.createObjectURL(new Blob([mjs],{type:'text/javascript'}))};return true}, // WebView 不支援多執行緒 wasm
    load:async({k,model,chars})=>{M[k]={s:await ort.InferenceSession.create(model,{executionProviders:['wasm']}),chars};return true},
    find:async({data,h,w})=>(await run(M.det.s,data,h,w)).data,
    read:async({k,data,h,w})=>{
      const {s,chars}=M[k],o=await run(s,data,h,w),[,T,C]=o.dims,p=o.data;if(C!==chars.length)throw Error('認字模型和字表不合');
      let text='',score=0,n=0,last=0;
      for(let t=0;t<T;t++){
        let best=0,v=-1;for(let j=0,q=t*C;j<C;j++,q++)if(p[q]>v){v=p[q];best=j}
        if(best&&best!==last){text+=chars[best];score+=v;n++}
        last=best;
      }
      return {text,score:n?score/n:0};
    },
  };
}
const Ocr={ready:null,team:[],idle:0,worker:false};
/** 一條背景執行緒；has 是已經載入的模型 */
async function ocrWorker(js,wasm,mjs){
  const w=new Worker(URL.createObjectURL(new Blob([js+';const C=('+ocrCore+')();onmessage=async e=>{const{id,k,a}=e.data;try{const v=await C[k](a);postMessage({id,v},v.buffer?[v.buffer]:[])}catch(x){postMessage({id,e:String(x)})}}'],{type:'text/javascript'})));
  const wait=new Map();let n=0;
  w.onmessage=({data:d})=>{const p=wait.get(d.id);wait.delete(d.id);d.e?p[1](Error(d.e)):p[0](d.v)};
  const call=(k,a,move=[])=>new Promise((ok,no)=>{wait.set(++n,[ok,no]);w.postMessage({id:n,k,a},move)});
  w.onerror=()=>{for(const p of wait.values())p[1](Error('認字中斷'));wait.clear();ocrFree()};
  try{await Promise.race([call('init',{wasm,mjs}),new Promise((_,no)=>setTimeout(()=>no(Error('worker 沒有回應')),8000))])}catch(e){w.terminate();throw e}
  return {call,has:new Map(),end:()=>w.terminate()};
}
function ocrUse(w,k){
  if(!w.has.has(k))w.has.set(k,(async()=>{
    const [model,dict]=await Promise.all([bytes(k==='det'?'ocr/det.onnx':k==='main'?'ocr/rec.onnx':'model/ocr-'+k+'/rec.onnx'),k==='det'?null:bytes(k==='main'?'ocr/chars.txt':'ocr/dict-'+k+'.txt')]);
    return w.call('load',{k,model,chars:dict&&['',...new TextDecoder().decode(dict).replace(/\n$/,'').split('\n'),' ']},[model.buffer]);
  })().catch(e=>{w.has.delete(k);throw e}));
  return w.has.get(k);
}
function loadOcr(){
  ocrRest();
  return Ocr.ready||=(async()=>{
    const [js,mjs,wasm]=await Promise.all(['ort.wasm.min.js','ort-wasm-simd-threaded.mjs','ort-wasm-simd-threaded.wasm'].map(f=>bytes('ocr/'+f)));
    const text=b=>new TextDecoder().decode(b),start=()=>ocrWorker(text(js),wasm,text(mjs));
    try{
      const w=await start();Ocr.team=[w];Ocr.worker=true;
      if(N.ram?.()>5500&&navigator.hardwareConcurrency>=4)Ocr.more=start().then(async x=>{await ocrUse(x,'main');Ocr.worker&&Ocr.team[0]===w?Ocr.team.push(x):x.end()}).catch(()=>{}); // 晚一點好也沒關係，好了就加入
    }catch(e){ // 這個 WebView 不能開背景執行緒，就在畫面執行緒跑
      N.log('認字改在前景執行：'+e.message);
      await new Promise((ok,no)=>{const s=document.createElement('script');s.src=OCR_BASE+'ort.wasm.min.js';s.onload=ok;s.onerror=()=>no(Error('ort'));document.head.append(s)});
      const C=ocrCore();ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=OCR_BASE;Ocr.team=[{call:async(k,a)=>C[k](a),has:new Map(),end(){}}];Ocr.worker=false;
    }
    await Promise.all([ocrUse(Ocr.team[0],'det'),ocrUse(Ocr.team[0],'main')]);
  })().catch(e=>{ocrFree();throw e});
}
/** 模型約佔幾百 MB，5 分鐘沒用就放掉，下次再載入 */
function ocrFree(){clearTimeout(Ocr.idle);for(const w of Ocr.team)w.end();Object.assign(Ocr,{ready:null,team:[],worker:false})}
function ocrRest(){clearTimeout(Ocr.idle);Ocr.idle=setTimeout(()=>Ocr.busy?ocrRest():Ocr.worker&&ocrFree(),300000)}
const canvasOf=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
// 畫布 → 模型輸入（BGR、-1 到 1）；padTo 是補零後的寬度
function tensorOf(ctx,w,h,padTo=w){
  const p=ctx.getImageData(0,0,w,h).data,f=new Float32Array(3*h*padTo),n=h*padTo;
  for(let y=0,i=0;y<h;y++)for(let x=0,o=y*padTo;x<w;x++,o++,i+=4){f[o]=p[i+2]/127.5-1;f[o+n]=p[i+1]/127.5-1;f[o+2*n]=p[i]/127.5-1}
  return {data:f,h,w:padTo};
}

/** 點集合的最小外接矩形 {cx,cy,w,h,ux,uy}；(ux,uy) 是寬的方向，永遠偏水平。 */
function minRect(pts){
  pts.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const cross=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
  const half=ps=>{const s=[];for(const p of ps){while(s.length>1&&cross(s.at(-2),s.at(-1),p)<=0)s.pop();s.push(p)}s.pop();return s};
  const hull=[...half(pts),...half(pts.slice().reverse())];
  let best=null;
  for(let i=0;i<hull.length;i++){
    const a=hull[i],b=hull[(i+1)%hull.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!len)continue;
    const ux=(b[0]-a[0])/len,uy=(b[1]-a[1])/len;let x0=1/0,x1=-1/0,y0=1/0,y1=-1/0;
    for(const [x,y] of hull){const p=x*ux+y*uy,q=y*ux-x*uy;x0=Math.min(x0,p);x1=Math.max(x1,p);y0=Math.min(y0,q);y1=Math.max(y1,q)}
    const w=x1-x0,h=y1-y0;
    if(!best||w*h<best.w*best.h){const p=(x0+x1)/2,q=(y0+y1)/2;best={cx:p*ux-q*uy,cy:p*uy+q*ux,w,h,ux,uy}}
  }
  if(!best)return null;
  if(Math.abs(best.uy)>Math.abs(best.ux))best={...best,w:best.h,h:best.w,ux:-best.uy,uy:best.ux};
  if(best.ux<0){best.ux*=-1;best.uy*=-1}
  return best;
}

/** 文字機率圖 → 文字框（DB 後處理）。 */
function findBoxes(prob,W,H){
  const on=new Uint8Array(W*H);
  for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i++)if(prob[i]>.3){on[i]=1;if(x+1<W)on[i+1]=1;if(y+1<H)on[i+W]=1;if(x+1<W&&y+1<H)on[i+W+1]=1}
  const out=[],stack=[];
  for(let s=0;s<on.length;s++){
    if(on[s]!==1)continue;
    let sum=0,n=0;const rows=new Map();
    stack.push(s);on[s]=2;
    while(stack.length){
      const i=stack.pop(),x=i%W,y=(i-x)/W,r=rows.get(y);sum+=prob[i];n++;
      r?(r[0]=Math.min(r[0],x),r[1]=Math.max(r[1],x)):rows.set(y,[x,x]);
      for(let b=-1;b<2;b++)for(let a=-1;a<2;a++){const X=x+a,Y=y+b,j=Y*W+X;if(X>=0&&X<W&&Y>=0&&Y<H&&on[j]===1){on[j]=2;stack.push(j)}}
    }
    if(sum/n<.5)continue;
    const r=minRect([...rows].flatMap(([y,[a,b]])=>a===b?[[a,y]]:[[a,y],[b,y]]));
    if(!r||Math.min(r.w,r.h)<3)continue;
    const d=r.w*r.h*1.6/(2*(r.w+r.h)); // 模型標的是縮小過的範圍，往外撐回原本大小
    out.push({...r,w:r.w+2*d,h:r.h+2*d});
  }
  return out;
}

/** 辨識一張圖，回傳 [{text,cx,cy,w,h,ux,uy,tall}]，座標是原圖像素。order 是要試的認字模型，前面的沒把握才試後面的。 */
async function ocrImage(...a){Ocr.busy=(Ocr.busy||0)+1;try{return await ocrRun(...a)}finally{Ocr.busy--;ocrRest()}}
async function ocrRun(img,progress=()=>{},order=['main'],side=1280){
  await loadOcr();const iw=img.width,ih=img.height,team=Ocr.team;
  const k=Math.min(side/Math.max(iw,ih),Math.max(1,736/Math.min(iw,ih))),W=Math.max(32,Math.round(iw*k/32)*32),H=Math.max(32,Math.round(ih*k/32)*32);
  const c=canvasOf(W,H),x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.drawImage(img,0,0,W,H);
  await progress(0,0);
  const d=tensorOf(x,W,H),prob=await team[0].call('find',d,[d.data.buffer]);
  const sx=iw/W,sy=ih/H,boxes=findBoxes(prob,W,H).map(b=>({...b,cx:b.cx*sx,cy:b.cy*sy,w:b.w*sx,h:b.h*sy}));
  // 閱讀順序：由上到下，同一排由左到右
  boxes.sort((a,b)=>a.cy-b.cy);
  const rows=[];
  for(const b of boxes){const r=rows.find(r=>Math.abs(r[0].cy-b.cy)<.5*Math.min(r[0].h,b.h));r?r.push(b):rows.push([b])}
  boxes.splice(0,boxes.length,...rows.flatMap(r=>r.sort((a,b)=>a.cx-b.cx)));
  const out=[];let i=0;
  await Promise.all(team.map(async w=>{ // 每條執行緒認完一行就拿下一行
    while(i<boxes.length){
      const at=i++,b=boxes[at],tall=b.h>b.w*1.5;await progress(at+1,boxes.length);
      let r={score:0,text:''};
      for(const k of [...order]){
        const x=await readLine(w,k,img,b,tall);
        if(x.score>r.score&&/[\p{L}\p{N}]/u.test(x.text)){r=x;if(k!==order[0]&&x.score>.9)order=[k,...order.filter(o=>o!==k)]} // 同一張圖多半是同一種文字，下一行先試它
        if(r.score>.9)break;
      }
      if(r.score>=.6&&/[\p{L}\p{N}]/u.test(r.text))out[at]={...b,tall,text:r.text.trim()};
    }
  }));
  return out.filter(Boolean);
}
async function readLine(worker,k,img,b,tall){
  await ocrUse(worker,k);
  // 直排文字轉 90 度變成橫的再認
  const [w,h,ux,uy]=tall?[b.h,b.w,-b.uy,b.ux]:[b.w,b.h,b.ux,b.uy],vx=-uy,vy=ux;
  const cw=Math.min(2400,Math.max(16,Math.ceil(48*w/h))),c=canvasOf(cw,48),x=c.getContext('2d',{willReadFrequently:true}),a=cw/w,e=48/h;
  x.imageSmoothingQuality='high';
  x.setTransform(ux*a,vx*e,uy*a,vy*e,cw/2-(b.cx*ux+b.cy*uy)*a,24-(b.cx*vx+b.cy*vy)*e);
  x.drawImage(img,0,0);
  const d=tensorOf(x,cw,48,Math.max(k==='main'?96:320,cw)); // 短的字不用補到 320：實測一樣準，時間少一半以上
  return worker.call('read',{k,...d},[d.data.buffer]);
}

/** 把同一段落的幾行接起來，翻譯才會通順；菜單那種短項目保持分開。 */
function groupLines(lines){
  const CJK=/[\u3040-\u30ff\u3400-\u9fff]/,out=[];
  for(const l of lines){
    const left=l.cx-l.w/2,top=l.cy-l.h/2;
    const g=out.find(g=>{
      const p=g.lines.at(-1),gap=top-(p.cy+p.h/2),s=p.text;
      return !l.tall&&!p.tall&&Math.abs(l.uy)<.17&&Math.abs(p.uy)<.17&&gap<.6*p.h&&gap>-.5*p.h&&l.h/p.h>.72&&l.h/p.h<1.4
        &&Math.abs(left-(p.cx-p.w/2))<1.5*p.h&&p.w>.75*g.w&&l.w<g.w*1.3
        &&s.length>=(CJK.test(s)?8:16)&&!/[。．.!?！？:：\d円元]$/.test(s)&&!/^[\d・●•■-]/.test(l.text);
    });
    if(!g){out.push({lines:[l],w:l.w,text:l.text});continue}
    g.text+=(CJK.test(g.text.at(-1))||CJK.test(l.text[0])?'':g.text.endsWith('-')?'':' ')+l.text;
    g.lines.push(l);g.w=Math.max(g.w,l.w);
  }
  for(const g of out){
    const a=g.lines[0];g.lineH=a.h;
    if(g.lines.length===1){Object.assign(g,{cx:a.cx,cy:a.cy,w:a.w,h:a.h,ux:a.ux,uy:a.uy,tall:a.tall});continue}
    const x0=Math.min(...g.lines.map(l=>l.cx-l.w/2)),x1=Math.max(...g.lines.map(l=>l.cx+l.w/2)),y0=Math.min(...g.lines.map(l=>l.cy-l.h/2)),y1=Math.max(...g.lines.map(l=>l.cy+l.h/2));
    Object.assign(g,{cx:(x0+x1)/2,cy:(y0+y1)/2,w:x1-x0,h:y1-y0,ux:a.ux,uy:a.uy,tall:false});
  }
  return out;
}

/** 在圖上用譯文蓋掉原文：底色取自文字框邊緣，字的顏色選黑或白。 */
function paintOver(ctx,blocks){
  const {width:W,height:H}=ctx.canvas,src=ctx.getImageData(0,0,W,H).data;
  for(const b of blocks){
    if(!b.t)continue;
    const vx=-b.uy,vy=b.ux,px=[[],[],[]];
    for(let i=0;i<=24;i++)for(const s of [-.5,.5]){
      const p=(i/24-.5)*b.w,q=s*b.h,x=Math.round(b.cx+p*b.ux+q*vx),y=Math.round(b.cy+p*b.uy+q*vy);
      if(x>=0&&y>=0&&x<W&&y<H)for(let k=0;k<3;k++)px[k].push(src[(y*W+x)*4+k]);
    }
    if(!px[0].length)continue;
    const [r,g,l]=px.map(a=>a.sort((m,n)=>m-n)[a.length>>1]);
    ctx.save();ctx.translate(b.cx,b.cy);ctx.rotate(Math.atan2(b.uy,b.ux));
    ctx.fillStyle=`rgb(${r},${g},${l})`;ctx.fillRect(-b.w/2-1,-b.h/2-1,b.w+2,b.h+2);
    ctx.fillStyle=r*.3+g*.59+l*.11>140?'#111':'#fff';ctx.textBaseline='middle';
    const cjk=/[\u3040-\u30ff\u3400-\u9fff]/.test(b.t);
    const font=s=>ctx.font=`600 ${s}px Overpass,"Noto Sans TC",sans-serif`;
    if(b.tall&&cjk){ // 直排：一字一行
      const cs=[...b.t],s=Math.min(b.w*.85,b.h/cs.length);font(s);ctx.textAlign='center';
      cs.forEach((c,i)=>ctx.fillText(c,0,(i-(cs.length-1)/2)*s));
    }else{
      let w=b.w,h=b.h;if(b.tall){ctx.rotate(Math.PI/2);[w,h]=[h,w]}
      let s=(b.tall?h:b.lineH)*.8,ls;
      for(;;s*=.92){font(s);ls=wrapText(ctx,b.t,w);if(s<7||(ls.length*s*1.15<=h*1.02&&ls.every(l=>ctx.measureText(l).width<=w)))break}
      ctx.textAlign='left';ls.forEach((l,i)=>ctx.fillText(l,-w/2,(i-(ls.length-1)/2)*s*1.15));
    }
    ctx.restore();
  }
}
function wrapText(ctx,t,w){
  const out=[''];
  for(const k of t.match(/[\u3000-\u9fff\uff00-\uffef]|[^\s\u3000-\u9fff\uff00-\uffef]+|\s+/g)||[]){
    // 標點不放行首，寧可讓字小一點
    if(out.at(-1)&&!/^[、。，．！？）」』】：；…]/.test(k)&&ctx.measureText(out.at(-1)+k.trimEnd()).width>w)out.push(k.trimStart());else out[out.length-1]+=k;
  }
  return out.map(l=>l.trim()).filter(Boolean);
}

/* ---- 拍照翻譯和螢幕翻譯共用的流程 ---- */
/** 認字並分段。alive() 回傳 false 代表使用者已經離開，丟掉結果。 */
async function readBlocks(img,msg,alive,from='auto',side){
  const need=ocrNeed(from),order=need&&Have.ocr.has(need)?[need,'main']:from==='auto'?['main',...Have.ocr]:['main'],t=Date.now();
  const lines=await ocrImage(img,(i,all)=>{if(alive())msg(all?`正在認字 ${i}/${all}`:'正在找文字…');return Ocr.worker?0:new Promise(r=>setTimeout(r,16))},order,side);
  N.log(`認字 ${img.width}×${img.height}，${lines.length} 行，${Date.now()-t} 毫秒`);
  return groupLines(lines);
}
/** 翻譯每一段，填進 b.t；有外幣金額就算好台幣放在 b.note。回傳用到的幣別。 */
/** done 是以前翻好的「原文 → 譯文」；整張都在裡面就不用再翻，沒網路也能打開舊照片 */
async function fillBlocks(bs,from,to,done){
  const money=Promise.race([loadRate(),new Promise(r=>setTimeout(r,2500))]);
  const o=done&&bs.every(b=>done.get(b.text))?{t:bs.map(b=>done.get(b.text)).join('\n'),src:from}:await translate(bs.map(b=>b.text).join('\n'),from,to);
  let t=o.t.split('\n');
  if(t.length!==bs.length)t=(await Promise.all(bs.map(b=>translate(b.text,from,to)))).map(o=>o.t); // 行數對不上就逐句翻
  await money;
  const place=bs.some(b=>/[\u3040-\u30ff円]/.test(b.text))?'ja':o.src;let cur=null;
  bs.forEach((b,i)=>{
    b.t=t[i].trim();
    const p=prices(b.text,place);if(p.length)cur=p[0].cur;
    b.note=p.slice(0,3).map(x=>'NT$'+x.twd.toLocaleString('en-US')).join(' / ');
  });
  return cur;
}
/** 把譯文和台幣標籤畫到圖上。 */
function paintAll(ctx,img,bs){
  ctx.drawImage(img,0,0);
  paintOver(ctx,bs.filter(b=>b.t&&b.t!==b.text));
  const go=getComputedStyle(document.documentElement).getPropertyValue('--go')||'#ffd400';
  for(const b of bs){
    if(!b.note)continue;
    const s=Math.max(13,b.lineH*.5);ctx.save();ctx.font=`700 ${s}px Overpass,sans-serif`;
    const w=ctx.measureText(b.note).width+s*.8,h=s*1.5,e=(b.tall?b.h:b.w)/2;
    let x=b.cx+e*b.ux+4,y=b.cy+e*b.uy-h/2;
    if(x+w>ctx.canvas.width){x=Math.max(0,Math.min(ctx.canvas.width-w,b.cx+b.w/2-w));y=b.cy+b.h/2+2} // 右邊放不下就放下面
    ctx.fillStyle=go;ctx.beginPath();ctx.roundRect(x,y,w,h,s*.3);ctx.fill();ctx.fillStyle='#14181d';ctx.textBaseline='middle';ctx.fillText(b.note,x+s*.4,y+h/2+s*.06);ctx.restore();
  }
}

/** 圖上的座標落在哪一句的框裡，沒有就是 -1；文字可能是斜的 */
const blockAt=(bs,px,py)=>bs.findIndex(b=>{const dx=px-b.cx,dy=py-b.cy,pad=Math.min(b.w,b.h)*.35;return Math.abs(dx*b.ux+dy*b.uy)<=b.w/2+pad&&Math.abs(dy*b.ux-dx*b.uy)<=b.h/2+pad});
function markBlock(g,b,color){
  const w=b.w/2+b.h*.15,h=b.h*.65;g.beginPath();
  [[-w,-h],[w,-h],[w,h],[-w,h]].forEach(([p,q],n)=>g[n?'lineTo':'moveTo'](b.cx+p*b.ux-q*b.uy,b.cy+p*b.uy+q*b.ux));
  g.closePath();g.lineJoin='round';g.lineWidth=Math.max(4,b.h*.14);g.strokeStyle=color;g.stroke();
}

/** 菜單：把餐點和價錢配在一起，回傳 [{b,s,v,cur}]，照菜單的順序；沒有價錢的 v 是 undefined。價錢在同一列的右邊，或在名稱下面。 */
function dishes(bs){
  const all=bs.map(b=>b.text).join('\n'),place=/[\u3040-\u30ff円]/.test(all)?'ja':/[\u4e00-\u9fff]/.test(all)?'zh-CN':'';
  const cost=s=>{const i=s.indexOf('税込');return (i<0?null:amounts(s.slice(i+2),place)[0])||amounts(s,place)[0]}; // 兩個價錢時用含稅的
  const names=[],costs=[];
  for(const b of bs){
    const p=cost(b.text),s=b.text.replace(MONEY,' ').replace(/税込み?|税抜き?|税別|[()（）[\]【】]/g,' ').replace(/\s+/g,' ').replace(/^[\s.・…:：\-—]+|[\s.・…:：\-—~～]+$/g,'');
    const n=!p&&/^(\d{1,3}(?:[.,，]\d{3})+|\d{1,4}[.,]\d{1,2}|\d{2,6})$/.exec(s); // 只寫數字的價錢
    if(/\p{L}{2}|\p{Script=Han}/u.test(s))names.push({b,s,v:p?.v,cur:p?.cur});
    else if(p||n)costs.push({b,v:p?.v,n:n?.[1],cur:p?.cur});
  }
  const common=[...names,...costs].find(x=>x.cur)?.cur||(place==='ja'?'JPY':/[\uac00-\ud7af]/.test(all)?'KRW':'');
  for(const c of costs)c.v??=numOf(c.n,common);
  const pair=(c,score)=>{let best=null,min=Infinity;for(const n of names)if(n.v===undefined){const x=score(n.b,c.b);if(x<min){min=x;best=n}}if(best){best.v=c.v;best.cur=c.cur||common;c.used=true}};
  const place2=(n,c)=>{const x=c.cx-n.cx,y=c.cy-n.cy;return [x*n.ux+y*n.uy,y*n.ux-x*n.uy]}; // 沿著字的方向、垂直的方向
  for(const c of costs)pair(c,(n,p)=>{const [a,d]=place2(n,p);return !n.tall&&a>0&&Math.abs(d)<.7*Math.max(n.lineH,p.lineH)?Math.max(0,a-(n.w+p.w)/2):Infinity});
  for(const c of costs)if(!c.used)pair(c,(n,p)=>{const [a,d]=place2(n,p);return !n.tall&&d>0&&d<(n.h+p.h)/2+1.6*n.lineH&&Math.abs(a)<(n.w+p.w)/2?d:Infinity});
  return names;
}
