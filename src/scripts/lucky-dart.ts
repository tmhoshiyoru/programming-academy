// Coordinates are in board units. The lens is at z = 0 and the board is at z = 1.
type Aim = {x:number; y:number};
const clamp = (v:number)=>Math.max(0,Math.min(1,v));
const ease = (v:number)=>v*v*(3-2*v);
const tau = 2*Math.PI;
const dart = document.getElementById('dart')!;
const board = dart.querySelector<HTMLElement>('.target')!;
const camera = dart.querySelector<HTMLElement>('.range-view')!;
const layer = dart.querySelector<HTMLCanvasElement>('canvas')!;
const badge = dart.querySelector<HTMLElement>('.hit-label')!;
const ctx=layer.getContext('2d')!;
let span=300, scale=1, raf=0, aim={x:0,y:0}, active=false;
let hand=0, grasp=false, gravity=79;
const reduce=matchMedia('(prefers-reduced-motion:reduce)');

function path(d:string, fill:string|CanvasGradient, stroke?:string, width=1) {
  const p=new Path2D(d);
  ctx.fillStyle=fill;ctx.fill(p);
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke(p);}
}
function shading(y:number,...colors:string[]){
  const grad=ctx.createLinearGradient(0,-y,0,y);
  colors.forEach((color,i)=>grad.addColorStop(i/(colors.length-1),color));
  return grad;
}

// A hinged index finger and thumb straddle the barrel. The cuff follows the wrist.
function glove(open:number,front:boolean){
  const edge='#12142d',cloth=shading(26,'#9188bd','#514977','#262446','#17182c');
  ctx.save();
  if(front){
    ctx.translate(9,8);ctx.rotate(-open*.83);
    path('M23 23Q16 14 2 11C-12 8 -14 -3 -6 -9Q1 -15 12 -10L32 2Q46 5 50 20L51 38Q32 44 23 23',cloth,edge,1.6);
    path('M-6 -7Q1 -12 9 -8L20 -1Q11 -4 -1 -4Z','#cec5f388');
    path('M8 -9Q3 -5 4 2L6 3Q6 -4 11 -8Z','#f7c975');
  }else{
    path('M2 -4C21 -30 35 -12 49 -1L104 24L92 72L43 52Q15 58 -1 35Q-18 16 2 -4',cloth,edge,2);
    for(let j=0;j<3;j++){
      ctx.save();ctx.translate(20-j*4,19+j*9);ctx.rotate(-.15+j*.14+open*.75);
      path('M12 0L-15 -4Q-28 -7 -32 -17Q-35 -27 -27 -28Q-21 -30 -17 -21L-13 -17L10 -13',cloth,edge,1.4);
      ctx.restore();
    }
    ctx.save();ctx.translate(22,-8);ctx.rotate(open*.87);
    path('M16 8Q4 -10 -21 -13C-32 -15 -42 -6 -40 2Q-39 10 -31 7L-24 1L4 12',cloth,edge,1.5);
    path('M-38 -2Q-31 -15 -12 -9Q-26 -9 -38 -2','#dddaf8ab');ctx.restore();
    path('M53 -2Q71 22 38 57L374 246L455 158Z',shading(64,'#d9533b','#92273a','#3c1530'),edge,2);
    path('M51 -3Q66 24 35 54L46 61Q77 27 62 0Z',shading(65,'#b05714','#ffeda1','#b05019'),edge);
    path('M94 14L340 110L223 90Q134 43 94 14Z','#ff99723d');
    path('M102 44L108 60L125 66L107 68L98 81L95 65L82 58L97 58Z','#ffda72');
    path('M128 69L151 76L170 66L187 90L220 94','transparent','#ffd07b',1.3);
    for(const [x,y] of [[151,76],[170,66],[187,90]]) {
      ctx.fillStyle='#ffe298';ctx.beginPath();ctx.arc(x,y,3,0,tau);ctx.fill();
    }
    path('M68 3Q85 24 52 64L56 66Q88 26 71 5Z','#ffd981');
  }
  ctx.restore();
}

