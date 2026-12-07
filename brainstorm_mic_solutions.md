# Brainstorm: A More Seamless Mic / Speech Experience

_Status: brainstorm — options and trade-offs, not yet decided._

## Why this doc exists

The speech step is the heart of Mandarena, but it's also the most fragile part.
What we built assumes a clean setup — one player, one browser, one dedicated
microphone, Chrome, speaking on cue. Real usage breaks every one of those
assumptions. This doc names the real-world scenarios, traces the root causes,
and lays out options so we can choose a direction.

---

## The scenarios we actually need to support

1. **Remote 1-on-1 tutoring (the important one).**
   A teacher and a learner are on a **video call** (Zoom / FaceTime / Meet) and
   play together. The learner is "the mic" — they say the word out loud, the
   teacher hears it *over the video call*, and somewhere the game has to register
   it. The game's recognition and the video-call app are now **fighting over the
   same microphone**, and it's ambiguous *whose* device should even do the
   listening.

2. **Two independent players, two devices.** Each speaks into their own mic in
   their own browser. Cleanest for recognition, but still contends with whatever
   call app they're using to talk to each other, and doubles the setup that can
   go wrong.

3. **Two players, one computer (testing / in-person-ish).** Only the focused
   browser tab can hold the mic, so the "other" player silently fails.

The current design only really works for #3 when carefully focused, and #2 in
Chrome. It does **not** gracefully handle #1 — which is the headline use case.

---

## Problem 1 — Microphone ownership & contention

### Root causes
- **The mic is a single shared resource.** A video-call app and the browser's
  speech recognizer both want it. Depending on OS/app, one grabs priority, or
  the audio gets echo-cancelled / ducked, degrading recognition.
- **Ambiguous "who listens."** If the teacher screen-shares the board, the
  learner's voice travels *over the call* to the teacher's machine — so the only
  audio the browser could recognize is the **compressed, delayed call audio**,
  which is terrible for recognition. If instead the learner runs the game
  locally, their browser competes with the call app on *their* machine.
- **Browser/OS gates.** Web Speech needs HTTPS, a focused tab, granted OS-level
  and per-site permission, and (Safari) a flaky per-use approval.

### Solution options

| Option | Idea | Pros | Cons |
|---|---|---|---|
| **A. Local-listener rule** | The person *whose turn it is* always runs recognition on **their own device**, into their own mic — never recognize call audio. | Best audio quality; matches Web Speech's design. | Both need the game + mic working; still contends with call app on that device. |
| **B. Human-confirm fallback** | A "✅ They said it right" button the **partner/teacher** can press to grant the square when recognition fails or isn't used at all. | Dead simple; tutoring already has a human judge; never blocks the lesson. | Trust-based (fine for tutoring); not "automatic." |
| **C. Observer / single-mic mode** | One device is the designated speaker+listener; the other just watches the synced board. Decouple "whose turn" from "who holds the mic." | Removes dual-mic contention; great when one learner + one coach. | Needs a room role toggle (host = listener vs. speaker). |
| **D. Headphones + shared-mic guidance** | Pre-flight that detects the call app, recommends headphones (kills echo cancellation stealing the mic) and confirms the browser can capture. | Cheap; often "just works" since most OSes *can* share a mic. | Guidance only; depends on user following it. |
| **E. Push-to-talk hand-off** | Hold a key/button to speak; releasing returns the mic. Makes contention explicit and brief. | Predictable; reduces overlap with call audio. | Still one app at a time on stricter setups. |

**Leaning:** combine **A + B + C** — recognize locally on the active player's
device, always offer a one-tap human confirm, and add an "observer mode" for the
classic one-learner-one-coach session.

---

## Problem 2 — Real-time capture & tempo

This is the "interface is too fast / I'm off-tempo" pain.

### Root causes
- **Click → speak → auto-stop is unforgiving.** The recognizer's silence
  detection cuts off early, or the learner starts speaking before/after the
  listening window opens.
- **Beginners need think time.** Recalling and pronouncing an unfamiliar word
  takes seconds; a 5-second countdown punishes exactly the people learning.
- **Cloud round-trip latency.** Apple/Google process audio remotely; "final"
  results lag, so it feels laggy and people repeat/talk over it.
