/* Pronunciation Pitfalls — flashcard drills for pinyin spellings that hide
 * more than one sound. Each "set" is one pitfall; each card has a front
 * (bare pinyin to read aloud) and a back (how it actually sounds, an example
 * word with a character so the browser can say it, a hint, and the teacher's
 * shorthand from class).
 *
 * To add a pitfall, push another object onto SETS. */

const SETS = [
  {
    id: "u",
    label: "u vs ü",
    title: "The two sounds of pinyin u",
    rules: [
      { g: "oo", who: "After b p m f d t n l g k h zh ch sh r", what: "u is a true “oo”, like woo." },
      { g: "yu", who: "After j q x (and y)", what: "u is secretly ü — the “yu” sound. There is no plain “oo” here, so the dots are dropped." },
      { g: "nv", who: "After n and l only", what: "both sounds exist, so ü keeps its dots: nu / nü, lu / lü. Typed as nv / lv." },
    ],
    groups: {
      oo: { chip: "“oo” · most initials", cls: "oo" },
      yu: { chip: "“yu” (ü) · j q x y", cls: "yu" },
      nv: { chip: "ü with dots · n l only", cls: "nv" },
    },
    cards: [
      // real "oo"
      { p: "bu",  g: "oo", say: "b + oo",  ex: "不 bù",   hint: "Plain woo after b, like English “boo”.", teacher: "bu → b woo" },
      { p: "pu",  g: "oo", say: "p + oo",  ex: "铺 pù",   hint: "p into woo.", teacher: "pu → p woo" },
      { p: "mu",  g: "oo", say: "m + oo",  ex: "木 mù",   hint: "m into woo, like “moo”.", teacher: "mu → m woo" },
      { p: "fu",  g: "oo", say: "f + oo",  ex: "福 fú",   hint: "f into woo.", teacher: "fu → f woo" },
      { p: "du",  g: "oo", say: "d + oo",  ex: "读 dú",   hint: "d into woo, like “do”.", teacher: "du → d woo" },
      { p: "tu",  g: "oo", say: "t + oo",  ex: "图 tú",   hint: "t into woo, like “too”.", teacher: "tu → t woo" },
      { p: "nu",  g: "oo", say: "n + oo",  ex: "怒 nù",   hint: "n into woo. Careful: n is one of two initials that can also take ü (next card).", teacher: "nu → n woo" },
      { p: "nü (nv)", g: "nv", say: "n + ü", ex: "女 nǚ", hint: "The other n sound. nu already exists, so this one must show the umlaut — typed nv.", teacher: "nu/nv ★★★★ — the one place u and ü are both possible" },
      { p: "lu",  g: "oo", say: "l + oo",  ex: "路 lù",   hint: "l into woo. Same deal as n: lü also exists.", teacher: "lu → l woo" },
      { p: "lü (lv)", g: "nv", say: "l + ü", ex: "绿 lǜ", hint: "Written with the umlaut (typed lv) so it isn't confused with lu.", teacher: "lu/lv — same rule as nu/nv" },
      { p: "gu",  g: "oo", say: "g + oo",  ex: "古 gǔ",   hint: "g into woo, like “goo”.", teacher: "gu → g woo" },
      { p: "ku",  g: "oo", say: "k + oo",  ex: "哭 kū",   hint: "k into woo, like “coo”.", teacher: "ku → k woo" },
      { p: "hu",  g: "oo", say: "h + oo",  ex: "湖 hú",   hint: "h into woo, like “who”.", teacher: "hu → h woo" },
      { p: "zhu", g: "oo", say: "zh + oo", ex: "住 zhù",  hint: "Say zh, then round your lips into a clear woo.", teacher: "zhu → zh woo" },
      { p: "chu", g: "oo", say: "ch + oo", ex: "出 chū",  hint: "ch with the same rounded woo.", teacher: "chu → ch woo" },
      { p: "shu", g: "oo", say: "sh + oo", ex: "书 shū",  hint: "sh into woo — lips pushed forward.", teacher: "shu → sh woo" },
      { p: "ru",  g: "oo", say: "r + oo",  ex: "入 rù",   hint: "Same family as zh/ch/sh: the buzzy r into a true woo.", teacher: "Ru → r woo" },
      // always ü
      { p: "ju",  g: "yu", say: "j + ü",   ex: "句 jù",   hint: "Not “joo”. Say j into the yu (ü) sound — lips rounded, tongue forward.", teacher: "ju → jyu" },
      { p: "qu",  g: "yu", say: "q + ü",   ex: "去 qù",   hint: "q into yu (ü), never “oo”.", teacher: "qu → qyu" },
      { p: "xu",  g: "yu", say: "x + ü",   ex: "需 xū",   hint: "x into yu (ü). No “x-woo”.", teacher: "xu → xyu · no j/q/x woo" },
      { p: "yu",  g: "yu", say: "ü",       ex: "鱼 yú",   hint: "Written yu, but it's just the pure ü sound on its own.", teacher: "yu → yyu" },
      { p: "jun", g: "yu", say: "j + ü + n", ex: "军 jūn", hint: "Not “joon”. jü + n → “jün”.", teacher: "jun → jyu-n" },
      { p: "qun", g: "yu", say: "q + ü + n", ex: "群 qún", hint: "qü + n → “qün”, never “oo”.", teacher: "qun → qyu-n" },
      { p: "xun", g: "yu", say: "x + ü + n", ex: "寻 xún", hint: "xü + n → “xün”.", teacher: "xun → xyu-n" },
      { p: "yun", g: "yu", say: "ü + n",   ex: "云 yún",  hint: "Written yun, said ün — the ü sound plus n.", teacher: "yun → yyu-n" },
    ],
  },
];