// Separate faces and ridges keep the point, barrel and four vanes legible in flight.
function projectile(length:number, radius:number, roll:number){
  ctx.save();ctx.scale(length/110,radius);
  const gold=shading(5,'#723310','#fff8ac','#ec9a30','#783817','#fdce69');
  const steel=shading(2,'#232340','#fff','#91b4d2','#19203a');
  path('M0 0L20 -1.7H87V1.7H20Z',steel,'#171624',.6);
  path('M16 0L23 -4.2L46 -5L58 -2V2L46 5L23 4.2Z',gold,'#532123',.8);
  for(let i=0;i<9;i++){
    ctx.fillStyle=i%3?'#642c1bbb':'#261a29';
    ctx.fillRect(25+i*2.55,-4.2,1.4,8.4);
  }
  path('M54 -2.6L83 -2V2L54 2.6Z',shading(3,'#ffba9b','#dd2439','#48182c'));
  ctx.fillStyle=gold;for(const x of [54,58,74,77])ctx.fillRect(x,-2.8,1.5,5.6);
  const fins=Array.from({length:4},(_,i)=>roll+i*Math.PI/2).sort((a,b)=>Math.cos(a)-Math.cos(b));
  for(const a of fins){
    const sy=Math.sin(a);
    if(Math.abs(sy)<.05) continue;
    ctx.save();ctx.scale(1,sy);ctx.transform(1,0,.32*Math.cos(a),1,0,0);
    path('M71 0L87 13Q90 15 93 15L110 14L103 0Z',shading(15,'#470e26','#d62442','#ff5d4e'),'#ffe09a',.85);
    path('M81 1L92 12L95 12L86 1ZM98 5L100 8L104 9L100 10L98 13L97 10L93 9L97 8Z','#ffdf82');
    ctx.restore();
  }
  ctx.restore();
}
function fit(){
  if(!board.offsetWidth)return;
  const density=Math.min(2,devicePixelRatio);
  layer.width=Math.round(layer.clientWidth*density);
  layer.height=Math.round(layer.clientHeight*density);
  scale=board.offsetWidth*density/300;
  span=layer.width/scale;
}
function render(t=-1,hit=-1,wind=hand){
  const room=clamp((span-300)/340);
  const x0=31+82*room+aim.x*.13+wind*23;
  const y0=59+aim.y*.1+wind*23+30*clamp((aim.x-40)/50)*clamp(aim.y/46);
  const release=t>=0;
  const u=release?t:0;
  const arc=gravity;
  function position(f:number){
    const depth=.29+.71*f;
    return {x:((1-f)*x0*.29+aim.x*f)/depth,
      y:((1-f)*y0*.29+aim.y*f-arc*f*(1-f))/depth,depth};
  }
  const pt=position(u);
  const follow=clamp(u*4);
  const angle=.31+.14*wind;
  const flex=hit<0?0:Math.sin(hit*.058)*.21*Math.exp(-hit/108);
  const pitch=angle-(aim.y<-65?-.2:.61)*u+.22*Math.sin(u*Math.PI)+flex;
  const size=.29/pt.depth;
  const x=release?pt.x:x0, y=release?pt.y:y0;
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,layer.width,layer.height);
  ctx.setTransform(scale,0,0,scale,layer.width/2,layer.height/2);
  if(release && hit<0){
    ctx.lineCap='round';
    for(let i=0;i<12;i++){
      const a=position(Math.max(0,u-i*.011)),b=position(Math.max(0,u-(i+1)*.011));
      ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);
      ctx.strokeStyle='rgba(255,225,132,'+(.76-i*.06)+')';ctx.lineWidth=(12-i)*.38;ctx.stroke();
    }
  }
  if(hit>=0){
    ctx.save();ctx.translate(x,y);ctx.rotate(pitch+.22);ctx.fillStyle='#0f092d88';
    ctx.beginPath();ctx.ellipse(26,2,27,3,0,0,tau);ctx.fill();ctx.restore();
    if(hit<405){
      const q=hit/405;
      ctx.save();ctx.translate(x,y);ctx.globalAlpha=1-q;
      ctx.lineWidth=2.5-2*q;ctx.strokeStyle='#fff8ae';ctx.beginPath();ctx.arc(0,0,6+34*Math.sqrt(q),0,tau);ctx.stroke();
      for(let i=0;i<15;i++){
        ctx.rotate(tau/15);ctx.fillStyle=i%2?'#ffb730':'#fffad9';
        ctx.fillRect(4+(20+i%5*9)*Math.sqrt(q),0,8*(1-q),1.8);
      }ctx.restore();
    }
  }
  function drawHand(front:boolean){
    if(follow>=1)return;
    ctx.save();ctx.translate(x0+44-23*follow,y0+44*Math.sin(angle)+5+165*follow*follow);
    ctx.rotate(angle-.26+follow*.54);ctx.scale(1.05,1.05);glove(follow,front);ctx.restore();
  }
  drawHand(false);
  ctx.save();ctx.translate(x,y);ctx.rotate(pitch);
  ctx.shadowColor='#0e062355';ctx.shadowBlur=1;ctx.shadowOffsetY=1;
  projectile(148*size*(1+.55*u),1.45*size+.23,.55+u*3.1);
  ctx.restore();drawHand(true);
}

