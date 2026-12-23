// Every distinct name is one ticket. Use the same draw for every animation.
export function parseList(value, spaces) {
  const parts = value.split(spaces ? /[\s,，、;；]+/u : /[\r\n\t,，、;；]+/u)
    .map(item => item.trim()).filter(Boolean);
  const entries = [...new Set(parts)];
  return { entries, duplicates: parts.length - entries.length };
}
export function parseTasks(value) {
  return value.split(/[\n\r,，、;；]+/u).map(s => s.trim()).filter(Boolean);
}
export function indexFor(size) {
  if (!Number.isSafeInteger(size) || size < 1 || size > 2 ** 32) throw new RangeError('Invalid pool size');
  const limit = Math.floor(2 ** 32 / size) * size;
  const data = new Uint32Array(1);
  do { crypto.getRandomValues(data); } while (data[0] >= limit);
  return data[0] % size;
}

export const dartNumbers = [20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
export function dartScore(x,y) {
  const radius = Math.hypot(x,y);
  if (radius <= 8) return 50;
  if (radius <= 17) return 25;
  if (radius > 120) return 0;
  const ring = Math.round(Math.atan2(x,-y)*10/Math.PI);
  return dartNumbers[(ring+20)%20] * (radius>=111 ? 2 : radius>=67 && radius<=76 ? 3 : 1);
}

// Deal before anyone touches a stick. Returning a stick leaves the deal intact.
export function dealSticks(pool, slots = 7) {
  const deck = pool.slice();
  const count = Math.min(slots, deck.length);
  for (let i = 0; i < count; i++) {
    const j = i + indexFor(deck.length - i);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck.slice(0, count);
}

// Bearing is lateral travel per unit of forward travel. A faster release
// reduces time of flight, so the gravitational drop scales with time².
export function dartLanding(bearing, power) {
  const flight = 1 / Math.sqrt(Math.max(.25, power));
  const x = bearing*260;
  const y = 170*(flight*flight-1);
  // Stop misses on the surround for visibility. The scoring radius ends at 120.
  const scale = Math.min(1, 142/(Math.hypot(x,y)||1));
  return { x:x*scale, y:y*scale, power, bearing };
}

// Only the release stroke matters. Ignore time spent waiting before moving.
// Use event timestamps and fractions of the rendered dartboard, not frame count.
export function readFlick(samples, releasedAt, diameter) {
  const last = samples.at(-1);
  if (!last || samples.length<2 || releasedAt-last.t>140 || diameter<=0) return null;
  let first = last;
  const cutoff = last.t-125;
  for(let i=samples.length-2;i>=0;i--){
    const prev=samples[i];
    const dt=first.t-prev.t;
    if(dt>140 && i>0) break;
    if(prev.t<cutoff || (i===0 && dt>55)){
      // The first gap can include a held button. Estimate its moving part.
      const next=samples[i+2];
      const delta=next ? Math.max(8,Math.min(40,next.t-first.t)) : Math.min(dt,125);
      const start=i===0 && dt>55 ? first.t-delta : prev.t;
      const t=Math.max(cutoff,start);
      const part=(first.t-t)/Math.max(1,first.t-start);
      first={x:first.x+(prev.x-first.x)*part,y:first.y+(prev.y-first.y)*part,t};
      break;
    }
    first=prev;
  }
  const dx=last.x-first.x, up=first.y-last.y;
  if(up<Math.max(12,diameter*.055))return null;
  const ms=Math.max(20,last.t-first.t)+Math.max(0,releasedAt-last.t-34);
  const power=up*1000/(ms*diameter*2.4);
  return dartLanding(dx/up,power);
}
