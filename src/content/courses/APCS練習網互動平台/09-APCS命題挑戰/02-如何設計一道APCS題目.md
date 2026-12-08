---
title: 如何設計一道程式設計題目
type: interactive
order: 2
---

跟著同一個問題走完五步。每到一步，試著用同樣的方式寫下自己小組的設計。

:::interactive 命題實驗室

```game-html
<div id="segments" aria-hidden="true"></div>
<p id="position" role="status"></p>
<section id="step" class="card" aria-labelledby="title">
  <h3 id="title"></h3>
  <p id="explain"></p>
  <h4>示範</h4>
  <p id="example"></p>
  <pre id="code" hidden></pre>
</section>
<div class="controls">
  <button type="button" id="prev">上一步</button>
  <button type="button" class="primary" id="next">下一步</button>
  <button type="button" id="reset">從頭開始</button>
</div>
```

```game-css
* { box-sizing: border-box; }
body { margin: 0; padding: clamp(.65rem, 3vw, 1.25rem); color: #20382d; background: #f1f7f3; font: 16px/1.65 system-ui, sans-serif; overflow-wrap: anywhere; }
h3, h4, p { margin: 0 0 .65rem; }
.card { padding: clamp(.65rem, 3vw, 1rem); border: 1px solid #c4d6ca; border-radius: .7rem; background: white; min-width: 0; }
.controls, .progress { display: flex; flex-wrap: wrap; align-items: end; gap: .5rem; margin: .65rem 0; }
button, input { font: inherit; padding: .4rem .7rem; border: 1px solid #729583; border-radius: .45rem; }
button { background: #e5f1e9; color: #214c38; cursor: pointer; }
button:disabled { opacity: .55; cursor: default; }
button.primary { background: #295d45; color: white; }
input { width: 7rem; max-width: 100%; }
label { display: block; }
pre { padding: .65rem; background: #f0f5f1; border-radius: .4rem; white-space: pre-wrap; overflow-wrap: anywhere; font-size: .86rem; line-height: 1.5; }
progress { width: 100%; accent-color: #397855; }
[hidden] { display: none !important; }
#segments { display: grid; grid-template-columns: repeat(5, 1fr); gap: .35rem; margin-bottom: .65rem; }
#segments span { height: .45rem; border-radius: 1rem; background: #cfddd4; }
#segments .filled { background: #397855; }
#step { animation: reveal .18s ease-out; }
@keyframes reveal { from { opacity: .55; } }
@media (prefers-reduced-motion: reduce) { #step { animation: none; } }
```

```game-js
const steps = [
  [
    "發想核心問題",
    "先說清楚程式要決定什麼。把答案寫成可以比較、驗證的結果。",
    "預估成績每讀完一個 30 分鐘時段增加 5 分，同時存 10 元。求達到 60 分所需的最少時間和存入金額。"
  ],
  [
    "定義輸入、輸出與資料限制",
    "指定資料型態、範圍、單位與輸出順序，並說明特殊情況。",
    "輸入一個 0 到 100 的整數 s。輸出兩行，先是分鐘數，再是存入元數。s ≥ 60 時兩項皆為 0。"
  ],
  [
    "設計解題方法與參考解答",
    "先手算，再把做法寫成程式。只讀完整時段，差分不能整除時要再讀一段。",
    "s = 52 時還差 8 分，要讀 2 個時段。未及格時用 (60 - s + 4) / 5 算時段數。",
    "#include <iostream>\nusing namespace std;\n\nint main() {\n    int s;\n    cin >> s;\n\n    int count = 0;\n    if (s < 60) {\n        count = (60 - s + 4) / 5;\n    }\n\n    cout << count * 30 << '\\n' << count * 10 << '\\n';\n    return 0;\n}"
  ],
  [
    "設計與驗證測資",
    "手算預期輸出，再用參考解答核對。至少考慮一般情況、邊界與特殊情況。",
    "52 分測進位，55 分測剛好整除，60 分測及格邊界，67 分測原本已及格，0 分測最低合法值。"
  ],
  [
    "加入故事情境",
    "前三項成果（核心問題、解答、測資）確認後，才可請 AI 協助故事包裝。完成後逐條核對規則。",
    "把讀書計畫包裝成去綠園神社祈求及格的故事。每 30 分鐘、5 分與 10 元的規則都要保留。"
  ]
];
const previous = document.querySelector('#prev');
const next = document.querySelector('#next');
const panel = document.querySelector('#step');
const code = document.querySelector('#code');
let index = 0;

function render() {
  const [title, explanation, example, program] = steps[index];
  document.querySelector('#position').textContent = '步驟 ' + (index + 1) + ' / ' + steps.length;
  document.querySelector('#title').textContent = title;
  document.querySelector('#explain').textContent = explanation;
  document.querySelector('#example').textContent = example;
  code.textContent = program ?? '';
  code.hidden = !program;
  document.querySelector('#segments').replaceChildren(...steps.map((_, stepIndex) => {
    const segment = document.createElement('span');
    segment.classList.toggle('filled', stepIndex <= index);
    return segment;
  }));
  previous.disabled = index === 0;
  next.disabled = index === steps.length - 1;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    panel.animate([{ opacity: .55 }, { opacity: 1 }], { duration: 180 });
  }
}

previous.addEventListener('click', () => { index -= 1; render(); });
next.addEventListener('click', () => { index += 1; render(); });
document.querySelector('#reset').addEventListener('click', () => { index = 0; render(); });
render();
```

:::
