---
title: STL 貨物站：stack 與 queue
type: game
supplementary: false
order: 1
hidden: false
draft: false
---

## 操作貨物站

先建立容器，再輸入整數並試試各種操作。stack 從頂端放入和取走貨物，queue 從隊尾加入、從隊首取走貨物。每次操作都會顯示對應的 C++ 程式碼與結果。

「載入 3、5、8」會建立新的空容器，再依序加入三件貨物。試著預測兩個容器各取走兩件後，下一件貨物是什麼。

```game-html
<main>
  <h2>STL 貨物站</h2>
  <pre><code>#include &lt;stack&gt; // stack 使用的標頭檔
#include &lt;queue&gt; // queue 使用的標頭檔
using namespace std;</code></pre>
  <p>相同的貨物，不同的出貨順序。先建立容器，再動手操作！</p>
  <div id="stations"></div>
  <details>
    <summary>查看 C++ 宣告與初始化</summary>
    <pre><code>#include &lt;stack&gt;
#include &lt;queue&gt;
using namespace std;

int main() {
    stack&lt;int&gt; s; // 預設初始化為空堆疊
    queue&lt;int&gt; q; // 預設初始化為空佇列

    s.push(3);
    s.push(5);
    s.push(8);

    q.push(3);
    q.push(5);
    q.push(8);

    if (!s.empty()) {
        int value = s.top();
        s.pop();
    }
    if (!q.empty()) {
        int value = q.front();
        q.pop();
    }
}</code></pre>
  </details>
</main>
```

```game-css
* { box-sizing: border-box; }
body { margin: 0; color: #19382f; background: #f4f9f6; font: 16px/1.5 system-ui, sans-serif; }
main { padding: 1rem; }
h2, h3 { margin: 0 0 .4rem; }
#stations { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; }
.station { padding: 1rem; border: 1px solid #a9c3b5; border-radius: .8rem; background: white; min-width: 0; }
button, input { padding: .4rem .55rem; border: 1px solid #698d7c; border-radius: .4rem; font: inherit; }
button { color: #18533c; background: #edf6f0; cursor: pointer; }
button:disabled { opacity: .45; cursor: default; }
.controls { display: flex; flex-wrap: wrap; gap: .4rem; margin: .6rem 0; }
input { width: 6rem; }
.arena { height: 16rem; padding: .6rem; border-radius: .6rem; background: #f0f4f6; }
.lane { display: flex; gap: 2px; overflow: auto; }
.stack .lane { height: 12rem; width: 7rem; margin: auto; padding: .5rem; flex-direction: column-reverse; border: solid #577e6b; border-width: 0 3px 3px; }
.queue .lane { margin-top: 3.5rem; padding: .7rem .2rem; min-height: 4rem; }
.direction { font-size: .85rem; text-align: center; margin: 0 0 .4rem; }
.crate { flex-shrink: 0; padding: .35rem .6rem; min-width: 3rem; text-align: center; border-radius: .35rem; background: #d3ecd9; color: #194d30; font: 700 1.2rem ui-monospace, monospace; }
.crate.marked { background: #6a4693; color: white; }
.crate { box-sizing: border-box; overflow: hidden; }
.stack .crate { height: 40px; min-height: 40px; }
.queue .crate { width: 64px; min-width: 64px; }
.crate.compact { padding: 0; color: transparent; border: 1px solid #71967d; border-radius: 2px; }
.stack .crate.compact { height: var(--thin); min-height: var(--thin); }
.queue .crate.compact { width: var(--thin); min-width: var(--thin); }
.readout { display: block; min-height: 4.2em; margin: .65rem 0; }
pre { white-space: pre-wrap; overflow-wrap: anywhere; background: #172f28; color: #e2f5e9; padding: .65rem; border-radius: .4rem; }
.command { min-height: 4.5em; }
.challenge { margin-top: .8rem; border-top: 1px solid #ccdcd2; padding-top: .7rem; }
.feedback { min-height: 3em; }
details { margin-top: 1rem; }
@media (max-width: 700px) { #stations { grid-template-columns: 1fr; } }
```