export function sight(point:Aim){
  aim={...point};
  if(!active)render();
}
export function cock(on:boolean){
  if(active||grasp===on)return;
  grasp=on;
  dart.classList.toggle('poised',on);
  cancelAnimationFrame(raf);
  const from=hand,start=performance.now();
  function prepare(now:number){
    const p=reduce.matches?1:clamp((now-start)/200);
    hand=from+((on?1:0)-from)*ease(p);
    render();
    if(p<1)raf=requestAnimationFrame(prepare);
  }
  raf=requestAnimationFrame(prepare);
}

export function throwDart(points:number, cue:(hit:boolean)=>void,power:number,manual:boolean){
  active=true;grasp=false;dart.classList.remove('poised');
  cancelAnimationFrame(raf);
  const from=hand,windup=manual?Math.round(105*(1-hand)):320;
  const travel=Math.max(260,Math.min(690,450/Math.sqrt(power)));
  gravity=79*(travel/450)**2;
  const release=windup+110,impact=release+travel;
  const start=performance.now();
  let fired=false,landed=false;
  camera.style.transformOrigin='calc(50% + '+aim.x/300*board.offsetWidth+'px) calc(50% + '+aim.y/300*board.offsetHeight+'px)';
  badge.textContent=(points===50?'正中紅心！ ':points===25?'外紅心！ ':points===0?'脫靶！ ':'')+points+' 分';
  badge.style.left=aim.x>0?'23%':'77%';
  badge.style.top=aim.y<-65?'71%':'25%';
  function animate(now:number){
    const ms=Math.max(0,now-start);
    if(ms<windup) render(-1,-1,from+(1-from)*ease(ms/windup));
    else if(ms<release)render(-1,-1,1-2*((ms-windup)/110)**2);
    else {
      if(!fired){cue(false);fired=true;}
      const hit=ms-impact;
      if(hit>=0&&!landed){landed=true;cue(true);dart.classList.add('landed');}
      const push=ease(clamp((ms-release)/(travel+125)));
      const zoom=1+.24*push;
      const panX=-aim.x*push*board.offsetWidth/1250;
      const panY=-aim.y*push*board.offsetHeight/1250;
      const recoil=hit<0?0:Math.sin(hit/13)*3*Math.exp(-hit/70);
      camera.style.transform='translate('+panX+'px,'+(panY+recoil)+'px) scale('+zoom+')';
      render(clamp((ms-release)/travel),hit,-1);
    }
    if(ms<impact+615)raf=requestAnimationFrame(animate);
  }
  raf=requestAnimationFrame(animate);
  return {duration:impact+705,stop(){
    cancelAnimationFrame(raf);active=false;hand=0;camera.style.transform='';
    dart.classList.remove('landed');render();
  }};
}
new ResizeObserver(()=>{fit();if(!active)render();}).observe(layer);
