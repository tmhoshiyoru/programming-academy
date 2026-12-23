import { dartLanding, readFlick } from '../lib/lucky-draw.mjs';
import { cock, sight } from './lucky-dart';

type Shot=ReturnType<typeof dartLanding>;
type Sample={x:number; y:number; t:number};
const button=document.getElementById('dart')!;
const board=button.querySelector<HTMLElement>('.target')!;
const gauge=button.querySelector<HTMLElement>('.speed-gauge')!;
const caption=gauge.querySelector('span')!;
const guide=button.querySelector<HTMLElement>('.flick-guide')!;
const tip='從下往上甩，移動中放手。越快飛得越高！';

export function displayPower(power:number,angle:number){
  gauge.style.setProperty('--power',String(Math.min(1,power/2)));
  caption.textContent=(angle<-.04?'↖':angle>.04?'↗':'↑')+'　'+Math.round(power*100)+'%';
}

export function bindFlick(fire:(shot:Shot)=>void, say:(message:string)=>void, hint:()=>void){
  let pointer:number|undefined, key='', frame=0, bearing=0, started=0;
  let samples:Sample[]=[], diameter=0;
  function holding(){ return pointer!==undefined || !!key; }
  function cancel(){
    if(!holding())return;
    const id=pointer;pointer=undefined;key='';
    cancelAnimationFrame(frame);
    if(id!==undefined && button.hasPointerCapture(id))button.releasePointerCapture(id);
    guide.hidden=true;
    cock(false);hint();
  }
  function sample(e:PointerEvent){
    const end=samples.at(-1);
    if(end && (end.x===e.clientX && end.y===e.clientY || e.timeStamp<end.t))return;
    samples.push({x:e.clientX,y:e.clientY,t:e.timeStamp});
    if(samples.length>256)samples.shift();
  }
  button.onpointerdown=e=>{
    if(holding()||!e.isPrimary||e.button!==0||button.inert)return;
    e.preventDefault();
    button.focus({preventScroll:true});
    pointer=e.pointerId;button.setPointerCapture(pointer);
    diameter=board.getBoundingClientRect().width;
    samples=[];sample(e);
    const rect=button.getBoundingClientRect();
    guide.style.left=e.clientX-rect.left+'px';
    guide.style.top=e.clientY-rect.top+'px';
    guide.hidden=true;
    sight({x:0,y:0});cock(true);displayPower(0,0);say(tip);
  };
  button.onpointermove=e=>{
    if(e.pointerId!==pointer)return;
    for(const part of e.getCoalescedEvents?.()??[])sample(part);
    sample(e);
    const end=samples.at(-1)!,dx=end.x-samples[0].x,dy=end.y-samples[0].y;
    guide.hidden=Math.hypot(dx,dy)<10;
    guide.style.width=Math.hypot(dx,dy)+'px';
    guide.style.transform='rotate('+Math.atan2(dy,dx)+'rad)';
    const v=readFlick(samples,e.timeStamp,diameter);
    displayPower(v?.power??0,v?.bearing??0);
  };
  button.onpointerup=e=>{
    if(e.pointerId!==pointer)return;
    sample(e);
    const shot=readFlick(samples,e.timeStamp,diameter);
    cancel();
    if(!shot){say('再試一次，按住往上甩，還在動的時候就放手。');return;}
    fire(shot);
  };
  button.onlostpointercapture=button.onpointercancel=e=>{if(e.pointerId===pointer)cancel();};
  button.ondragstart=e=>e.preventDefault();
  button.oncontextmenu=e=>e.preventDefault();

  // A timed release gives keyboard users the same speed and direction controls.
  function charge(now:number){return .35+1.55*(1-Math.abs(1-((now-started)/1150)%2));}
  button.onkeydown=e=>{
    if(pointer!==undefined || button.inert)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();
      bearing=Math.max(-.55,Math.min(.55,bearing+(e.key==='ArrowLeft'?-.05:.05)));
      say((Math.abs(bearing)<.001?'向前':(bearing<0?'向左 ':'向右 ')+Math.round(Math.abs(Math.atan(bearing))*180/Math.PI)+'°')+'，按住空白鍵蓄力後放開。');
    }
    if(e.key!==' ' && e.key!=='Enter')return;
    e.preventDefault();
    if(e.repeat||key)return;
    key=e.key;started=performance.now();cock(true);
    function animate(now:number){displayPower(charge(now),bearing);frame=requestAnimationFrame(animate);}
    frame=requestAnimationFrame(animate);
  };
  button.onkeyup=e=>{
    if(key!==e.key)return;
    e.preventDefault();
    const shot=dartLanding(bearing,charge(performance.now()));
    cancel();fire(shot);
  };
  button.onblur=()=>{if(key)cancel();};
  window.addEventListener('blur',cancel);
  window.addEventListener('resize',cancel);
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&holding()){ e.stopImmediatePropagation();cancel(); }
  },true);
  document.querySelectorAll('.switcher,#project,[data-game]').forEach(b=>b.addEventListener('click',cancel,true));
  return holding;
}
