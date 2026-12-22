(()=>{
'use strict'
const {EditorView,basicSetup,keymap,EditorState,Prec,indentWithTab,undo,cpp,oneDark}=FilterEditor
const start = `// R、G、B 分別記錄紅、綠、藍，範圍 0～255。
// [i][j] 先寫列，再寫欄。左上角是 [0][0]。
void filter() { // 網頁會呼叫這個函式，直接改圖，不回傳值
  // H 是圖片高度。i 從 0 開始，每次往下走一列。
  for (int i=0; i<H; i++) {
    // W 是圖片寬度。j 從 0 開始，每次往右走一欄。
    for (int j=0; j<W; j++) {`
const wrap = lines => start+'\n'+lines.split('\n').map(s=>'      '+s).join('\n')+`
    } // 這個像素處理完，換下一欄
  } // 整列處理完，換下一列
} // 全圖處理完，把控制權交回網頁`
const task = `// 按「看題圖」觀察效果，卡住時可逐步開啟提示。
// H、W 是高度、寬度。左上角是 [0][0]。
// R、G、B 是紅、綠、藍三個通道。
void filter() {
  // 在這裡寫下你的解法
}`
const list=[
['灰階顯影','二維陣列','只讓照片左半邊變成黑白，右半邊保留原色。','j 決定橫向位置。把內層的 j<W 改成 j<W/2，按執行後選「成品」。接著試試只處理下半張。',wrap(`// gray 儲存三色的平均值，整數除法會捨去小數。
int gray = (R[i][j] + G[i][j] + B[i][j]) / 3;
R[i][j] = gray; // 紅色改成平均值
G[i][j] = gray; // 綠色也改成平均值
B[i][j] = gray; // 藍色跟上，三色相等就呈現灰階`)],
['底片反轉','色彩運算','如果只反轉藍色，天空和湖面會有什麼變化？','用 // 暫時註解掉處理紅色和綠色的兩行。先預測一個像素，再鎖定它比對。',wrap(`// 每個通道的原值與反轉值相加都是 255。
// 例如 (0, 80, 255) 會變成 (255, 175, 0)。
R[i][j] = 255 - R[i][j]; // 紅色用 255 減原值，0 變 255
G[i][j] = 255 - G[i][j]; // 綠色獨立計算，80 變 175
B[i][j] = 255 - B[i][j]; // 藍色也一樣，255 變 0`)],
['暖陽沖印','複合指定運算','只替暗部加上暖色，讓明亮的天空維持原色。','先算灰階值，再用 if (gray < 120) 包住調色的兩行。試著改變門檻。',wrap(`R[i][j] += 45; // 紅色在原值上加 45
B[i][j] -= 36; // 藍色在原值上減 36
// 綠色不動。最後輸出時，超過 255 會變 255，負數會變 0。`)],
['像素方塊','整數除法','讓每個 18 × 18 方塊只留下左上角的顏色。',['觀察題圖裡的小屋，哪些相鄰像素變成相同顏色？','先在紙上畫每格寬 3 的方塊。第 0、1、2 欄都取第 0 欄，第 3、4、5 欄呢？','試著利用整數除法找出所在區塊，再從區塊編號回推起點。列和欄都需要處理。'],task],
['鏡中湖','遞迴函式','把整張照片左右翻轉，挑戰用遞迴分批處理各列。',['最左邊的像素跑到哪裡？跟上下倒影有什麼不同？','若寬度是 5，欄位 0 和 4 互換、1 和 3 互換。交換幾次就該停？','把列的範圍分成兩段，交給同一個函式。只剩一列時才做交換，空範圍直接結束。'],task],
['光線錯位','Stack × Queue','只把紅色左右反轉，讓綠色和藍色留在原位。',['觀察屋頂邊緣的紅色和青色。試著只比較紅色數值。','同一列從左到右依序放入 10、20、30。哪種容器會先拿到 30？哪種先拿到 10？','先收完整列再寫回。想想哪些通道適合 stack，哪些可以用 queue 保持順序。每次取值後記得移除。'],task],
['自由創作','自訂','設計一款有名字的濾鏡，能用在兩張不同照片上。','先改一個通道，再加入位置或亮度條件。收藏版本後再嘗試另一種做法。',wrap('// 從這一行開始創作')]]

const $=id=>document.getElementById(id), boot=JSON.parse($('boot').textContent)
const pristine='<!doctype html>'+document.documentElement.outerHTML
let compiled='',refreshDialog=()=>{}
$('boot').remove()
const src=$('left'),dst=$('right'),ctx=src.getContext('2d',{willReadFrequently:true}),res=dst.getContext('2d',{willReadFrequently:true}),frame=$('frame'),dlg=$('dialog'),body=$('body')
let store={},works=[],slot=0,toastTimer
try{store=JSON.parse(localStorage.getItem('filterLab.v3')||'{}');works=store.works||[];slot=list[store.slot]?store.slot:0}catch{}
// Replace unchanged v3 examples, keeping learner edits and named versions.
if(!store.annotated){
 const hashes=[2848724344,2362087467,2921919574,3168254693,183130563,3901762896,3970947658]
 hashes.forEach((hash,n)=>{
  if(!store[n])return
  const got=Array.from(store[n].code).reduce((v,c)=>Math.imul(v^c.charCodeAt(0),16777619)>>>0,2166136261)
  if(got===hash)store[n].code=list[n][4]
 })
 store.annotated=true
}
// Use the latest notes only when the previous negative example is untouched.
if(store[1]?.code==="// R、G、B 分別記錄紅、綠、藍，範圍 0～255。\n// [i][j] 先寫列，再寫欄。左上角是 [0][0]。\nvoid filter() { // 網頁會呼叫這個函式，直接改圖，不回傳值\n  // H 是圖片高度。i 從 0 開始，每次往下走一列。\n  for (int i=0; i<H; i++) {\n    // W 是圖片寬度。j 從 0 開始，每次往右走一欄。\n    for (int j=0; j<W; j++) {\n      // 用最大值 255 減去原值，讓明暗反過來。\n      R[i][j] = 255 - R[i][j]; // 紅色 0 變 255\n      G[i][j] = 255 - G[i][j]; // 綠色 80 變 175\n      B[i][j] = 255 - B[i][j]; // 藍色 255 變 0\n    } // 這個像素處理完，換下一欄\n  } // 整列處理完，換下一列\n} // 全圖處理完，把控制權交回網頁")store[1].code=list[1][4]
function notice(t){clearTimeout(toastTimer);$('toast').textContent=t;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,3300)}
function persist(){store.slot=slot;store.works=works;try{localStorage.setItem('filterLab.v3',JSON.stringify(store));$('draft').textContent='已存於這台裝置';return true}catch{$('draft').textContent='暫存於本頁';return false}}
function code(){return ed.state.doc.toString()}
function save(){store[slot]={title:$('title').textContent,code:code()};persist()}
let worker,timer,ready=false,busy=false,runAt,orig,result,pinned=false,x=0,y=0,photoID=0,activePhoto=0,editSize=innerWidth<760?14:16
let runHTML=$('run').innerHTML
function status(t,err=false){$('status').textContent=t;$('status').classList.toggle('error',err)}
function update(){ $('run').disabled=!busy&&(!ready||!orig);$('run').innerHTML=busy?'■ 停止':runHTML;$('run').classList.toggle('stop',busy);$('save').disabled=!result }
function unshow(){compiled='';result=null;frame.classList.add('empty');$('console').hidden=true;$('save').disabled=true;read()}
function changed(){if(busy)bootUp('已取消舊程式');unshow();save();if(ready)status('已修改，按執行看效果')}
const exts=[Prec.highest(keymap.of([{key:'Mod-Enter',run:()=>{execute();return true}},indentWithTab])),basicSetup,cpp(),oneDark,EditorView.lineWrapping,EditorView.updateListener.of(t=>{if(t.docChanged)changed()})]
const ed=new EditorView({parent:$('code'),state:EditorState.create({extensions:exts})})
function load(n,work){
 if(busy)bootUp('已取消上次執行')
 slot=n
 focusPath=isTask(n)?n-3:-1;showInline()
 $('original').hidden=n>2
 let item=work||store[n]||{code:list[n][4],title:list[n][0]}
 $('title').textContent=item.title
 ed.setState(EditorState.create({doc:item.code,extensions:exts}))
 $('challenge').textContent=list[n][2]
 $('goal').hidden=!isTask();$('more').firstChild.textContent=isTask()?'逐步提示 ':'看提示 '; Array.from(document.querySelectorAll('#recipes button,#tasks button')).forEach((b,i)=>b.classList.toggle('active',i===n))
 save();unshow();update();if(ready)status('準備就緒，按執行看效果')
}
function modal(title,html){dlg.classList.toggle('wide',html.includes('id="inspire"')||html.includes('id="lesson"'));$('heading').textContent=title;body.innerHTML=html;if(!dlg.open)dlg.showModal();body.parentElement.scrollTop=0}
function btn(parent,text,click){let b=document.createElement('button');b.textContent=text;b.onclick=click;parent.append(b);return b}
$('close').onclick=()=>dlg.close()
dlg.onclick=e=>{if(e.target===dlg&&e.clientX<dlg.getBoundingClientRect().left)dlg.close()}
$('rename').onclick=()=>{modal('替濾鏡命名','<form class="row"><input maxlength="26" aria-label="濾鏡名稱" required><button>確定</button></form>');let a=body.querySelector('input');a.value=$('title').textContent;a.select();a.form.onsubmit=e=>{e.preventDefault();if(a.value.trim()){$('title').textContent=a.value.trim();save();dlg.close()}}}
$('keep').onclick=()=>{works.unshift({title:$('title').textContent,code:code(),slot,time:new Date().toLocaleString('zh-TW')});notice(persist()?'已收藏程式版本，照片不會保存':'只保留在本頁，請下載程式備份')}
$('library').onclick=()=>{
 modal('我的作品','<p>只在這台裝置保存程式。共用電腦下課前請匯出 .cpp，並清除個人草稿。</p><div class="row"><button id="import">匯入 .cpp</button><input hidden type=file id="in" accept=".cpp,.txt"><button id="wipe">清除本機紀錄</button></div>')
 $('import').onclick=()=>$('in').click()
 $('in').onchange=async e=>{const f=e.target.files[0];if(!f)return;if(f.size>100000){alert('程式檔上限 100 KB');return}const str=await f.text();if(str.includes('OUT_OF_FRAME')&&str.includes('int main(')){alert('請選擇濾鏡函式 .cpp，完整程式請在 Code::Blocks 開啟。');return}if(!confirm('要以檔案內容取代自由創作草稿嗎？只執行你理解的程式。'))return;load(6,{title:f.name.slice(0,26),code:str});dlg.close()}
 $('wipe').onclick=()=>{if(confirm('確定清除這台裝置上的所有草稿與收藏？')){store={};works=[];load(0);photo(0);dlg.close()}}
 if(!works.length)body.insertAdjacentHTML('beforeend','<p>還沒有收藏。按「收藏版本」保留當下的程式。</p>')
 works.forEach((w,i)=>{let row=document.createElement('div');row.className='row';let b=document.createElement('b');b.textContent=w.title+' · '+w.time;row.append(b);body.append(row);btn(row,'載入',()=>{if(confirm('載入會替換自由創作草稿，確定繼續？')){load(6,w);dlg.close()}});btn(row,'刪除',()=>{if(confirm('刪除這個版本？')){works.splice(i,1);persist();$('library').click()}})})
}
$('original').onclick=()=>{
 modal('教師註解版 · '+list[slot][0],'<p>這裡顯示老師的原始範例。關閉就能回到你的程式。</p><pre id="notes"></pre><div class="row" id="noteActions"></div>')
 $('notes').textContent=list[slot][4]
 btn($('noteActions'),'回到我的版本',()=>dlg.close())
 btn($('noteActions'),'收藏目前版本並還原',()=>{
  if(code()!==list[slot][4]){
   works.unshift({title:$('title').textContent,code:code(),slot,time:new Date().toLocaleString('zh-TW')})
   if(!persist()){works.shift();alert('無法儲存，請先下載備份。');return}
  }
  delete store[slot];load(slot);dlg.close()
 })
}
$('goal').onclick=showTask
$('more').onclick=()=>{if(isTask())return showTask();if(slot===6&&focusPath>=3){showInline();return}modal(list[slot][0]+' · '+list[slot][1],'<b>'+list[slot][2]+'</b><p>'+list[slot][3]+'</p><p>每一次都從原圖開始。比較拉桿只改變畫面，下載的 PNG 會保存整張成品。</p>');btn(body,'還原這款範例',()=>{if(confirm('要清除這款配方的修改嗎？')){delete store[slot];load(slot);dlg.close()}})}
$('help').onclick=()=>{
 modal('課堂任務 · 玩美濾鏡',`<div id="brief">
 <div class="tray"><b>期末作品　設計一款自己的濾鏡</b><p>讓同一段 C++ 在兩張不同照片上都能產生你想要的效果。請把兩種處理方式結合起來，至少有一個自己設計的規則。例如只讓某個區域的暗部變色，其餘地方保留原色。直接照抄示範或只改常數，還需要再加上自己的想法。</p>
 <b>個人交件清單 · 共三個檔案</b>
 <ol><li><strong>一份 .cpp</strong>　由「原始檔 → 01 濾鏡函式」下載。把設計說明寫在最前面的 // 註解裡。</li><li><strong>一張 PNG</strong>　用內建「湖畔木屋」執行後下載，讓老師能用同一張圖驗收。</li><li><strong>另一張 PNG</strong>　同一份程式換一張圖再執行，建議試直式的「午後小貓」。也能用有權使用、適合繳交的照片。</li></ol>
 <p>例如「夜色.cpp」、「夜色-湖畔.png」、「夜色-小貓.png」。兩張 PNG 請分別命名。請交自己程式產生的圖片。無須交私人原圖、完整網站或簡報。繳交方式與時間依老師公告。</p></div>
 <h3>把說明留在程式裡</h3>
 <pre id="intro">// 濾鏡名稱與想營造的感覺：
// 兩種處理方式，以及我自己設計的規則：
// 湖畔木屋 [列][欄] 的 RGB 從 (…) 變成 (…) ，原因是：
// 換第二張圖後，我觀察到：</pre>
 <button id="insertIntro">將說明欄位加到目前程式開頭</button>
 <h3>第一堂 · 看懂像素</h3><p>到影像小學堂調色，試著用八個開關湊出 255。執行底片反轉，鎖定一格並預測三色。接著讓灰階只出現在左半張，切到「成品」驗證。</p>
 <h3>第二堂 · 寫出規則</h3><p>從還原挑戰選一題練習，也可以先看靈感館試色。把自己的效果寫成兩個可執行的步驟，在自由創作完成第一版。下載 .cpp 帶走。</p>
 <h3>第三堂 · 換圖驗收</h3><p>從「我的作品」匯回 .cpp，套用橫式與直式照片。確認沒有越界、能說明一個像素，並試著現場改一個條件。下載三個檔案後，依老師指示繳交。收藏只會保存在本機。</p>
 <div class="row"><button id="study">開啟影像小學堂</button><button id="make">前往自由創作</button></div></div>`)
 $('insertIntro').onclick=()=>{
  const intro=$('intro').textContent
  if(!code().includes(intro.split('\n')[0])) ed.dispatch({changes:{from:0,insert:intro+'\n\n'},selection:{anchor:intro.split('\n')[0].length},scrollIntoView:true})
  dlg.close();ed.focus()
 }
 $('study').onclick=()=>knowledge();$('make').onclick=()=>{load(6);dlg.close();ed.focus()}
}
$('about').onclick=()=>{modal('使用說明',`<p>支援近期桌面版 Chrome、Edge。Ctrl + Enter 執行，Ctrl + Z 復原。用左右鍵調整已聚焦的比較拉桿。拖放 JPG、PNG 或 WebP 到照片區即可更換。</p><p>照片長邊最多 800 px，輸出依畫面所示尺寸。共用電腦請帶走 .cpp 並清除紀錄。「原始檔」可下載濾鏡函式、完整 C++ 或離線網站。</p><p>本機 Clang 8 / WebAssembly。僅支援部分標準函式庫，編譯上限 60 秒、執行上限 5 秒，請勿輸入私人資料或執行來路不明的程式。</p><details><summary>來源與授權</summary><pre></pre></details>`);body.querySelector('pre').textContent=boot.licenses}
$('undo').onclick=()=>undo(ed)
for(let [id,d] of [['larger',1],['smaller',-1]])$(id).onclick=()=>{$('code').style.fontSize=(editSize=Math.max(12,Math.min(25,editSize+d)))+'px';ed.requestMeasure()}
$('blank').onclick=()=>load(6)
function download(blob,ext){let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=$('title').textContent.replace(/[\\/:*?"<>|]/g,'_')+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
// Each card has an observation, a paper exercise, two construction steps, a check and a further challenge.
const paths=[
['像素方塊','先畫直條，再做方塊',
 '先想像每一列都被切成寬 3 的小段。第 0、1、2 欄一起用第 0 欄的顏色；第 3、4、5 欄一起用第 3 欄的顏色。',
 '手算第 7 欄。7 除以 3 的整數部分是 2，表示它落在編號 2 的小段。小段起點是 2 × 3 = 6。試推第 8、9 欄各讀哪裡。',
 '在雙層迴圈裡，先固定 size = 18。對 j 先整除 size 再乘回 size，存成 x。只把目前像素的紅色改成同一列第 x 欄的紅色。看到紅色直條就成功了一半。',
 '同樣處理綠、藍。再對 i 做一次剛才的運算，得到方塊頂端的列 y。三個通道都從 [y][x] 讀，寫到 [i][j]。來源是每塊的左上角，本題原地讀寫就可以。',
 '鎖定 [20][37]，應該讀到原圖 [18][36] 的三色。如果只有直條，看看來源列是否還寫成 i。若完全沒變，確認是先除再乘。',
 '讓寬和高各用不同的尺寸，做出橫長或直長的磁磚。兩個尺寸都要大於零。'],
['鏡中湖','先翻轉一列，再讓遞迴分工',
 '只看一列。左邊的樹要跑到右邊，但天空還是在上面。要變的是欄 j，列 i 保持原樣。',
 '寬度 5 的欄號是 0、1、2、3、4。配對為 0 和 4、1 和 3，2 留在中央。兩個欄號相加都是 4。寬度 8 時，第 2 欄的對面是哪一欄？',
 '先處理第 0 列，讓 j 從 0 跑到小於 W/2。用 W−1−j 算出另一欄 k。用暫存變數交換兩格的紅色，或用 swap(a,b) 交換兩個值。再補綠、藍。',
 '先用一般迴圈處理所有列。成功後把「翻一列」放進輔助函式。讓另一個函式接收 lo 和 hi，負責從 lo 到 hi−1。空區間直接返回，只剩一列就呼叫翻一列的函式並返回。',
 '用寬度 5 檢查：10、20、30、40、50 應變成 50、40、30、20、10。若整張都沒變，可能每一對都交換了兩次。若只剩半張重複，可能第一個值已被覆寫。',
 '遞迴從範圍 [0,H) 開始。還有兩列以上時，取中點 mid，分別交給 [lo,mid) 與 [mid,hi) 繼續做。先手畫 H=3 時這兩段各有哪些列，確定沒有重複或漏掉。'],
['光線錯位','只讓紅色反向排列',
 '一列其實有三張色彩表。先把綠色和藍色遮起來，只想像紅色怎麼左右翻轉。不要把整個像素一起搬走。',
 '依序放入 10、20、30。像疊盤子的 stack 會取出 30、20、10；像排隊的 queue 則取出 10、20、30。想想哪一個適合處理紅色。',
 '每列開始時準備空的 stack<int> 與 queue<int>。第一次跑過所有欄，只用 push 放入紅色、藍色。此時不要 pop，必須先收到最右邊的顏色。',
 '第二次仍從左往右走。紅色讀堆疊 top()，藍色讀佇列 front()。各寫回目前格後才分別 pop()。綠色完全不改。做完一列，再進入下一列。',
 '若三格原色為 (10,1,4)、(20,2,5)、(30,3,6)，第一格應變成 (30,1,4)。若畫面沒變，檢查是否每放進一個值就馬上取走。',
 '改成只有藍色反向排列，或只在下半張圖做錯位。先預測哪一個通道會在屋頂邊緣形成色帶。'],
['昭和回憶','先把照片變暖，再壓暗四角',
 '看同一張圖的中央和角落。把效果拆成三件事：暖色、四周比較暗、零星的小亮點。先不處理顆粒。',
 '若原色是 (100,100,100)，讓紅色多 30、綠色多 10、藍色少 15，就得到 (130,110,85)。把這三個值都乘 0.6，亮度會怎麼變？',
 '從暖陽沖印的想法出發。用雙層迴圈逐一調三色。第一版只要做到偏暖，就先執行一次，確認有改到整張圖。',
 '把 j 換成水平位置 dx = 2.0*j/W - 1，i 同理用 H 得到 dy。中心附近兩者都接近 0。把 dx*dx + dy*dy 當作離中心有多遠。每遠一單位就讓亮度倍率從 1 降低約 0.25，三色乘同一倍率。',
 '試中心、左上角兩點。中心倍率約 1，左上角約 0.5。如果變成四塊，檢查 2.0 是否被寫成 2，讓整數除法丟了小數。',
 '再為每格加上一點顆粒。可先用 (i*37+j*19+i*j)%17 - 8 當作練習用的擾動值。三個通道加同一個數，才不會出現彩色雜點。'],
['賽博龐克','把三片色版輕輕挪開',
 '把照片想成紅、綠、藍三層玻璃。先移動其中兩層，讓屋頂兩側出現不同的色邊，再調整整體色調。',
 '一列紅色是 10、20、30、40。若每格向右讀一格，最後一格就近讀取，結果是 20、30、40、40。原本的 20 出現在左邊了。',
 '先把三色原圖備份。令位移量為 5，先只做紅色：來源欄為 j+5，超過最右邊就取 W−1。只改來源欄，不改寫入位置。',
 '藍色向反方向取 j−5，小於 0 就讀 0。綠色仍讀 j。看到色邊後，把綠色降到約六成、藍色加 60，做成冷色夜景。',
 '看垂直邊緣最容易判斷。若有整排顏色拖尾，檢查是否從已寫過的 B 讀值。若只有越界錯誤，分別試算 j=0 和 j=W−1。',
 '用原圖三色平均值判斷亮暗。亮處多加紅色，暗處多加藍色。先試門檻 128，再試連續變化。'],
['油畫世界','先減少顏色，再讓附近的顏色投票',
 '放大看牆面或樹葉。許多差一點點的顏色都併成一塊。第一版只要讓相近的數值變成同一個值。',
 '把 85 和 91 分別整除 20，再乘回 20，兩個都變成 80。先對三色各做一次。這就是把連續色階變成一階一階的色帶。',
 '第二版先備份原圖。以目前格為中心，讓列偏移與欄偏移各從 −1 到 1，共九個鄰居（含自己）。跳過越界格。每格分別計算三色平均當亮度。',
 '把亮度整除 32，就有 0～7 八組。每個輸出像素準備八個清零的計數器，以及各組的紅、綠、藍合計。每看一位鄰居，就替它的組加一票，並累加原本三色。',
 '若附近三點亮度為 100、110、240，組別是 3、3、7。選票數最多的第 3 組，只把這兩點的紅色合計除以 2，綠、藍同理。別把九格都混進分母。',
 '把勝出組的平均色再做第一版的色階處理。若整張圖越往右下方越混濁，確認每換一個輸出像素都有清零全部計數器。'],
['訊號不良','讓一整條影像一起抖動',
 '先完成規律的明暗橫線，再挑幾條帶子移動。橫線代表同一個 i 的每個 j 都要遵守同一條規則。',
 '一列為 10、20、30、40、50。每格向右讀兩格，超出右端就繞回左邊，會得到 30、40、50、10、20。',
 '先用 i%4 判斷每四列的第一列。符合時把三個通道都乘 0.6，其他列先保留原色。看到橫線才做下一步。',
 '備份原圖。把 i 整除 12 得到帶子編號，暫時只讓偶數帶向右取 8 格。來源欄可用 (j+8)%W。從備份取色後，再套用掃描線的明暗。',
 '寬 5 時，第 4 欄向右讀 2 格應回到第 1 欄。若畫面像雪花，檢查位移量是不是每走一欄就改變了。整條帶應共用同一個量。',
 '再試負位移。C++ 負數取餘數可能仍為負，先取一次餘數，加 W，再取餘數。最後可讓紅色比其他兩色多偏兩格。'],
['櫻花初戀','用附近九格混出柔焦',
 '先暫時不調粉色。讓每一格保留自己一部分顏色，再借一部分鄰居的顏色，輪廓就會變柔。',
 '如果一排紅色是 30、240、30，平均是 100。中間原本是 240，和平均值各占一半，會得到 170。只用平均值會更糊。',
 '備份三色。處理 [i][j] 時，列從 i−1 到 i+1、欄從 j−1 到 j+1。只有合法座標才加入三色合計，並讓有效格數加一。算下一個像素前把四個計數值歸零。',
 '每個通道各自用合計除以有效格數。把原值和這個通道的平均值相加再除以 2。先執行，觀察貓咪鬍鬚是否變柔。',
 '左上角在一般圖片只有四個有效格子，不能固定除以九。若左上角有黑邊，先查分母。若只有一側出現拖影，確認讀的是原始備份。',
 '最後分別把紅、綠、藍提高 35、10、25，試出粉色。若效果太弱，可把取樣範圍從 3×3 擴大成 5×5。'],
['昨日新聞','把每一小格變成一顆墨點',
 '只用深色墨水和米色紙。看起來灰的區域靠墨點大小表現。先試畫規律的圓，暫時不需要讀原圖顏色。',
 '假設一格是 9×9，內部座標是 0～8，中心在 (4,4)。點 (7,4) 到中心的距離平方為 3²+0²=9；角落 (0,0) 則是 32。',
 '用 j%9 和 i%9 找到目前格子內的位置，各自減 4 得到 dx、dy。若 dx*dx+dy*dy 小於等於 9 就塗深色，否則塗米色。應看見整齊的小圓。',
 '備份原圖。利用整數除法找出每塊左上角，再向右、向下各加 4 去取中心亮度。若超出圖片，改取最右欄或最下列。讓同一塊共用同一個亮度。',
 '讓暗部用半徑 4、中間用 3、亮部用 1。半徑 4 時要與 16 比，不能還是與 4 比。若越亮的地方越黑，半徑選反了。',
 '把三段改成連續變化。例如用 (255−亮度)/255.0 表示墨量，乘上最大半徑平方。紙張也可以換成你喜歡的底色。'],
['破碎記憶','先搬一塊，再遞迴切成碎片',
 '先用紙遮住照片的其他地方，只看一片。片內每個像素的來源都往同一方向移動，所以線條在片內仍是連續的。',
 '從左上角 (2,1) 起，寬 3、高 2，涵蓋欄 2、3、4 和列 1、2。若整片向右取 2 格，這三欄就讀 4、5、6。',
 '備份原圖。先只處理左上四分之一，其餘維持不動。對這一片的每一格，都從同列右方 5 欄取色。超過右端時就近取最後一欄。',
 '把操作整理成可接收左上角 x、y、寬 w、高 h 的函式。列從 y 到小於 y+h，欄從 x 到小於 x+w。先手動呼叫四次，讓四片使用不同位移。',
 '寬 7 切兩半應是 3 與 4。左寬用 w/2，右寬用 w 減左寬。高度同理。看到沒有被處理的細白線時，檢查右半、下半是否少算一格。',
 '再加入深度參數。深度到 2，或寬高不足 2，就搬這一片並返回。其餘情況分四塊，各呼叫自己且深度加一。分完要直接返回，避免大塊把小塊蓋掉。'],
['平行宇宙','左半張當原料，右半張做對稱',
 '先只做對稱。想像左半張放在鏡子旁邊，右半張要複製左邊的顏色。這次左半張本身不搬家。',
 '寬 6 時，第 0～5 欄要依序讀 0、1、2、2、1、0。寬 5 時則讀 0、1、2、1、0。中間欄只出現一次。',
 '先備份原圖。找出目前欄 j 的對面 W−1−j，取兩個欄號中比較小的那個。讓三色都從同一列、那一欄取值。先確認左右邊緣顏色相同。',
 '先只在右半邊做底片反轉。若要保留奇數寬的正中央欄原色，可用 2*j >= W 判斷右側。記得取色之後才反轉。',
 '在上半張找一對左右對稱點。若原色是 (10,80,200)，另一側應是 (245,175,55)。三個通道逐對相加都應該等於 255。',
 '再設一條靠下方的水平分界。右側反色一次，下方再反色一次，所以右下角反色兩次回復原色。試用兩個真假值是否相異來判斷。']
]

const labels4=['觀察','紙上推演','動手第一步','組合效果','自我檢查','進一步']
let focusPath=-1
function starterCard(box){
 const d=document.createElement('details')
 d.className='starter4'
 d.innerHTML='<summary>不知道程式要寫在哪？看二維陣列起手式</summary><p>直接改一格顏色時，雙層迴圈就夠了。若需要讀別格，請先把整張照片備份完，第二趟才改圖。這裡只示範紅色，綠、藍可仿照。</p><pre></pre><p>先試只把第 0 欄變紅，確認自己分得出 i 和 j。需要處理整列時，把「收一整列」和「寫回這一列」分成兩個並排的 j 迴圈。</p>'
 d.querySelector('pre').textContent=`int oldR[H][W]; // 放在 filter 外
void filter() {
  // 第一趟只備份
  for (int i=0; i<H; ++i)
    for (int j=0; j<W; ++j)
      oldR[i][j] = R[i][j];

  // 第二趟才操作，現在先原樣放回
  for (int i=0; i<H; ++i) {
    for (int j=0; j<W; ++j) {
      R[i][j] = oldR[i][j];
      // 在這裡試一個小改變
    }
  }
}`
 box.append(d)
}
function stepCard(box,num,inline=false){
 const card=paths[num]
 if(!card)return
 store.walk??={}
 let step=Math.max(0,Math.min(5,Number(store.walk[num])||0))
 box.replaceChildren();box.classList.add('walk4')
 const heading=document.createElement('strong'),desc=document.createElement('p'),buttons=document.createElement('div')
 buttons.className='nav4'
 const prev=btn(buttons,'上一步',()=>move(step-1))
 const count=document.createElement('span');buttons.append(count)
 const next=btn(buttons,'下一步',()=>move(step+1))
 box.append(heading,desc,buttons)
 if(!inline)btn(buttons,'帶到編輯區',()=>{if(num>=3)load(6);focusPath=num;showInline();dlg.close();$('dock4').scrollIntoView({block:'nearest'})})
 else btn(buttons,'收起',()=>{$('dock4').hidden=true})
 starterCard(box)
 function move(n){
  step=n;store.walk[num]=n;persist()
  heading.textContent=card[0]+' · '+labels4[n]+'　'+card[1]
  desc.textContent=card[n+2];count.textContent=(n+1)+' / 6'
  prev.disabled=n===0;next.disabled=n===5
  if(!inline&&focusPath===num&&!$('dock4').hidden)showInline()
 }
 move(step)
}
function showInline(){
 const box=$('dock4')
 box.hidden=focusPath<0
 if(!box.hidden)stepCard(box,focusPath,true)
}

function isTask(n=slot){return n>=3&&n<=5}
function showTask(){
 const n=slot,rec=list[n]
 modal('還原挑戰 · '+rec[0],'<b>'+rec[2]+'</b><p>以湖畔木屋為題圖。點圖片放大，挑戰完成後再換自己的照片試試。</p><div class="targets"></div><div class="row" id="options"></div><div id="steps"></div>')
 const box=body.querySelector('.targets')
 for(let [url,name] of [[boot.pictures[0],'原圖'],[boot.targets[n-3],'目標效果']]){
  let b=btn(box,'',()=>box.classList.toggle('large'))
  let im=new Image();im.src=url;im.alt=name
  let label=document.createElement('b');label.textContent=name;b.append(im,label)
 }
 stepCard($('steps'),n-3)
 btn($('options'),'換成題目原圖',()=>{dlg.close();photo(0)})
 btn($('options'),'回編輯區',()=>dlg.close())
}
function fileLink(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
async function standalone(){
 if(boot.worker){fileLink(new Blob([pristine],{type:'text/html;charset=utf-8'}),'FilterLab.html');return}
 async function textFile(url){let r=await fetch(url);if(!r.ok)throw Error(url);return r.text()}
 let [html,editor,studio,workerText,packed]=await Promise.all([textFile('./index.html?v=4'),textFile('./editor.js'),textFile('./studio.js?v=4'),textFile('./engine.js?v=4'),assets])
 if(!packed||!html.includes('id="boot"'))throw Error('not ready')
 const data={...boot,worker:workerText,pack:{}}
 for(const [name,buf] of Object.entries(packed)){
  const bytes=new Uint8Array(buf),pieces=[]
  for(let i=0;i<bytes.length;i+=24576)pieces.push(btoa(String.fromCharCode(...bytes.subarray(i,i+24576))))
  data.pack[name]=pieces.join('')
 }
 const start=html.indexOf('<script id="boot"')
 if(start<0)throw Error('missing boot')
 const safe=s=>s.replace(/<\/script/gi,'<\\/script')
 const parts=[html.slice(0,start),'<script id="boot" type="application/json">',JSON.stringify(data).replace(/</g,'\\u003c'),'</script><script>',safe(editor),'</script><script>',safe(studio),'</script></body></html>']
 fileLink(new Blob(parts,{type:'text/html;charset=utf-8'}),'FilterLab.html')
}
$('cpp').onclick=()=>{
 modal('帶走你的程式',`<div class="downloads">
 <button id="snippet">01　濾鏡函式 .cpp</button><p>交作業或下次匯入用。保留編輯區的程式與註解。</p>
 <button id="source">02　完整 C++ 原始碼 .cpp</button>
 <p id="sourceNote"></p>
 <details id="inspect"><summary>閱讀這次編譯的完整程式</summary><pre></pre></details>
 <details id="native"><summary>想在 Code::Blocks 套用同一張圖？</summary><p>以 C++11 或以上編譯完整程式。不附照片時會產生漸層測試圖。若要使用同一張照片，請將下方的 input.rgba 放進程式工作目錄。輸出為 filter-output.bmp，會覆蓋同名檔案。這個 BMP 預覽不保留透明度。</p><button id="raw">另存這張原圖的像素 input.rgba</button><p>這份檔案含有照片內容，請自行保管。請勿在電腦執行來源不明的程式。</p></details>
 <button id="site">03　離線網頁原始檔 .html</button><p id="siteNote">含三款示範、挑戰題圖、靈感館、小學堂與編譯器，約 30 MB。用 Chrome 或 Edge 開啟即可離線操作。用文字編輯器可閱讀原始碼。檔案不含你的照片、草稿或收藏。</p></div>`)
 $('snippet').onclick=()=>download(new Blob([code()],{type:'text/plain;charset=utf-8'}),'.cpp')
 function refresh(){
  if(!$('source'))return
  $('source').disabled=$('native').hidden=$('inspect').hidden=!compiled
  $('sourceNote').textContent=compiled?'包含你寫的函式、RGB 讀寫、範圍檢查和 main()。這份程式不含照片，不適合匯回編輯區。':'請先成功執行目前的程式，才能下載這次真正送進編譯器的內容。'
  $('inspect').querySelector('pre').textContent=compiled||''
 }
 refreshDialog=refresh;refresh()
 $('source').onclick=()=>{if(compiled)download(new Blob([compiled],{type:'text/plain;charset=utf-8'}),'-full.cpp')}
 $('raw').onclick=()=>fileLink(new Blob([orig.data]),'input.rgba')
 $('site').onclick=async e=>{
  let b=e.target;b.disabled=true;b.textContent='正在整理離線檔案…'
  try{await standalone();b.textContent='再次下載離線網頁'}catch{b.textContent='載入失敗，請等編譯器就緒後重試'}finally{b.disabled=false}
 }
}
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
 let area=$('recipes');area.replaceChildren();$('tasks').replaceChildren()
 list.slice(0,6).forEach(([name,tag],i)=>{
 if(i>=3){
 let b=btn($('tasks'),'',()=>{load(i);showTask()})
 b.classList.toggle('active',slot===i)
 b.innerHTML='<img alt=""><b>'+name+'</b><small>'+tag+'</small>'
 b.firstChild.src=boot.targets[i-3];return
 }
 let b=btn(area,'',()=>load(i));b.classList.toggle('active',slot===i)
 b.innerHTML='<canvas width="240" height="108"></canvas><b>'+name+'</b><small>'+tag+'</small>'
 const t=b.firstChild.getContext('2d'),w=240,h=108,k=Math.max(w/src.width,h/src.height)
 t.drawImage(src,(w-src.width*k)/2,(h-src.height*k)/2,src.width*k,src.height*k)
 const a=t.getImageData(0,0,w,h),d=a.data,o=d.slice()
 for(let j=0;j<d.length;j+=4){

 if(i===0)d[j]=d[j+1]=d[j+2]=Math.floor((o[j]+o[j+1]+o[j+2])/3)
 if(i===1)for(let c=0;c<3;c++)d[j+c]=255-o[j+c]
 if(i===2){d[j]+=45;d[j+2]-=36}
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
 if(ready)status('新照片已載入，請執行');$('ideas').disabled=false
 }catch(e){notice('無法解碼，請選擇 JPG、PNG 或 WebP。')}
}
$('photo').onclick=()=>{modal('換一張照片','<div class="samples"></div><p>使用自己的照片，長邊自動縮至 800 px。照片不會上傳。</p>');['湖畔木屋','午後小貓','山間湖泊'].forEach((t,i)=>{let b=btn(body.firstChild,t,()=>{dlg.close();photo(i)});let im=new Image();im.src=boot.pictures[i];im.alt='';b.prepend(im)});btn(body,'選擇裝置上的照片',()=>{dlg.close();$('file').click()})}
$('file').onchange=e=>{if(e.target.files.length)photo(e.target.files[0]);e.target.value=''}
$('stage').ondragover=e=>e.preventDefault()
$('stage').ondrop=e=>{e.preventDefault();if(e.dataTransfer.files[0])photo(e.dataTransfer.files[0])}
// 靈感館只產生觀察用的試色圖，不寫入學生的 C++ 與成品畫布。
const styles=[
 ['昭和回憶','暖色、顆粒與暗角','先看四個角落，再看看中央的亮度。為什麼同樣的顏色到了邊緣會暗下來？','試著用像素到畫面中心的距離，決定要保留幾成亮度。'],
 ['賽博龐克','霓虹雙色與色版位移','暗處泛藍，亮處染上桃紅，輪廓旁還多出另一條邊。','可以依照亮度選擇色調，再讓一種顏色從隔壁幾欄取樣。'],
 ['油畫世界','鄰近取樣與色彩量化','細碎的葉片聚成色塊，屋頂和天空的交界仍看得見。','把附近的像素依亮度分組，找出人數最多的組別，再取那一組的平均色。'],
 ['訊號不良','水平錯位與掃描線','找出畫面中斷開的直線。哪些列一起移動？哪些列比較暗？','把連續幾列視為一組，讓整組共用位移量。別忘了處理超過左右邊界的位置。'],
 ['櫻花初戀','柔焦、粉色與提亮','看亮處的邊緣，像是光暈散到旁邊。哪個通道變化最明顯？','把一點鄰居的平均色混回原色，再提高紅色與亮度。'],
 ['昨日新聞','灰階與網點印刷','想像只能用黑墨和米色紙。看起來灰灰的地方，墨點有多大？','把畫面分成小格，越暗的格子就畫越大的黑點。'],
 ['破碎記憶','遞迴切割與區塊位移','照片分成大小不同的碎片，同一塊裡的景物一起平移。','把大區域反覆分成四塊。每一塊可以決定繼續切割或停止，最後再移動整塊。'],
 ['平行宇宙','對稱與局部反色','以中線為界，追蹤同一個物件在另一側出現的位置與顏色。','先想想另一側的座標，再決定哪些區帶要反色。']
]
function renderIdea(input,k){
 const {width:w,height:h,data:a}=input,out=new ImageData(w,h),d=out.data
 const clamp=(x,n)=>Math.max(0,Math.min(n-1,x)),pos=(x,y)=>4*(clamp(y,h)*w+clamp(x,w))
 const unit=Math.max(1,Math.round(Math.max(w,h)/145))
 let seed=7641
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const lum=i=>(a[i]*3+a[i+1]*6+a[i+2])/10
 const set=(i,r,g,b)=>{d[i]=r;d[i+1]=g;d[i+2]=b;d[i+3]=a[i+3]}
 if(k===6){
  function tile(x,y,W,H,depth){
   if(W>unit*7&&H>unit*7&&depth<5&&(depth<2||rand()<.59)){
    const l=W>>1,t=H>>1
    tile(x,y,l,t,depth+1);tile(x+l,y,W-l,t,depth+1);tile(x,y+t,l,H-t,depth+1);tile(x+l,y+t,W-l,H-t,depth+1);return
   }
   let dx=Math.round((rand()-.5)*w*.135),dy=Math.round((rand()-.5)*h*.11),v=.85+rand()*.32
   for(let j=y;j<y+H;j++)for(let i=x;i<x+W;i++){
    const p=pos(i+dx,j+dy),f=(i===x||j===y)?.72:v
    set(pos(i,j),a[p]*f,a[p+1]*f,a[p+2]*f)
   }
  }
  tile(0,0,w,h,0);return out
 }
 const hist=new Int32Array(32)
 const focus=k===4?document.createElement('canvas'):null
 let soft
 if(focus){
  focus.width=w;focus.height=h
  const c=focus.getContext('2d');c.putImageData(input,0,0)
  c.filter='blur('+unit*1.6+'px)';c.drawImage(focus,0,0);soft=c.getImageData(0,0,w,h).data
 }
 let shift=0
 for(let y=0;y<h;y++){
  if(k===3&&y%(unit*2)===0)shift=Math.round((rand()-.5)*w*(rand()<.33?.20:.014))
  for(let x=0;x<w;x++){
   const i=4*(y*w+x),r=a[i],g=a[i+1],b=a[i+2]
   if(k===0){
    const f=1-.28*((2*x/w-1)**2+(2*y/h-1)**2),n=18*(rand()-.5)
    set(i,(r*.94+40)*f+n,(g*.85+29)*f+n,(b*.67+24)*f+n)
   }else if(k===1){
    const j=pos(x+unit,y),p=pos(x-unit,y),t=lum(i)/255
    set(i,a[j]*1.12+60*t-24,g*.55+55*Math.max(0,2*t-1),a[p+2]*.88+70+50*Math.sin(t*Math.PI))
   }else if(k===2){
    hist.fill(0)
    let best=0
    for(let dy=-unit;dy<=unit;dy+=Math.max(1,unit>>1))for(let dx=-unit;dx<=unit;dx+=Math.max(1,unit>>1)){
     const p=pos(x+dx,y+dy),z=(lum(p)>>5)*4
     hist[z]++;hist[z+1]+=a[p];hist[z+2]+=a[p+1];hist[z+3]+=a[p+2]
     if(hist[z]>hist[best])best=z
    }
    const q=c=>Math.round(hist[best+c]/hist[best]/21)*21
    set(i,q(1),q(2),q(3))
   }else if(k===3){
    const j=pos((x+shift+w)%w,y),f=y%Math.max(2,unit)<unit*.35?.57:1.09
    set(i,a[pos((x+shift+unit+w)%w,y)]*f,a[j+1]*f,a[j+2]*f)
   }else if(k===4){
    set(i,63+r*.48+soft[i]*.47,34+g*.5+soft[i+1]*.37,55+b*.52+soft[i+2]*.39)
   }else if(k===5){
    let step=unit*2,u=x%step,v=y%step,light=lum(pos(x-u+unit,y-v+unit))/255
    let ink=(u-unit+.5)**2+(v-unit+.5)**2 < unit*unit*1.65*(1-light)
    if(ink)set(i,32,38,43);else set(i,250,240,211)
   }else{
    const p=pos(Math.min(x,w-1-x),y),flip=(x>=w/2)!==(y>h*.72)
    if(flip)set(i,255-a[p],255-a[p+1],255-a[p+2]);else set(i,a[p],a[p+1],a[p+2])
   }
  }
 }
 return out
}
let selected=0
function ideas(){
 if(!orig)return
 modal('濾鏡靈感館',`<div id="inspire">
 <div class="row"><span>試色不會改寫程式。換照片會同步更換編輯區的原圖。</span><button id="switchPic">換照片</button><input type="file" id="galleryFile" hidden accept="image/jpeg,image/png,image/webp"></div>
 <div class="ideaGrid"><div><canvas id="sample" aria-label="濾鏡預覽"></canvas>
 <div class="row"><button id="toggle">看原圖</button><label for="amount">強度</label><input id="amount" type="range" min="0" max="100" value="100"><output id="strength">100%</output></div><div id="sampleRGB"></div></div>
 <div id="styleList"></div></div>
 <h3 id="styleName"></h3><p id="look"></p><details id="guide"><summary>想自己做？展開六步提示</summary><div id="ideaHints"></div></details>
 <div class="row"><button id="try">前往自由創作</button><button id="learn">先學影像原理</button></div></div>`)
 const input=orig,C=$('sample'),c=C.getContext('2d'),W=C.width=input.width,H=C.height=input.height
 let raw=false,effect,display=new ImageData(W,H),X=W>>1,Y=H>>1
 function inspect(){
  let p=(Y*W+X)*4
  $('sampleRGB').textContent='['+Y+']['+X+']　原圖 ('+input.data.slice(p,p+3).join(', ')+') → 預覽 ('+display.data.slice(p,p+3).join(', ')+')'
 }
 function paint(){
  const t=raw?0:$('amount').value/100
  for(let i=0;i<input.data.length;i++)display.data[i]=input.data[i]*(1-t)+effect.data[i]*t
  c.putImageData(display,0,0);$('strength').textContent=Math.round(t*100)+'%';$('toggle').textContent=raw?'看效果':'看原圖';inspect()
 }
 function pick(k){
  selected=k;raw=false;effect=renderIdea(input,k)
  $('styleName').textContent=styles[k][0]+' · '+styles[k][1]
  $('look').textContent=styles[k][2];stepCard($('ideaHints'),k+3)
  Array.from($('styleList').children).forEach((b,i)=>b.setAttribute('aria-pressed',i===k))
  paint()
 }
 const tiny=document.createElement('canvas'),scale=Math.min(1,178/Math.max(W,H))
 tiny.width=Math.max(1,Math.round(W*scale));tiny.height=Math.max(1,Math.round(H*scale))
 const tc=tiny.getContext('2d');tc.drawImage(src,0,0,tiny.width,tiny.height)
 const thumb=tc.getImageData(0,0,tiny.width,tiny.height)
 styles.forEach(([name],i)=>{
  const b=btn($('styleList'),name,()=>pick(i)),t=document.createElement('canvas')
  t.width=tiny.width;t.height=tiny.height;t.getContext('2d').putImageData(renderIdea(thumb,i),0,0);b.prepend(t)
 })
 C.onpointermove=C.onpointerdown=e=>{
  let a=C.getBoundingClientRect();X=Math.min(W-1,Math.max(0,Math.floor((e.clientX-a.left)*W/a.width)));Y=Math.min(H-1,Math.max(0,Math.floor((e.clientY-a.top)*H/a.height)));inspect()
 }
 $('amount').oninput=()=>{raw=false;paint()};$('toggle').onclick=()=>{raw=!raw;paint()}
 $('switchPic').onclick=()=>$('galleryFile').click()
 $('galleryFile').onchange=async e=>{
  const f=e.target.files[0];if(!f)return
  const inputField=e.target
  await photo(f)
  if(dlg.open&&inputField.isConnected){if(orig===input){$('look').textContent='照片無法開啟，請再選一次。';return}ideas()}
 }
 $('try').onclick=()=>{load(6);focusPath=selected+3;showInline();dlg.close();$('dock4').scrollIntoView({block:'nearest'})};$('learn').onclick=()=>knowledge(3)
 pick(selected)
}
$('ideas').onclick=ideas

const units=[
['像素與座標',`<h3>一張照片裡有幾個數字？</h3>
<p>把照片放大到看見一格格小方塊。每一格叫做像素（pixel）。解析度通常先說寬、再說高。800 × 534 表示每列有 800 格，一共有 534 列，合計 427,200 個像素。</p>
<div class="tray"><b>試著點最右下角的格子</b><div id="cells"></div><output id="cellText"></output></div>
<h3>為什麼先寫 i 再寫 j？</h3><p>在這個實驗室，先選從上往下的第幾列，再選從左往右的第幾欄。因此平面位置 (x, y) 對應到 <code>[y][x]</code>。向右一格是 j 加 1，向下一格是 i 加 1。這裡的 y 往下增加。</p>
<p>索引從 0 開始。寬 W、高 H 的右下角是 <code>[H-1][W-1]</code>。如果寫成 <code>[H][W]</code>，兩個方向都超出一格。實驗室會回報第一個越界的通道座標。</p>
<p id="currentSize"></p><p>照片顯示在小螢幕上時，畫面可能再縮小。像素觀察器和程式使用的是工作圖片的座標。</p>`],
['RGB 與 255',`<h3>為什麼三個數就能描述一種顏色？</h3>
<p>螢幕用紅光 R、綠光 G、藍光 B 混出顏色。試著只開紅燈，再加綠燈，就會看到黃色。三盞都關是黑色，三盞都開到最大是白色。三個值相同會落在灰階上。</p>
<div class="tray"><div id="swatch"></div><div id="sliders"></div><output id="colorCode"></output><div class="row" id="preset"></div></div>
<h3>從 8 個開關推回 255</h3><p>一個位元（bit）只能是 0 或 1。兩個位元可排出 00、01、10、11 四種狀態。這裡每個通道用 8 位元，也就是 1 byte，共有 2⁸ = 256 種狀態。把 0 也算進去，最後一個值就是 <b>255</b>。</p>
<div class="tray"><b>點開關，試著湊出 255 或 128</b><div id="bits"></div><output id="sum"></output></div>
<p>三個 8 位元通道可以組合出 256³ = 16,777,216 種 RGB 色碼。這是本課使用的格式，有些圖像會用 10 或 16 位元記錄一個通道。</p>
<h3>#FF8000 怎麼讀？</h3><p>把 # 後面六個字元兩兩分組，依序就是紅、綠、藍。十六進位用 A～F 代表 10～15，兩位剛好能表示一個通道。FF = 15 × 16 + 15 = 255，80 = 8 × 16 + 0 = 128，00 = 0。這個色碼代表橘色 (255, 128, 0)。</p>
<p>有些圖片另有 Alpha 通道。0 表示完全透明，255 表示完全不透明。這裡修改 RGB 時保留原本的 Alpha，所以完全透明的地方即使改成紅色，也看不到紅色。</p>`],
['色彩運算',`<h3>同一個像素，三種處理</h3><p>拿 (60, 120, 210) 做實驗。先猜結果，再展開計算。</p>
<details><summary>灰階顯影會得到哪一種灰？</summary><p>三色的平均是 (60 + 120 + 210) ÷ 3 = 130，寫回三個通道得到 (130, 130, 130)。先把平均存進變數，才能避免後面算到已改過的值。簡單平均方便入門，人眼對綠光等成分的敏感度不同，其他軟體的加權灰階可能看起來不一樣。</p></details>
<details><summary>底片反轉兩次會怎樣？</summary><p>逐一用 255 減去原值，得到 (195, 135, 45)。再做一次，255 − (255 − 原值) 就回到原值。連按兩次「執行」都會從原圖開始，要在同一次程式裡做兩次才看得出來。</p></details>
<details><summary>暖陽沖印為什麼偏暖？</summary><p>紅色加 45、藍色減 36、綠色不動，變成 (105, 120, 174)。這是相對原圖變暖，並不表示每個像素都會變成橘色。</p></details>
<h3>加太多，細節會消失</h3><p>在實驗室裡，R、G、B 用整數計算，直到輸出才限制在 0～255。例如 240 + 45 = 285，最後顯示 255。原本 230 和 240 的兩格都可能變成 255，亮部就失去了層次。C++ 的 int 本身不會自動做這件事。</p>
<h3>亮度、對比與飽和度</h3><p>三色一起加相同數值可以提亮。增加對比會讓暗的更暗、亮的更亮，例如讓 128 兩側的數值離 128 更遠。降低飽和度可以把三個通道逐步拉向同一個灰階值。</p>
<p>想讓濾鏡只有一半強度？對應通道取原值與效果值的平均。若原值 40、效果值 200，一半強度就是 120。靈感館的強度拉桿就是這種混合。</p>
<p>注意整數運算，5 / 2 只會得到 2。要算 30% 可以先乘 30 再除以 100，先算 30 / 100 會得到 0。</p>`],
['位置與取樣',`<h3>這一格的顏色，要去哪裡拿？</h3>
<p>只看自己，就能做反色或調亮。改看別處，就能做位移或扭曲。把輸出位置當成空格，問自己要去哪個輸入位置找顏色。這個動作叫取樣。</p>
<div class="tray"><b>想把一列往右移一格，左邊補黑</b><pre>原來　10　20　30　40
預期　 0　10　20　30</pre>
<details><summary>為什麼結果可能全是 10？</summary><p>從左到右，把 10 寫到第二格後，第三格讀到的第二格已經變成 10。一路寫下去就會複製同一個值。可以先備份原列，或在這個例子裡由右往左寫，最後再補 0。</p></details></div>
<h3>隔壁沒有像素怎麼辦？</h3><p>在最左邊讀 j−1 會得到 −1。你可以保留原色、改用最近的合法位置、從另一端繞回，或補上指定背景色。這個決定會改變邊框的樣子。</p>
<h3>把鄰居也算進來</h3><p>模糊可以從附近取平均。假設一列亮度是 30、240、30，中間的亮點經三格平均後會變成 100。換成二維就能看周圍 3 × 3 的九格。若角落只採用四格，就要除以 4。需要原圖資料時，先保存，再寫回結果。</p>
<h3>讓運算跟著圖片大小走</h3><p>一張 800 × 534 的照片，中心和 534 × 800 的直式照不同。設計區域時用 W、H 表達相對位置。例如最右側四分之一的起點在 3 × W / 4 附近。把作品換到另一張照片試跑，就能看出寫死座標的問題。</p>
<p>每個像素查 3 × 3 鄰居約需九次取樣，改成 9 × 9 就是八十一次。若計算太久，先縮小取樣範圍。</p>`],
['圖檔與交件',`<h3>從照片到 C++，再回到照片</h3>
<p>瀏覽器解開 JPG、PNG 或 WebP，必要時把長邊縮到 800 像素。程式拿到的是縮放後的 RGB 表格。處理完才轉成 PNG。比較拉桿只影響螢幕上的預覽，下載會輸出整張成品。</p>
<p>JPG 常利用有損壓縮減少檔案大小，細節或顏色可能變動。PNG 可保留透明度，用無損方式儲存輸出的像素。轉存 PNG 不會把先前已丟失的細節補回來。</p>
<h3>為什麼 800 × 534 的圖片不一定是 1.7 MB？</h3><p>工作圖片的 RGBA 每格四個位元組，未壓縮共 800 × 534 × 4 = 1,708,800 bytes。檔案大小還取決於圖片內容、壓縮和額外資訊，記憶體裡也可能同時存放多張表格。</p>
<h3>什麼會留下來？</h3><p>相片只在本機處理。草稿與收藏留在目前瀏覽器，不會跟著帳號移到另一台電腦。共用電腦要先下載作品，再到「我的作品」清除紀錄。</p>
<p>下次要繼續寫或交作業，選「原始檔 → 01 濾鏡函式」。02 含完整主程式，適合閱讀或在桌面試跑。03 是離線實驗室，不含你的個人作品。input.rgba 含有照片像素，請自行保管。</p>`]
]
function knowledge(page=0){
 modal('影像小學堂','<div id="lesson"><div id="units"></div><article id="chapter"></article><div class="row" id="turn"></div></div>')
 units.forEach(([title],i)=>{let b=btn($('units'),title,()=>knowledge(i));b.setAttribute('aria-pressed',page===i)})
 $('chapter').innerHTML=units[page][1]
 if(page===0){
  for(let n=0;n<12;n++){
   const i=Math.floor(n/4),j=n%4
   let b=btn($('cells'),'['+i+']['+j+']',()=>{
    for(const other of $('cells').children)other.setAttribute('aria-pressed',other===b)
    $('cellText').textContent='寬 4、高 3。座標 ('+j+', '+i+') 對應 R['+i+']['+j+'] 的紅色值。'+(n===11?' 答對了！':'')
   })
  }
  $('cells').firstChild.click()
  if(orig)$('currentSize').textContent='目前照片寬 '+orig.width+'、高 '+orig.height+'，右下角是 ['+(orig.height-1)+']['+(orig.width-1)+']。'
 }
 if(page===1){
  const rgb=orig?Array.from(orig.data.slice(4*(y*orig.width+x),4*(y*orig.width+x)+3)):[255,128,0]
  const set=values=>{
   let v=values.map(Number)
   Array.from($('sliders').querySelectorAll('input')).forEach((s,i)=>{s.value=v[i];s.nextElementSibling.textContent=v[i]})
   $('swatch').style.background='rgb('+v.join(',')+')'
   $('colorCode').textContent='RGB ('+v.join(', ')+')　#'+v.map(n=>n.toString(16).padStart(2,'0')).join('').toUpperCase()
  }
  ;['R 紅','G 綠','B 藍'].forEach((name,i)=>{
   $('sliders').insertAdjacentHTML('beforeend','<label>'+name+'<input aria-label="'+name+'" type="range" max="255"><output></output></label>')
  })
  $('sliders').oninput=()=>set(Array.from($('sliders').querySelectorAll('input'),s=>s.value))
  ;[['目前像素',rgb],['紅',[255,0,0]],['黃',[255,255,0]],['橘',[255,128,0]],['灰',[128,128,128]],['白',[255,255,255]],['黑',[0,0,0]]].forEach(([t,v])=>btn($('preset'),t,()=>set(v)))
  set(rgb)
  let value=128
  function bits(){
   let terms=[]
   Array.from($('bits').children).forEach((b,i)=>{let weight=1<<(7-i),on=!!(weight&value);b.innerHTML=Number(on)+'<small>'+weight+'</small>';b.setAttribute('aria-pressed',on);if(on)terms.push(weight)})
   $('sum').textContent=value.toString(2).padStart(8,'0')+'₂ = '+(terms.join(' + ')||'0')+' = '+value
  }
  for(let i=7;i>=0;i--)btn($('bits'),'',()=>{value^=1<<i;bits()})
  bits()
 }
 if(page)btn($('turn'),'上一節',()=>knowledge(page-1))
 if(page<4)btn($('turn'),'下一節 · '+units[page+1][0],()=>knowledge(page+1))
 else btn($('turn'),'看交件清單',()=>$('help').click())
}
$('concepts').onclick=()=>knowledge()

let token=0,assets,engine,first=true
async function prepare(){
 if(boot.worker){engine=URL.createObjectURL(new Blob([boot.worker],{type:'text/javascript'}));return boot.pack}
 engine='./engine.js?v=4'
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
 if(d.ready){ready=true;update();status('編譯器就緒');if(first&&!isTask()&&orig&&code()===list[slot][4]){first=false;execute()}return}
 if(d.running){status('執行 C++…');timer=setTimeout(()=>{bootUp();error('執行超過 5 秒，已停止。檢查迴圈和遞迴的終止條件。')},5000);return}
 busy=false;update()
 if(d.err){if(!ready)fail(d.err);else error(d.err);return}
 compiled=d.source;refreshDialog();result=new ImageData(new Uint8ClampedArray(d.out),src.width,src.height)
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
$('ideas').disabled=true
load(slot)
photo(0).then(()=>{if(first&&!isTask()&&ready&&code()===list[slot][4])execute()})
bootUp()
})()