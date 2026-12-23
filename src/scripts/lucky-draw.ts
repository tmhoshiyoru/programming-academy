import { cock, sight, throwDart } from './lucky-dart';
import { bindSticks, cancelStick, fillBox, takeStick } from './lucky-box';
import { indexFor, parseList, parseTasks, dartScore } from '../lib/lucky-draw.mjs';

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const buttons = (selector: string) => Array.from(document.querySelectorAll<HTMLButtonElement>(selector));
const names = el<HTMLTextAreaElement>('draw-items');
const jobs = el<HTMLTextAreaElement>('draw-what');
const count = el<HTMLInputElement>('draw-count');
const spaces = el<HTMLInputElement>('spaces');
const auto = el<HTMLInputElement>('auto-assign');
const range = el<HTMLInputElement>('range-end');
const result = el<HTMLButtonElement>('reveal');
const status = el('draw-status');
const action = el<HTMLButtonElement>('draw-now');
const copy = el<HTMLButtonElement>('copy-results');
const restart = el<HTMLButtonElement>('restart');
const dialog = el<HTMLDialogElement>('confirm-reset');
const theater = document.querySelector<HTMLElement>('.theater')!;
const canvas = document.querySelector<HTMLCanvasElement>('.dial canvas')!;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const games = {
  box: ['隨機抽一支','挑一支喜歡的籤，按住往上拉，亮起時鬆手。'],
  wheel: ['轉動轉盤','轉一圈，看看金色轉盤會停在哪一格。'],
  dart: ['投出飛鏢','按住瞄準、鬆手投鏢。分數不影響抽籤。'],
  pop: ['隨機戳一顆','挑一顆氣球，點一下戳破它！'],
  gacha: ['扭一顆蛋','點一下旋鈕，看看誰藏在扭蛋裡。'],
  cards: ['隨機翻一張','挑一張幸運牌，點一下翻面。']
};
type Game = keyof typeof games;
type RecordItem = { name: string; job: string; extra: string };
let game: Game = 'box';
let assignment = false;
let pool: string[] = [];
let tasks: string[] = [];
const history: RecordItem[] = [];
let busy = false;
let skip = false;
let finishWait: (() => void) | undefined;
let nextTick: number | undefined;
let soundOn = false;
let audio: AudioContext | undefined;
let shot = {x: 0, y: 0, aimed: false};

function say(text: string, error = false) {
  status.textContent = text;
  status.classList.toggle('error',error);
}
function pressed(button: HTMLElement, active: boolean) {
  button.setAttribute('aria-pressed', String(active));
}
function beep(frequency: number, length = .1, delay = 0) {
  if (!soundOn || !audio) return;
  const t = audio.currentTime + delay;
  const osc = audio.createOscillator(), gain = audio.createGain();
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(.075,t);
  gain.gain.exponentialRampToValueAtTime(.0001,t+length);
  osc.connect(gain).connect(audio.destination);
  osc.start(t); osc.stop(t+length);
}
el('sound').onclick = async () => {
  try {
    if (!soundOn) {
      audio ??= new AudioContext();
      await audio.resume();
    }
    soundOn = !soundOn;
    pressed(el('sound'),soundOn);
    beep(784,.18);
  } catch { say('裝置無法播放音效，仍可正常抽籤。'); }
};
function effect(id:Game, duration:number) {
  if(!soundOn || reduced.matches)return;
  if(id==='wheel'){
    const started=performance.now();
    function tick(){
      const t=(performance.now()-started)/duration;
      if(!busy || skip || t>=1 || !soundOn)return;
      beep(670-200*t,.055);
      nextTick=window.setTimeout(tick,55+Math.round(340*t*t));
    }
    tick();
  } else if(id==='box'||id==='gacha'){
    for(let i=0;i<5;i++)beep([295,393,330,440,494][i],.08,.1*i);
  } else if(id==='dart')return;
  else if(id==='pop'){beep(930,.07,.31);beep(190,.1,.34);}
  else {beep(490,.13);beep(740,.15,.24);}
}
function confetti(x=50,y=52) {
  if (reduced.matches) return;
  const container = el('confetti');
  for (let i=0;i<48;i++) {
    const bit = document.createElement('i');
    bit.style.cssText = 'left:'+x+'%;top:'+y+'%;background:'+['#ff8ca0','#ffde73','#a0ffda','#c3b4ff','#80dafa'][i%5];
    container.append(bit);
    const dx = (Math.random()-.5)*container.clientWidth;
    const peak = -40-Math.random()*container.clientHeight*.55;
    const flight = bit.animate([
      {transform:'scale(.4)'},
      {transform:'translate('+dx*.62+'px,'+peak+'px) rotate(300deg)',offset:.35},
      {transform:'translate('+dx+'px,360px) rotate(690deg)',opacity:0}
    ],{duration:1000+Math.random()*600,easing:'ease-out'});
    flight.onfinish = ()=> bit.remove();
  }
}

