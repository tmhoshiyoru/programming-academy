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