// ---------- state ----------
let setIdx = 0;
let order = [];
let i = 0;

const $ = (id) => document.getElementById(id);
const card = $("pitCard");

function currentSet() { return SETS[setIdx]; }

function buildTabs() {
  const tabs = $("pitTabs");
  tabs.innerHTML = "";
  SETS.forEach((s, k) => {
    const b = document.createElement("button");
    b.className = "pix-btn tiny pit-tab" + (k === setIdx ? " active" : "");
    b.textContent = s.label;
    b.addEventListener("click", () => loadSet(k));
    tabs.appendChild(b);
  });
}

function buildRule() {
  const s = currentSet();
  $("pitRule").innerHTML =
    `<h2 class="pit-rule-h">${s.title}</h2>` +
    s.rules.map(r =>
      `<p class="pit-rule-line"><span class="pit-tag ${r.g}">${r.who}</span> — ${r.what}</p>`
    ).join("");
}

function loadSet(k) {
  setIdx = k;
  order = currentSet().cards.map((_, n) => n);
  i = 0;
  buildTabs();
  buildRule();
  render();
}

function render() {
  const s = currentSet();
  const c = s.cards[order[i]];
  const grp = s.groups[c.g];

  $("pitPinyin").textContent = c.p;
  $("pitSay").textContent = c.say;
  $("pitSay").className = "pit-say " + grp.cls;
  $("pitExample").textContent = c.ex;
  $("pitHint").textContent = c.hint;
  $("pitTeacher").textContent = "Teacher's note — " + c.teacher;
  $("pitCount").textContent = `Card ${i + 1} / ${s.cards.length}`;
  $("pitChip").textContent = grp.chip;
  $("pitChip").className = "pit-chip " + grp.cls;

  card.classList.remove("flipped");
  $("pitPrev").disabled = i === 0;
  $("pitNext").disabled = i === s.cards.length - 1;
}

const flip = () => card.classList.toggle("flipped");
const go = (d) => {
  const n = currentSet().cards.length;
  i = Math.min(n - 1, Math.max(0, i + d));
  render();
};
const shuffle = () => {
  for (let k = order.length - 1; k > 0; k--) {
    const j = Math.floor(Math.random() * (k + 1));
    [order[k], order[j]] = [order[j], order[k]];
  }
  i = 0;
  render();
};
const inOrder = () => { order = currentSet().cards.map((_, n) => n); i = 0; render(); };

// ---------- speech synthesis: say the example word ----------
let zhVoice = null;
function pickVoice() {
  if (!("speechSynthesis" in window)) return;
  const voices = speechSynthesis.getVoices();
  zhVoice = voices.find(v => /^zh([-_]CN)?$/i.test(v.lang))
         || voices.find(v => /^zh/i.test(v.lang))
         || null;
}
if ("speechSynthesis" in window) {
  pickVoice();
  speechSynthesis.onvoiceschanged = pickVoice;
}
function hear() {
  const btn = $("pitHear");
  if (!("speechSynthesis" in window)) {
    btn.textContent = "NO AUDIO";
    btn.disabled = true;
    return;
  }
  const c = currentSet().cards[order[i]];
  const hanzi = c.ex.split(" ")[0];           // "不 bù" -> "不"
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(hanzi);
  u.lang = "zh-CN";
  if (zhVoice) u.voice = zhVoice;
  u.rate = 0.8;
  speechSynthesis.speak(u);
  // Hearing it is the check, so show the answer too.
  card.classList.add("flipped");
}

// ---------- wiring ----------
card.addEventListener("click", flip);
$("pitFlip").addEventListener("click", (e) => { e.stopPropagation(); flip(); });
$("pitHear").addEventListener("click", (e) => { e.stopPropagation(); hear(); });
$("pitPrev").addEventListener("click", () => go(-1));
$("pitNext").addEventListener("click", () => go(1));
$("pitShuffle").addEventListener("click", shuffle);
$("pitOrder").addEventListener("click", inOrder);

document.addEventListener("keydown", (e) => {
  if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
  if (e.key === " ") { e.preventDefault(); flip(); }
  else if (e.key === "ArrowRight") go(1);
  else if (e.key === "ArrowLeft") go(-1);
  else if (e.key === "s" || e.key === "S") shuffle();
  else if (e.key === "h" || e.key === "H") hear();
});

loadSet(0);