// The sector centered at twelve o'clock is index zero; rotate the selected sector back to it.
function paintWheel() {
  if (game!=='wheel') return;
  const ctx = canvas.getContext('2d')!;
  const n = Math.min(60, pool.length || 8);
  const gap = 2*Math.PI/n;
  const palette=['#ffd37a','#ac9aff','#78dfcd','#ff9184','#f6b4df','#89c7ff'];
  canvas.style.transform='none';
  ctx.clearRect(0,0,1000,1000);
  ctx.save(); ctx.translate(500,500);
  const brass=ctx.createLinearGradient(-250,-490,250,490);
  ['#ffea90','#a35316','#fff1a3','#bf5b1f','#ffe8a0','#873815','#ffc656'].forEach((c,i)=>brass.addColorStop(i/6,c));
  function ring(r:number,fill:string|CanvasGradient){
    ctx.beginPath();ctx.arc(0,0,r,0,2*Math.PI);ctx.fillStyle=fill;ctx.fill();
  }
  ring(497,brass);ring(487,'#6c2732');ring(459,brass);
  const sheen=ctx.createRadialGradient(0,0,62,0,0,449);
  sheen.addColorStop(0,'#68283866');sheen.addColorStop(.24,'#fff6c832');
  sheen.addColorStop(.84,'#fffee221');sheen.addColorStop(1,'#4b102233');
  for(let i=0;i<n;i++){
    ctx.save(); ctx.rotate(i*gap-Math.PI/2);
    ctx.beginPath(); ctx.moveTo(0,0); ctx.arc(0,0,449,-gap/2,gap/2); ctx.closePath();
    ctx.fillStyle=palette[i%palette.length]; ctx.fill(); ctx.fillStyle=sheen;ctx.fill();
    ctx.strokeStyle='#83402e';ctx.lineWidth=n>30?2:4;ctx.stroke();
    if(n<=30){ctx.strokeStyle='#fff3bd';ctx.lineWidth=1.8;ctx.stroke();}
    if(n<=18){
      ctx.fillStyle='#fffdf7';ctx.font='32px serif';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText('✦',133,0);
    }
    const label = !pool.length ? '✦' : pool.length>60 ? String(i+1) : pool[i];
    const letters=Array.from(label);
    const text=letters.length>8?letters.slice(0,7).join('')+'…':label;
    ctx.fillStyle='#2b1e44';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='bold '+Math.min(58,Math.floor(1380/n))+'px system-ui,sans-serif';
    if (i>n/2) { ctx.rotate(Math.PI);ctx.fillText(text,-296,0,266); }
    else ctx.fillText(text,296,0,266);
    ctx.restore();
  }
  for(let i=0;i<32;i++){
    ctx.rotate(Math.PI/16);ctx.save();ctx.translate(472,0);
    ctx.shadowColor='#ff9d10';ctx.shadowBlur=18;
    ring(12,i%2?'#fffce6':'#ffb434');ring(7,'#fffedb');ctx.restore();
  }
  ctx.restore();
}
function hideResult(){
  result.hidden=true;
  for (const art of document.querySelectorAll<HTMLElement>('.scene > .art')) art.inert=busy;
  el('confetti').replaceChildren();
}
function done(){ return !pool.length || (assignment && history.length>=tasks.length); }
function update(){
  const locked = busy || history.length>0;
  for (const input of [names,jobs,spaces,range,...buttons('#clear-list,#demo,#create-range,[data-mode]')]) input.disabled=locked;
  for (const input of [count,auto,...buttons('#less,#more,[data-game],.switcher')]) input.disabled=busy;
  restart.disabled=busy || !history.length;
  copy.disabled=busy || !history.length;
  for (const art of document.querySelectorAll<HTMLElement>('.scene > .art')) art.inert=busy || !result.hidden;
  el('left').textContent=String(pool.length);
  el('tally').textContent=String(history.length);
  el('empty').hidden=!!history.length;
  const next = tasks[history.length];
  el('task-label').hidden=!assignment || !next;
  el('task-label').textContent=next?'下一個任務　'+next:'';
  el('action-label').textContent=busy?'跳過動畫，直接揭曉':history.length&&done()?'重新洗籤':games[game][0];
  if (history.length) el('roster-note').textContent='名單已鎖定，重新洗籤後可編輯。切換遊戲不會重複抽出。';
}
function hint() {
  if (!pool.length && !history.length) return say('貼上名單，或用試玩名單試試看。');
  if (done() && history.length) return say('這輪抽完了！可複製紀錄，或重新洗籤。');
  if (assignment && !tasks.length) return say('請先填寫要分配的任務。');
  if (game==='wheel' && pool.length>60) return say('超過 60 籤，轉盤以分區號碼顯示，停下後揭曉姓名。');
  say(games[game][1]);
}
function readInputs(){
  if (history.length || busy) return;
  const parsed=parseList(names.value,spaces.checked);
  pool=parsed.entries;
  fillBox(pool);
  tasks=assignment?parseTasks(jobs.value):[];
  el('total').textContent=String(pool.length);
  el('roster-note').textContent=parsed.duplicates
    ? '已合併 '+parsed.duplicates+' 筆重複名稱。同名請加座號區分。'
    : '同一輪不重複抽出，相同名稱合併為一籤。';
  hideResult(); paintWheel(); update(); hint();
}
for (const field of [names,jobs,spaces]) field.oninput=readInputs;
for (const b of buttons('[data-mode]')) b.onclick=()=>{
  assignment=b.dataset.mode==='assign';
  for(const item of buttons('[data-mode]')) pressed(item,item===b);
  el('free-pane').hidden=assignment;
  el('assign-pane').hidden=!assignment;
  readInputs();
};
for (const b of buttons('[data-game]')) b.onclick=()=>{
  if (busy) return;
  cancelAim();
  game=b.dataset.game as Game;
  for (const item of buttons('[data-game]')) pressed(item,item===b);
  for (const id of Object.keys(games)) el(id).hidden=id!==game;
  theater.dataset.scene=game;
  if(game==='dart'){aim(0,0);shot.aimed=false;}
  hideResult(); paintWheel(); update(); hint();
};
function replaceList(value: string){
  if(names.value.trim() && names.value!==value && !confirm('要取代目前的名單嗎？')) return;
  names.value=value; readInputs();
}
el('demo').onclick=()=>replaceList('小青、小宇、小安、橘子、小葵、阿布、可可、小雨、米粒、小光、小白、豆花');
el('clear-list').onclick=()=>replaceList('');
el('create-range').onclick=()=>{
  if (!range.reportValidity()) return;
  replaceList(Array.from({length:range.valueAsNumber},(_,i)=>String(i+1).padStart(2,'0')).join('、'));
};
el('less').onclick=()=>{count.value=String(Math.max(1,(parseInt(count.value)||1)-1));};
el('more').onclick=()=>{count.value=String(Math.min(pool.length||1,(parseInt(count.value)||0)+1));};
restart.onclick=()=>{dialog.returnValue='cancel';dialog.showModal();};
dialog.onclose=()=>{
  if(dialog.returnValue!=='ok')return;
  history.length=0;el('draw-results').replaceChildren();
  readInputs();
};
copy.onclick=async()=>{
  const text=history.map((v,i)=>[String(i+1)+'.',v.job,v.name,v.extra].filter(Boolean).join('　')).join('\n');
  try{await navigator.clipboard.writeText(text);copy.textContent='已複製 ✓';setTimeout(()=>copy.textContent='複製結果',1500);}
  catch { window.prompt('請選取並複製結果',text); }
};
function project(on:boolean){
  el('draw-view').classList.toggle('projecting',on);
  pressed(el('project'),on);
  for (const node of document.querySelectorAll<HTMLElement>('.lab-heading, .site-header, .site-footer')) node.inert=on;
  el('project').title=on?'結束投影（Esc）':'切換投影模式';
}
el('project').onclick=()=>{
  const on=!el('draw-view').classList.contains('projecting');
  if(on && ((!pool.length&&!history.length) || (assignment&&!tasks.length))) { say('先填好名單與抽籤設定，再開啟投影。',true); return; }
  project(on);
};
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!dialog.open) project(false);
});
result.onclick=()=>{ if(!busy){hideResult();paintWheel();hint();} };