```game-js
const root = document.querySelector('#stations');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function createStation(kind) {
  const isStack = kind === 'stack';
  const name = isStack ? 's' : 'q';
  const panel = document.createElement('section');
  panel.className = 'station ' + kind;
  panel.innerHTML = '<h3>' + kind + (isStack ? ' 疊貨區' : ' 排隊區') + '</h3>'
    + '<p>' + (isStack ? '後進先出 · 頂端進，頂端出' : '先進先出 · 隊尾進，隊首出') + '</p>'
    + '<div class="controls"><button data-op="create">建立容器</button><button data-op="sample">載入 3、5、8</button></div>'
    + '<div class="arena"><p class="direction">' + (isStack ? '↓ push　↑ pop　頂端 top' : '← pop　隊首 front ｜ 隊尾 back　← push')
    + '</p><div class="lane" aria-label="' + kind + ' 貨物"></div></div>'
    + '<div class="controls"><label>整數 <input type="text" inputmode="numeric" value="6" aria-label="' + kind + ' 加入的整數"></label><button data-op="push">push(x)</button><button data-op="pop">pop()</button></div>'
    + '<div class="controls">' + (isStack ? '<button data-op="top">top()</button>' : '<button data-op="front">front()</button><button data-op="back">back()</button>')
    + '<button data-op="size">size()</button><button data-op="empty">empty()</button></div>'
    + '<pre class="command" aria-label="C++ 操作"></pre><output class="readout" aria-live="polite">請先建立容器。</output>'
    + '<div class="challenge"><button data-op="challenge">挑戰：取走兩件後剩誰？</button>'
    + '<p>會重新加入 3、5、8，再取走兩件。下一個取出的值是？</p>'
    + '<div class="controls"><button data-guess="3">3</button><button data-guess="5">5</button><button data-guess="8">8</button></div>'
    + '<p class="feedback" role="status"></p></div>';
  root.append(panel);
  const lane = panel.querySelector('.lane');
  const input = panel.querySelector('input');
  const command = panel.querySelector('.command');
  const readout = panel.querySelector('.readout');
  const feedback = panel.querySelector('.feedback');
  let values = [];
  let created = false;
  let busy = false;
  let guessing = false;
  let highlighted = -1;

  function fitCargo() {
    const crates = Array.from(lane.children);
    if (!crates.length) return;
    const style = getComputedStyle(lane);
    const available = isStack
      ? lane.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom)
      : lane.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const full = isStack ? 40 : 64;
    const thin = 6;
    const gap = 2;
    let expanded = crates.length;
    while (expanded > 1 && expanded * full + (crates.length - expanded) * thin + (crates.length - 1) * gap > available) expanded -= 1;
    const visible = new Set();
    for (let i = 0; i < expanded; i += 1) visible.add(isStack ? crates.length - 1 - i : i);
    // 查詢被壓縮的 back() 時，展開該格以顯示讀取的值。
    if (highlighted >= 0 && !visible.has(highlighted)) {
      visible.delete(isStack ? crates.length - expanded : expanded - 1);
      visible.add(highlighted);
    }
    crates.forEach((crate, index) => {
      crate.classList.toggle('compact', !visible.has(index));
      crate.style.setProperty('--thin', thin + 'px');
    });
  }

  new ResizeObserver(fitCargo).observe(lane);

  function sync() {
    for (const button of panel.querySelectorAll('button')) {
      const op = button.dataset.op;
      const needsValue = ['pop', 'top', 'front', 'back'].includes(op);
      button.disabled = busy || (button.dataset.guess ? !guessing : !['create', 'sample', 'challenge'].includes(op) && (!created || (needsValue && values.length === 0)));
    }
    input.disabled = busy;
  }

  function draw(mark = -1) {
    highlighted = mark;
    lane.replaceChildren(...values.map((value, index) => {
      const crate = document.createElement('span');
      crate.className = 'crate' + (mark === index ? ' marked' : '');
      crate.textContent = value;
      crate.setAttribute('aria-label', '貨物 ' + value);
      crate.title = String(value);
      return crate;
    }));
    fitCargo();
  }

  function report(code, message) {
    command.textContent = code;
    readout.textContent = message;
  }

  async function animate(crate, entering) {
    if (!crate) return;
    const distance = isStack ? 'translateY(-35px)' : 'translateX(35px)';
    const frames = entering
      ? [{ opacity: 0, transform: distance }, { opacity: 1, transform: 'none' }]
      : [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: isStack ? distance : 'translateX(-35px)' }];
    await crate.animate(frames, { duration: reducedMotion.matches ? 1 : 480, fill: 'forwards', easing: 'ease-in-out' }).finished;
  }

  function create() {
    values = [];
    created = true;
    draw();
    report(kind + '<int> ' + name + ';', '宣告並預設初始化完成，目前是空容器。empty() 為 true，size() 為 0。');
  }

  async function push(value) {
    values.push(value);
    draw(values.length - 1);
    const crate = lane.lastElementChild;
    crate.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    report(name + '.push(' + value + ');', '加入 ' + value + (isStack ? ' 到堆疊頂端。' : ' 到隊尾。'));
    await animate(crate, true);
  }

  async function pop() {
    const index = isStack ? values.length - 1 : 0;
    const value = values[index];
    draw(index);
    report(name + '.pop();', '移除 ' + value + '。pop() 沒有回傳值，取值要先用 ' + (isStack ? 'top()。' : 'front()。'));
    await animate(lane.children[index], false);
    values.splice(index, 1);
    draw();
  }

  for (const button of panel.querySelectorAll('[data-op]')) {
    button.addEventListener('click', async () => {
      if (busy) return;
      busy = true;
      guessing = false;
      feedback.textContent = '';
      sync();
      try {
        switch (button.dataset.op) {
          case 'create': create(); break;
          case 'sample':
          case 'challenge':
            create();
            for (const value of [3, 5, 8]) await push(value);
            if (button.dataset.op === 'challenge') {
              guessing = true;
              feedback.textContent = '先選答案，再看兩次 pop() 的動畫。';
            }
            break;
          case 'push': {
            if (!/^-?\d+$/.test(input.value) || !Number.isInteger(Number(input.value)) || Number(input.value) < -2147483648 || Number(input.value) > 2147483647) {
              readout.textContent = '請輸入 -2147483648 到 2147483647 之間的整數。';
              break;
            }
            await push(Number(input.value));
            break;
          }
          case 'pop': await pop(); break;
          case 'size': report(name + '.size();', '回傳 ' + values.length + '，容器裡有 ' + values.length + ' 個元素。'); break;
          case 'empty': report(name + '.empty();', '回傳 ' + (values.length === 0 ? 'true，容器是空的。' : 'false，容器還有元素。')); break;
          default: {
            const op = button.dataset.op;
            const index = op === 'front' ? 0 : values.length - 1;
            draw(index);
            report(name + '.' + op + '();', '讀取 ' + values[index] + '，元素仍留在容器中。');
          }
        }
      } finally {
        busy = false;
        sync();
      }
    });
  }

  for (const button of panel.querySelectorAll('[data-guess]')) {
    button.addEventListener('click', async () => {
      if (!guessing || busy) return;
      guessing = false;
      busy = true;
      sync();
      const correct = isStack ? 3 : 8;
      const guess = Number(button.dataset.guess);
      await pop();
      await pop();
      draw(0);
      report(name + (isStack ? '.top();' : '.front();'), '下一個可取出的值是 ' + values[0] + '。');
      feedback.textContent = (guess === correct ? '答對了！' : '你選了 ' + guess + '，答案是 ' + correct + '。')
        + (isStack ? 'stack 先取走 8、5，留下 3。' : 'queue 先取走 3、5，留下 8。');
      busy = false;
      sync();
    });
  }
  sync();
}

createStation('stack');
createStation('queue');
```