- **No feedback that it's listening.** Without a live cue, users don't know when
  to start, so they're off-tempo by default.

### Solution options

| Option | Idea | Effort | Impact |
|---|---|---|---|
| **Push-to-talk (hold to speak)** | Hold the button while speaking, release when done — no silence-based cutoff, no tempo guessing. | Low | **High** |
| **Generous / optional timer** | Make the countdown longer, pausable, or off entirely in a "practice / beginner" mode. | Low | High |
| **Live "listening" feedback** | Animated mic + volume meter + a "speak now" beep so the start is unambiguous. | Low–Med | High |
| **Pre-roll buffer** | Begin capturing slightly before the visible cue to catch early talkers. | Med | Med |
| **Show what was heard** | Display recognized text + pinyin so the learner self-corrects instead of guessing why it failed. | Low | High (pedagogy) |
| **Hear-the-word (TTS)** | A speaker icon plays the target word before they attempt it. | Low | High (pedagogy) |
| **No-penalty retries** | Retrying doesn't burn the turn / timer; difficulty controls strictness. | Low | Med |
| **Tolerance by level** | Looser matching for L1 beginners, stricter for L4. Builds on existing toneless-pinyin matching. | Low | Med |

**Leaning:** **push-to-talk + optional timer + live listening feedback +
show-what-was-heard** would remove most of the "too fast / off-tempo" friction
on its own, and they're all low-effort.

---

## Cross-cutting decision — the recognition engine

The flakiness (Safari especially) traces back to relying on the **browser's
Web Speech API**, which behaves differently per browser and isn't really meant
for precise short-word scoring.

| Engine | How | Pros | Cons |
|---|---|---|---|
| **Web Speech API (today)** | Browser does it, free | Zero infra, instant in Chrome | Unreliable in Safari/mobile; no control over tempo/cutoff; cloud-gated |
| **Server-side STT** | Record audio in-browser (`MediaRecorder`), send to our server running Whisper or a cloud STT (Deepgram / Google / OpenAI) | **Consistent across all browsers**; tunable for Mandarin; can score pronunciation/confidence; we control the tempo | Infra + cost + ~0.5–1.5s latency; needs audio upload |
| **Hybrid** | Use Web Speech where solid (Chrome), fall back to server STT elsewhere (Safari/iOS) | Best of both; graceful | Two code paths to maintain |

**Leaning:** move toward **hybrid**, with a server-side STT path that makes
Safari and phones work the same as Chrome and lets us own the timing.

---

## Recommended roadmap

**Now (low effort, high impact — mostly client-side):**
1. **Push-to-talk** (hold to speak) — biggest single tempo fix.
2. **Optional / generous timer** + a **Practice (no timer)** mode.
3. **Live "listening" indicator** (mic animation + volume meter + start cue).
4. **Show recognized text + pinyin** after each attempt.
5. **"✅ Mark correct" human-confirm button** for the partner/teacher.
6. **Hear-the-word TTS** button.

**Next (medium effort — unlocks tutoring + Safari):**
7. **Observer / single-mic room mode** (decouple turn from mic holder).
8. **Server-side STT fallback** for non-Chrome browsers (Whisper or a cloud STT).
9. **Mic/call pre-flight** that detects contention and guides setup.

**Later (bigger bets):**
10. Full audio-streaming pipeline with **pronunciation scoring** (tone-aware,
    confidence, partial credit), replacing the binary pass/fail.
11. Adaptive difficulty / tolerance tuned per learner and level.

---

## Open questions for us to decide
- In the tutoring case, is there usually **one learner speaking** (favoring
  observer mode + human confirm) or **two players both speaking**?
- Do we want recognition to stay **fully automatic**, or is a **teacher-confirm**
  step acceptable (and maybe even desirable) for lessons?
- Is **tone correctness** required, or is same-syllable good enough? (Affects how
  strict matching should be.)
- Are we willing to run **server-side STT** (small infra + cost) to fix Safari
  and mobile for good, or stay browser-only?
- Should there be an explicit **"Practice" vs "Match"** mode, with practice being
  untimed and forgiving?