function aim(x:number,y:number) {
  const distance=Math.hypot(x,y), scale=Math.min(1,119.9/(distance||1));
  shot={x:x*scale,y:y*scale,aimed:true};
  sight(shot);
}
function dartSound(hit:boolean) {
  if(!soundOn||!audio)return;
  const t=audio.currentTime;
  const duration=hit ? .11 : .29;
  const noise=audio.createBuffer(1,Math.ceil(audio.sampleRate*duration),audio.sampleRate);
  const data=noise.getChannelData(0);
  for(let i=0;i<data.length;i++) data[i]=2*Math.random()-1;
  const source=audio.createBufferSource(), band=audio.createBiquadFilter(), gain=audio.createGain();
  source.buffer=noise; band.type=hit?'lowpass':'bandpass';
  band.frequency.setValueAtTime(hit?3200:2400,t);
  band.frequency.exponentialRampToValueAtTime(hit?190:400,t+duration);
  gain.gain.setValueAtTime(hit ? .55 : .002,t);
  gain.gain.linearRampToValueAtTime(hit ? .35 : .14,t+(hit ? .009 : .075));
  gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
  source.connect(band).connect(gain).connect(audio.destination);source.start();
  if(hit){beep(126,.18);beep(82,.2,.018);}
}
function aimAt(event:MouseEvent){
  const rect=el('dart').querySelector('.target')!.getBoundingClientRect();
  aim((event.clientX-rect.left)/rect.width*300-150,(event.clientY-rect.top)/rect.height*300-150);
}
const dartButton=el<HTMLButtonElement>('dart');
let pointer:number|undefined;
function cancelAim(){
  if(pointer===undefined)return;
  const id=pointer;pointer=undefined;
  if(dartButton.hasPointerCapture(id))dartButton.releasePointerCapture(id);
  cock(false);
}
dartButton.onpointerdown=e=>{
  if(busy||!e.isPrimary||e.button!==0||pointer!==undefined)return;
  pointer=e.pointerId;
  dartButton.setPointerCapture(pointer);
  aimAt(e);cock(true);
};
dartButton.onpointermove=e=>{
  if(!busy && (e.pointerId===pointer || (pointer===undefined&&e.pointerType==='mouse')))aimAt(e);
};
dartButton.onpointerup=e=>{
  if(busy||e.pointerId!==pointer)return;
  aimAt(e);cancelAim();void draw();
};
dartButton.onlostpointercapture=dartButton.onpointercancel=e=>{if(e.pointerId===pointer)cancelAim();};
dartButton.oncontextmenu=e=>e.preventDefault();
window.addEventListener('blur',cancelAim);
window.addEventListener('keydown',e=>{if(e.key==='Escape')cancelAim();});
el('dart').onkeydown=event=>{
  if(!busy && event.key.startsWith('Arrow')){
    event.preventDefault();
    aim(shot.x+(event.key==='ArrowRight'?4:event.key==='ArrowLeft'?-4:0),
        shot.y+(event.key==='ArrowDown'?4:event.key==='ArrowUp'?-4:0));
  }
};
el('dart').onclick=event=>{if(!busy && event.detail===0 && pointer===undefined)void draw();};
const holding = bindSticks(
  () => {
    if(busy || game!=='box' || !result.hidden) return false;
    if(!pool.length || (assignment && (!tasks.length || tasks.length-history.length>pool.length))) {
      void draw();
      return false;
    }
    return true;
  },
  () => { void draw(undefined,true); },
  () => { update(); hint(); }
);
for(const b of buttons('#wheel,#gacha,.pick-card,.balloon')) b.onclick=()=>void draw(b);
action.onclick=()=>{
  if(holding()||pointer!==undefined)return;
  if(busy){ skip=true;finishWait?.();return; }
  if(history.length && done()){ restart.click();return; }
  void draw();
};

