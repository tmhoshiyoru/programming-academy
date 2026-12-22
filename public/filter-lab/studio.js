(()=>{
'use strict'
const {EditorView,basicSetup,keymap,EditorState,Prec,indentWithTab,undo,cpp,oneDark}=FilterEditor
const loop=body=>'void filter() {\n  for (int i=0; i<H; i++) {\n    for (int j=0; j<W; j++) {\n'+body.split('\n').map(s=>'      '+s).join('\n')+'\n    }\n  }\n}'
const list=[
['灰階顯影','二維陣列','只讓照片左半邊變成黑白，右半邊保留原色。','j 是橫向位置。把內層迴圈的 j<W 改成 j<W/2，再執行一次。接著試試只處理下半張。',loop(`int gray = (R[i][j] + G[i][j]
          + B[i][j]) / 3;
R[i][j] = gray;
G[i][j] = gray;
B[i][j] = gray;`)],
['底片反轉','色彩運算','如果只反轉藍色，天空和湖面會有什麼變化？','用 // 暫時註解掉處理紅色和綠色的兩行。先預測一個像素，再鎖定它比對。',loop(`R[i][j] = 255 - R[i][j];
G[i][j] = 255 - G[i][j];
B[i][j] = 255 - B[i][j];`)],
['暖陽沖印','條件判斷','只替暗部加上暖色，讓明亮的天空維持原色。','先算出灰階值，用 if (gray < 120) 包住調色的兩行。試著改變門檻。',loop(`R[i][j] += 45;
B[i][j] -= 36;`)],
['像素方塊','整數除法','讓方塊從正方形變成直條紋。','i 和 j 各決定一個方向。試著保留 i，只改變 j 的取樣位置。size 必須大於 0。',loop(`int size = 18;
int y = i / size * size;
int x = j / size * size;
R[i][j] = R[y][x];
G[i][j] = G[y][x];
B[i][j] = B[y][x];`)],
['鏡中湖','遞迴函式','把鏡射的方向從左右改成上下。','遞迴把列的範圍分成兩半，直到只剩一列。要做上下翻轉，改成分欄處理，每欄交換第 i 列和第 H-1-i 列。',`void mirror(int lo, int hi) {
  if (lo >= hi) return;
  if (hi - lo == 1) {
    int i = lo;
    for (int j=0; j<W/2; j++) {
      int k = W-1-j;
      swap(R[i][j], R[i][k]);
      swap(G[i][j], G[i][k]);
      swap(B[i][j], B[i][k]);
    }
    return;
  }
  int mid = (lo+hi)/2;
  mirror(lo,mid);
  mirror(mid,hi);
}

void filter() {
  mirror(0,H);
}`],
['光線錯位','Stack × Queue','讓藍色也像紅色一樣反向排列。','同樣從左到右放入數值，stack 最後放的先出來，queue 最早放的先出來。試著把 queue 換成 stack，並改用 top()。',`void filter() {
  for (int i=0; i<H; i++) {
    stack<int> red;
    queue<int> blue;
    for (int j=0; j<W; j++) {
      red.push(R[i][j]);
      blue.push(B[i][j]);
    }
    for (int j=0; j<W; j++) {
      R[i][j] = red.top();
      red.pop();
      B[i][j] = blue.front();
      blue.pop();
    }
  }
}`],
['自由創作','自訂','設計一款有名字的濾鏡，能用在兩張不同照片上。','先改一個通道，再加入位置或亮度條件。收藏版本後再嘗試另一種做法。',loop('// 從這一行開始創作')]]

const $=id=>document.getElementById(id), boot=JSON.parse($('boot').textContent)
$('boot').remove()
const src=$('left'),dst=$('right'),ctx=src.getContext('2d',{willReadFrequently:true}),res=dst.getContext('2d',{willReadFrequently:true}),frame=$('frame'),dlg=$('dialog'),body=$('body')
let store={},works=[],slot=0,toastTimer
try{store=JSON.parse(localStorage.getItem('filterLab.v3')||'{}');works=store.works||[];slot=list[store.slot]?store.slot:0}catch{}
function notice(t){clearTimeout(toastTimer);$('toast').textContent=t;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,3300)}
function persist(){store.slot=slot;store.works=works;try{localStorage.setItem('filterLab.v3',JSON.stringify(store));$('draft').textContent='已存於這台裝置';return true}catch{$('draft').textContent='暫存於本頁';return false}}
function code(){return ed.state.doc.toString()}
function save(){store[slot]={title:$('title').textContent,code:code()};persist()}
let worker,timer,ready=false,busy=false,runAt,orig,result,pinned=false,x=0,y=0,photoID=0,activePhoto=0,editSize=innerWidth<760?14:16
let runHTML=$('run').innerHTML
function status(t,err=false){$('status').textContent=t;$('status').classList.toggle('error',err)}
function update(){ $('run').disabled=!busy&&(!ready||!orig);$('run').innerHTML=busy?'■ 停止':runHTML;$('run').classList.toggle('stop',busy);$('save').disabled=!result }
function unshow(){result=null;frame.classList.add('empty');$('console').hidden=true;$('save').disabled=true;read()}
function changed(){if(busy)bootUp('已取消舊程式');unshow();save();if(ready)status('已修改，按執行看效果')}
const exts=[Prec.highest(keymap.of([{key:'Mod-Enter',run:()=>{execute();return true}},indentWithTab])),basicSetup,cpp(),oneDark,EditorView.updateListener.of(t=>{if(t.docChanged)changed()})]
const ed=new EditorView({parent:$('code'),state:EditorState.create({extensions:exts})})
function load(n,work){
 if(busy)bootUp('已取消上次執行')
 slot=n
 let item=work||store[n]||{code:list[n][4],title:list[n][0]}
 $('title').textContent=item.title
 ed.setState(EditorState.create({doc:item.code,extensions:exts}))
 $('challenge').textContent=list[n][2]
 Array.from($('recipes').children).forEach((b,i)=>b.classList.toggle('active',i===n))
 save();unshow();update();if(ready)status('準備就緒，按執行看效果')
}
function modal(title,html){$('heading').textContent=title;body.innerHTML=html;if(!dlg.open)dlg.showModal();body.parentElement.scrollTop=0}
function btn(parent,text,click){let b=document.createElement('button');b.textContent=text;b.onclick=click;parent.append(b);return b}
$('close').onclick=()=>dlg.close()
dlg.onclick=e=>{if(e.target===dlg&&e.clientX<dlg.getBoundingClientRect().left)dlg.close()}
$('rename').onclick=()=>{modal('替濾鏡命名','<form class="row"><input maxlength="26" aria-label="濾鏡名稱" required><button>確定</button></form>');let a=body.querySelector('input');a.value=$('title').textContent;a.select();a.form.onsubmit=e=>{e.preventDefault();if(a.value.trim()){$('title').textContent=a.value.trim();save();dlg.close()}}}
$('keep').onclick=()=>{works.unshift({title:$('title').textContent,code:code(),slot,time:new Date().toLocaleString('zh-TW')});notice(persist()?'已收藏程式版本，照片不會保存':'只保留在本頁，請下載程式備份')}
$('library').onclick=()=>{
 modal('我的作品','<p>只在這台裝置保存程式。共用電腦下課前請匯出 .cpp，並清除個人草稿。</p><div class="row"><button id="import">匯入 .cpp</button><input hidden type=file id="in" accept=".cpp,.txt"><button id="wipe">清除本機紀錄</button></div>')
 $('import').onclick=()=>$('in').click()
 $('in').onchange=async e=>{const f=e.target.files[0];if(!f)return;if(f.size>100000){alert('程式檔上限 100 KB');return}const str=await f.text();if(!confirm('要以檔案內容取代自由創作草稿嗎？只執行你理解的程式。'))return;load(6,{title:f.name.slice(0,26),code:str});dlg.close()}
 $('wipe').onclick=()=>{if(confirm('確定清除這台裝置上的所有草稿與收藏？')){store={};works=[];load(0);photo(0);dlg.close()}}
 if(!works.length)body.insertAdjacentHTML('beforeend','<p>還沒有收藏。按「收藏版本」保留當下的程式。</p>')
 works.forEach((w,i)=>{let row=document.createElement('div');row.className='row';let b=document.createElement('b');b.textContent=w.title+' · '+w.time;row.append(b);body.append(row);btn(row,'載入',()=>{if(confirm('載入會替換自由創作草稿，確定繼續？')){load(6,w);dlg.close()}});btn(row,'刪除',()=>{if(confirm('刪除這個版本？')){works.splice(i,1);persist();$('library').click()}})})
}
$('more').onclick=()=>{modal(list[slot][0]+' · '+list[slot][1],'<b>'+list[slot][2]+'</b><p>'+list[slot][3]+'</p><p>每一次都從原圖開始。比較拉桿只改變畫面，下載的 PNG 會保存整張成品。</p>');btn(body,'還原這款範例',()=>{if(confirm('要清除這款配方的修改嗎？')){delete store[slot];load(slot);dlg.close()}})}
$('help').onclick=()=>{
modal('三堂課 · 從像素到作品',`<b>01　看懂一個像素</b><p>載入灰階顯影，按執行。點照片鎖定座標，預測三個通道的平均值，再核對結果。接著讓左半張變黑白，按「成品」看全圖。</p>
<b>02　讓位置參與運算</b><p>試著調整像素方塊的大小。再挑戰鏡中湖或光線錯位，用一小排數字解釋為什麼畫面會翻轉。</p>
<b>03　發表你的濾鏡</b><p>自由創作一款濾鏡，套用兩張照片。替作品命名，匯出 .cpp 與成品 PNG，說明一個像素為什麼會變成那個顏色。</p>
<b>程式小抄</b><pre>H 是高度，W 是寬度
i 由上往下，0 到 H-1
j 由左往右，0 到 W-1
R[i][j]、G[i][j]、B[i][j] 是整數
輸出時超出 0～255 的值會截到邊界
cout &lt;&lt; R[0][0] &lt;&lt; endl;</pre>
<p>只需寫 void filter()，可以另外寫函式。系統提供 main 與三個可用二維下標操作的色彩通道。運算會原地修改，若需要保留舊值請先備份。</p>`)
btn(body,'從灰階開始',()=>{load(0);dlg.close()})
}
$('about').onclick=()=>{modal('使用說明',`<p>支援近期桌面版 Chrome、Edge。Ctrl + Enter 執行，Ctrl + Z 復原。用左右鍵調整已聚焦的比較拉桿。拖放 JPG、PNG 或 WebP 到照片區即可更換。</p><p>照片長邊最多 800 px，輸出依畫面所示尺寸。共用電腦請帶走 .cpp 並清除紀錄。匯出的檔案是濾鏡函式，需配合實驗室執行。</p><p>本機 Clang 8 / WebAssembly。僅支援部分標準函式庫，編譯上限 60 秒、執行上限 5 秒，請勿輸入私人資料或執行來路不明的程式。</p><details><summary>來源與授權</summary><pre></pre></details>`);body.querySelector('pre').textContent=boot.licenses}
$('undo').onclick=()=>undo(ed)
for(let [id,d] of [['larger',1],['smaller',-1]])$(id).onclick=()=>{$('code').style.fontSize=(editSize=Math.max(12,Math.min(25,editSize+d)))+'px';ed.requestMeasure()}
$('blank').onclick=()=>load(6)
function download(blob,ext){let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=$('title').textContent.replace(/[\\/:*?"<>|]/g,'_')+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
$('cpp').onclick=()=>download(new Blob([code()],{type:'text/plain;charset=utf-8'}),'.cpp')
$('save').onclick=()=>{if(result)dst.toBlob(b=>download(b,'.png'))}
function fit(){let s=$('stage'),k=Math.min(s.clientWidth/src.width,s.clientHeight/src.height);frame.style.width=src.width*k+'px';frame.style.height=src.height*k+'px'}
new ResizeObserver(fit).observe($('stage'))
function pixels(data){let off=(y*src.width+x)*4;return data.data.slice(off,off+3).join(', ')}
function read(){
 if(!orig)return
 $('pos').textContent='['+y+']['+x+']';$('dims').textContent=src.width+' × '+src.height+' px'
 let chip=(o,label)=>label+'<i style="background:rgb('+pixels(o)+')"></i>'+pixels(o)
 $('colors').innerHTML=chip(orig,'原圖')+'<br>'+(result?chip(result,'成品'):'成品　等待執行')
 let z=$('zoom').getContext('2d');z.clearRect(0,0,11,11);z.drawImage(result?dst:src,5-x,5-y);z.fillStyle='white';z.fillRect(4,4,3,3);z.putImageData(result||orig,5-x,5-y,x,y,1,1)
}
function lock(t){pinned=t;$('pin').classList.toggle('on',t);$('tip').textContent=t?'已鎖定像素，再點一次解除。拖曳中線比較效果。':'移到照片上查看 RGB，點一下鎖定像素。拖曳中線比較效果。'}
$('pin').onclick=()=>lock(!pinned)
const range=$('divider')
range.oninput=()=>frame.style.setProperty('--cut',range.value+'%')
function full(flag){if(!result){notice('請先執行濾鏡');return}frame.classList.toggle('full',flag);$('full').classList.toggle('on',flag);$('compare').classList.toggle('on',!flag)}
$('full').onclick=()=>full(true);$('compare').onclick=()=>full(false)
let dragging=false
function point(e){
 let a=frame.getBoundingClientRect(),dx=e.clientX-a.left,dy=e.clientY-a.top
 if(dragging){range.value=100*dx/a.width;range.oninput();return}
 let near=result&&!frame.classList.contains('full')&&Math.abs(dx-a.width*range.value/100)<21
 frame.style.cursor=near?'ew-resize':'crosshair'
 if(e.type==='pointerdown'&&near){dragging=true;frame.setPointerCapture(e.pointerId);return}
 if(pinned){if(e.type==='pointerdown')lock(false);return}
 x=Math.max(0,Math.min(src.width-1,Math.floor(dx*src.width/a.width)));y=Math.max(0,Math.min(src.height-1,Math.floor(dy*src.height/a.height)));read();if(e.type==='pointerdown')lock(true)
}
frame.onpointerdown=frame.onpointermove=point;frame.onlostpointercapture=frame.onpointerup=frame.onpointercancel=()=>dragging=false
function previews(){
 let area=$('recipes');area.replaceChildren()
 list.slice(0,6).forEach(([name,tag],i)=>{
 let b=btn(area,'',()=>load(i));b.classList.toggle('active',slot===i)
 b.innerHTML='<canvas width="240" height="108"></canvas><b>'+name+'</b><small>'+tag+'</small>'
 const t=b.firstChild.getContext('2d'),w=240,h=108,k=Math.max(w/src.width,h/src.height)
 t.drawImage(src,(w-src.width*k)/2,(h-src.height*k)/2,src.width*k,src.height*k)
 const a=t.getImageData(0,0,w,h),d=a.data,o=d.slice()
 for(let j=0;j<d.length;j+=4){
 let X=j/4%w,Y=Math.floor(j/4/w),r=j+4*(w-1-2*X)
 if(i===0)d[j]=d[j+1]=d[j+2]=Math.floor((o[j]+o[j+1]+o[j+2])/3)
 if(i===1)for(let c=0;c<3;c++)d[j+c]=255-o[j+c]
 if(i===2){d[j]+=45;d[j+2]-=36}
 if(i===3)for(let c=0;c<3;c++)d[j+c]=o[j+c-4*(X%8+w*(Y%8))]
 if(i===4)for(let c=0;c<3;c++)d[j+c]=o[r+c]
 if(i===5)d[j]=o[r]
 }
 t.putImageData(a,0,0)
 })
}
async function photo(f){
 const id=++photoID
 try{
 let im=new Image(),url=typeof f==='number'?boot.pictures[f]:URL.createObjectURL(f)
 try{im.src=url;await im.decode()}finally{if(typeof f!=='number')URL.revokeObjectURL(url)}
 if(id!==photoID)return
 if(busy)bootUp()
 let k=Math.min(1,800/Math.max(im.width,im.height))
 src.width=dst.width=Math.max(1,Math.round(im.width*k));src.height=dst.height=Math.max(1,Math.round(im.height*k))
 ctx.drawImage(im,0,0,src.width,src.height);orig=ctx.getImageData(0,0,src.width,src.height)
 x=src.width>>1;y=src.height>>1;lock(false);fit();previews();unshow();update()
 if(ready)status('新照片已載入，請執行')
 }catch(e){notice('無法解碼，請選擇 JPG、PNG 或 WebP。')}
}
$('photo').onclick=()=>{modal('換一張照片','<div class="samples"></div><p>使用自己的照片，長邊自動縮至 800 px。照片不會上傳。</p>');['湖畔木屋','午後小貓','山間湖泊'].forEach((t,i)=>{let b=btn(body.firstChild,t,()=>{dlg.close();photo(i)});let im=new Image();im.src=boot.pictures[i];im.alt='';b.prepend(im)});btn(body,'選擇裝置上的照片',()=>{dlg.close();$('file').click()})}
$('file').onchange=e=>{if(e.target.files.length)photo(e.target.files[0]);e.target.value=''}
$('stage').ondragover=e=>e.preventDefault()
$('stage').ondrop=e=>{e.preventDefault();if(e.dataTransfer.files[0])photo(e.dataTransfer.files[0])}
let token=0,assets,engine,first=true
async function prepare(){
 if(boot.worker){engine=URL.createObjectURL(new Blob([boot.worker],{type:'text/javascript'}));return boot.pack}
 engine='./engine.js'
 let buffers={},done=0
 await Promise.all(Object.keys(boot.pack).map(async f=>{
 const r=await fetch('./'+f+'.bin',{cache:'force-cache'})
 if(!r.ok)throw Error(f+' HTTP '+r.status)
 buffers[f]=await r.arrayBuffer();status('載入編譯器 '+(++done)+'/4')
 }))
 return buffers
}
function error(t){
 status('請檢查下方訊息',true)
 $('console').hidden=false
 const match=t.match(/filter.cpp:(\d+):(\d+):/)
 $('jump').hidden=!match
 if(match){
 let n=Number(match[1])
 $('jump').textContent='前往第 '+n+' 行，第 '+match[2]+' 欄'
 $('jump').onclick=()=>{let line=ed.state.doc.line(Math.min(n,ed.state.doc.lines));ed.dispatch({selection:{anchor:line.from,head:line.to},scrollIntoView:true});ed.focus()}
 }
 let hint=t.includes("expected ';'")?'檢查這行或上一行結尾的分號。':t.includes('undeclared identifier')?'檢查名稱、大小寫和宣告位置。':t.includes('undefined symbol')?'檢查函式是否有定義，入口需要 void filter()。':t.includes('unreachable')||t.includes('out of bounds')?'檢查陣列範圍、遞迴終止條件或記憶體用量。':''
 $('out').textContent=(hint?hint+'\n':'')+t
}
function fail(msg){
 clearTimeout(timer);worker?.terminate();ready=busy=false;update();error(msg);$('run').disabled=false;$('run').textContent='重新啟動';assets=null
}
async function bootUp(note=''){
 const id=++token
 worker?.terminate();clearTimeout(timer);ready=busy=false;update()
 status(note+' 啟動編譯器…')
 try{
 const data=await(assets??=prepare());if(token!==id)return
 worker=new Worker(engine)
 worker.onerror=e=>fail(e.message||'瀏覽器無法啟動編譯器，請使用近期 Chrome 或 Edge。')
 worker.onmessage=({data:d})=>{
 if(id!==token)return
 clearTimeout(timer)
 if(d.ready){ready=true;update();status('編譯器就緒');if(first&&orig&&code()===list[slot][4]){first=false;execute()}return}
 if(d.running){status('執行 C++…');timer=setTimeout(()=>{bootUp();error('執行超過 5 秒，已停止。檢查迴圈和遞迴的終止條件。')},5000);return}
 busy=false;update()
 if(d.err){if(!ready)fail(d.err);else error(d.err);return}
 result=new ImageData(new Uint8ClampedArray(d.out),src.width,src.height)
 res.putImageData(result,0,0);frame.classList.remove('empty');read();update()
 status('完成 · '+((performance.now()-runAt)/1000).toFixed(2)+' 秒')
 if(d.output){$('jump').hidden=true;$('out').textContent=d.output;$('console').hidden=false}
 }
 worker.postMessage({init:true,data})
 }catch(e){fail('編譯器載入失敗。請檢查網路後重試。'+e.message)}
}
function execute(){
 if(busy){first=false;bootUp('已停止。');return}
 if(!ready){if(!$('run').disabled)bootUp();return}
 if(!orig)return
 first=false;runAt=performance.now();busy=true;unshow();update();status('編譯中…')
 timer=setTimeout(()=>{bootUp();error('編譯超過 60 秒，已停止。請縮短程式後再試。')},60000)
 worker.postMessage({w:src.width,h:src.height,code:code(),p:orig.data})
}
$('run').onclick=execute
load(slot)
photo(0).then(()=>{if(first&&ready&&code()===list[slot][4])execute()})
bootUp()
})()