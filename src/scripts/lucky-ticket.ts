// Measure the browser's actual glyphs, including mixed Chinese, Latin and emoji.
// Prefer a single line. Use the available rows before shrinking below reading size.
const ticket=document.querySelector<HTMLElement>('#reveal .prize')!;
const name=document.getElementById('winner')!;
const label=document.getElementById('prize-label')!;

function fit(node:HTMLElement, floor:number){
  const height=node.clientHeight;
  const width=node.clientWidth;
  if(!width || !height)return;
  const limit=Math.floor(height/1.18);
  function search(low:number,high:number){
    let best=0;
    while(low<=high){
      const mid=Math.floor((low+high)/2);
      node.style.fontSize=mid+'px';
      if(node.scrollWidth<=width && node.scrollHeight<=height){
        best=mid;low=mid+1;
      }else high=mid-1;
    }
    return best;
  }
  node.style.whiteSpace='pre';
  let px=search(floor,limit);
  if(!px){
    node.style.whiteSpace='pre-wrap';
    px=search(Math.min(floor,14),limit)||Math.min(floor,14);
  }
  node.style.fontSize=px+'px';
  node.scrollTop=0;
}

export function sizeTicket(){
  if(!ticket.offsetWidth)return;
  name.classList.remove('multiline');
  const floor=Math.max(17,Math.round(ticket.clientHeight*.12));
  fit(name,floor);
  if(name.style.whiteSpace==='pre-wrap'){
    name.classList.add('multiline');
    fit(name,floor);
  }
  fit(label,11);
}
new ResizeObserver(sizeTicket).observe(ticket);
document.fonts.ready.then(sizeTicket);
document.fonts.addEventListener('loadingdone',sizeTicket);