function wait(ms:number){
  if(skip)return Promise.resolve();
  return new Promise<void>(resolve=>{
    const timer=setTimeout(finish,ms);
    function finish(){clearTimeout(timer); finishWait=undefined;resolve();}
    finishWait=finish;
  });
}
function record(item:RecordItem) {
  history.push(item);
  const li=document.createElement('li');
  const id=document.createElement('span');id.textContent=String(history.length).padStart(2,'0');li.append(id);
  if(item.job){const job=document.createElement('b');job.textContent=item.job;li.append(job);}
  li.append(document.createTextNode(item.name));
  if(item.extra)li.append(document.createTextNode(' · '+item.extra));
  el('draw-results').append(li);
}
function show(item:RecordItem){
  el('prize-label').textContent=[item.job || '第 '+history.length+' 籤',item.extra].filter(Boolean).join('　');
  el('winner').textContent=item.name;
  el('winner').classList.toggle('long',Array.from(item.name).length>8);
  result.hidden=false;
  confetti();beep(523,.17);beep(659,.18,.09);beep(784,.37,.19);
  say([item.job,item.name,item.extra].filter(Boolean).join(' · ')+(done()?'　這輪抽完了！':'　點籤收起，或繼續抽。'));
}

async function draw(picked?:HTMLButtonElement, pulled=false){
  if(busy)return;
  if(done() && history.length){restart.click();return;}
  if(!history.length && game!=='box')readInputs();
  if(!pool.length){project(false);say('先輸入名單或產生座號，才能開始抽籤。',true);names.focus();return;}
  const openTasks=tasks.length-history.length;
  if(assignment && (!tasks.length||openTasks>pool.length)){
    project(false);say(tasks.length?'任務數超過可抽人數，請調整名單或任務。':'請填寫任務或獎項。',true);jobs.focus();return;
  }
  const amount=assignment?(auto.checked?openTasks:1):count.valueAsNumber;
  if(!Number.isInteger(amount)||amount<1||amount>pool.length){
    cancelStick(); update();
    project(false);say('本次可抽 1 至 '+pool.length+' 籤。',true);count.focus();return;
  }
  busy=true;skip=false;hideResult();update();
  const rect=(game==='dart'?dartButton:theater).getBoundingClientRect();
  if(!pulled && (rect.bottom>window.innerHeight || rect.top<0)) theater.scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});
  try{
    for(let i=0;i<amount;i++){
      const lot = game==='box' && !skip ? takeStick(pool,i===0) : undefined;
      const index=lot ? lot.index : indexFor(pool.length);
      const item={name:pool[index],job:tasks[history.length]||'',extra:''};
      if(lot)item.extra=lot.label;
      if(!skip && (!reduced.matches || i===amount-1)){
        hideResult();
        say(amount>1?'正在抽第 '+(i+1)+' / '+amount+' 籤…':'好運揭曉中…');
        let target:HTMLElement=lot?.stick ?? el(game);
        if (lot) {
          lot.stick.classList.add('drawn');
          if (i===0 && pulled) lot.stick.classList.add('by-hand');
        }
        if(game==='cards'||game==='pop'){
          const choices=buttons(game==='cards'?'.pick-card':'.balloon');
          target=(i===0&&picked)||choices[indexFor(choices.length)];
          if(game==='cards')item.extra=target.dataset.symbol+'牌';
        }
        if(game==='dart'){
          if(!shot.aimed||i>0){
            const angle=Math.random()*Math.PI*2,r=Math.sqrt(Math.random())*119;
            aim(r*Math.cos(angle),r*Math.sin(angle));
          }
          item.extra=dartScore(shot.x,shot.y)+' 分';
          shot.aimed=false;
        }
        const flight=game==='dart'&&!reduced.matches?throwDart(dartScore(shot.x,shot.y),dartSound):undefined;
        const ms={box:i===0&&pulled?480:1020,wheel:2950,dart:flight?.duration??0,pop:805,gacha:1640,cards:1120}[game];
        let spin:Animation|undefined;
        if(game==='wheel'){
          paintWheel();
          const stop=-(index%60)*360/Math.min(60,pool.length);
          if(!reduced.matches)spin=canvas.animate([{transform:'rotate(0deg)'},{transform:'rotate('+(1800+stop)+'deg)'}],{duration:ms,easing:'cubic-bezier(.12,.55,.16,1)',fill:'forwards'});
          canvas.style.transform='rotate('+stop+'deg)';
        }
        target.classList.add('playing');
        effect(game,ms);
        if(!reduced.matches) await wait(ms);
        window.clearTimeout(nextTick);
        if(!reduced.matches && spin)await wait(350);
        spin?.cancel();flight?.stop();
        target.classList.remove('playing','by-hand');
      }
      pool.splice(index,1);record(item);
      if(!skip || i===amount-1)fillBox(pool,done());
      if(i===amount-1 || !skip&&!reduced.matches){
        update();show(item);
        if(i<amount-1)await wait(1050);
      }
    }
  } finally {
    busy=false;
    cancelStick();
    if(pool.length && count.valueAsNumber>pool.length)count.value=String(pool.length);
    update();
    el('draw-results').scrollTop=el('draw-results').scrollHeight;
  }
}
readInputs();
