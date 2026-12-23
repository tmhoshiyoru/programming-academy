import { dealSticks, indexFor } from '../lib/lucky-draw.mjs';

const box = document.getElementById('box')!;
const theater = box.closest<HTMLElement>('.theater')!;
const art = box.querySelector<HTMLElement>('.box-art')!;
const sticks = [...box.querySelectorAll<HTMLButtonElement>('.lot')];
const status = document.getElementById('draw-status')!;
const action = document.getElementById('action-label')!;

type Hold = { pointer: number; start: number; stick: HTMLButtonElement; distance: number; maximum: number };
let hold: Hold | undefined;
let dealt: string[] = [];
let chosen: HTMLButtonElement | undefined;

function select(stick?: HTMLButtonElement) {
  chosen = stick;
  for (const item of sticks) item.setAttribute('aria-pressed', String(item === stick));
}

function release() {
  if (!hold) return;
  const { stick, pointer } = hold;
  hold = undefined;
  if (stick.hasPointerCapture(pointer)) stick.releasePointerCapture(pointer);
  stick.classList.remove('held','ready');
  stick.style.removeProperty('--lift');
  box.classList.remove('grabbing');
  theater.style.removeProperty('--progress');
}

export function cancelStick() {
  release();
  select();
  for (const stick of sticks) stick.classList.remove('drawn');
}

export function fillBox(pool: string[], exhausted = false) {
  cancelStick();
  dealt = dealSticks(pool);
  // Show a full illustration on first visit, but no sticks in an exhausted box.
  const visible = exhausted ? 0 : dealt.length || sticks.length;
  sticks.forEach((stick,i) => {
    stick.hidden = i >= visible;
    const offset = i - (visible - 1) / 2;
    stick.style.setProperty('--slot',String(offset));
    stick.style.setProperty('--arch',String(Math.abs(offset)));
  });
}

export function takeStick(pool: string[], manual: boolean) {
  const slot = manual && chosen ? sticks.indexOf(chosen) : indexFor(dealt.length);
  const stick = sticks[slot];
  const index = pool.indexOf(dealt[slot]);
  if (index === -1) throw new Error('Missing ticket');
  return { stick, index, label: stick.dataset.charm! };
}

export function bindSticks(canPull: () => boolean, draw: () => void, restore: () => void) {
  function describe() {
    if (chosen) {
      status.textContent = '選了「' + chosen.dataset.charm + '」。往上拉出，或按下方按鈕。';
      action.textContent = '抽出這支籤';
    } else restore();
  }
  function abort() {
    if (hold || chosen) {
      cancelStick();
      restore();
    }
  }
  function slide(event: PointerEvent) {
    if (!hold || hold.pointer !== event.pointerId) return;
    const distance = Math.max(0, hold.start-event.clientY);
    hold.maximum = Math.max(hold.maximum,Math.abs(hold.start-event.clientY));
    const progress = Math.min(1,distance/hold.distance);
    hold.stick.style.setProperty('--lift',-Math.min(distance, hold.distance*1.08)+'px');
    theater.style.setProperty('--progress',String(progress));
    hold.stick.classList.toggle('ready',progress===1);
    const instruction = progress===1 ? '鬆手抽出這支籤' : '↑　按住往上拉';
    if (action.textContent!==instruction) action.textContent=instruction;
    const text = progress===1 ? '鬆手揭曉！' : '慢慢往上拉，放回箱裡就能換一支。';
    if (status.textContent!==text) status.textContent=text;
  }
  for (const stick of sticks) {
    stick.onpointerdown = event => {
      if (hold || !event.isPrimary || event.button!==0 || !canPull()) return;
      event.preventDefault();
      stick.setPointerCapture(event.pointerId);
      select(stick);
      const distance = art.getBoundingClientRect().height*.215;
      hold={pointer:event.pointerId, start:event.clientY, maximum:0, stick, distance};
      stick.classList.add('held');
      box.classList.add('grabbing');
      slide(event);
    };
    stick.onpointermove=slide;
    stick.onpointerup=event=>{
      if (!hold || hold.pointer!==event.pointerId) return;
      slide(event);
      const full=stick.classList.contains('ready');
      const tapped=hold.maximum<5;
      release();
      if (full) draw();
      else {
        if (!tapped) select();
        describe();
      }
    };
    stick.onlostpointercapture=stick.onpointercancel=event=>{
      if (event.pointerId===hold?.pointer) abort();
    };
    // Pointer activations finish on release. Native keyboard and assistive clicks have detail 0.
    stick.onclick=event=>{
      if(event.detail===0 && !hold && canPull()){
        select(stick);
        draw();
      }
    };
    stick.oncontextmenu=e=>e.preventDefault();
    stick.ondragstart=()=>false;
  }
  window.addEventListener('blur',()=>{if(hold)abort();});
  window.addEventListener('resize',()=>{if(hold)abort();});
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape' && (hold || chosen)){
      e.stopImmediatePropagation();
      abort();
    }
  },true);
  document.querySelectorAll('.switcher,[data-game]').forEach(b=>b.addEventListener('click',abort));
  return () => !!hold;
}
