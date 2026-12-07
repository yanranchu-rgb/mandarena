# Mandarena — Design

How the app is built today, and why. For product-level description see
[README.md](README.md); for the mic/tutoring roadmap see
`brainstorm_mic_solutions.md`.

## 1. Overview

Mandarena is a two-player board game for practising spoken Mandarin. Each square
holds a Chinese word; a player claims a square by saying the word aloud. N in a
row wins.

There are three modes, all served by one Flask process:

| Route | Mode | Where game state lives |
|---|---|---|
| `/game` | Local hot-seat, two players on one device | Browser only |
| `/online` | Two devices, joined by a 4-character room code | Server memory (authoritative) |
| `/pitfalls` | Pronunciation flashcards (u vs ü) | Browser only, static decks |

## 2. Stack

| Layer | Choice | Notes |
|---|---|---|
| Server | Flask 2.3, Flask-SocketIO 5.3 (threading mode) | One file, `app.py` (~450 lines) |
| WSGI | gunicorn, `gthread`, **1 worker × 100 threads** | Single worker is required, see §7 |
| Realtime | Socket.IO 4.7 client from CDN; `simple-websocket` on the server | |
| Frontend | Jinja templates + vanilla JS, no build step | `static/script.js`, `online.js`, `pitfalls.js` |
| Speech-to-text | Browser Web Speech API, `zh-CN` | No model of our own; Chrome sends audio to Google |
| Text-to-speech | Browser `speechSynthesis`, `zh-CN` | Pitfalls page only |
| Data | Two JSON files loaded at startup | No database |
| Hosting | Fly.io, one machine, region `sjc`, Docker `python:3.11-slim` | Auto-stops when idle, auto-starts on request |

## 3. Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI["Templates + vanilla JS"]
    SR["Web Speech API<br/>(SpeechRecognition)"]
    TTS["speechSynthesis"]
  end
  Vendor["Browser vendor's<br/>cloud speech service"]
  subgraph Fly["Fly.io machine (gunicorn, 1 worker)"]
    HTTP["Flask HTTP routes"]
    WS["Socket.IO handlers"]
    Rooms[("rooms dict<br/>in memory")]
    Data[("wordbank.json<br/>pinyin.json")]
  end

  UI -- "mic audio" --> SR
  SR -- "audio" --> Vendor
  Vendor -- "candidate transcripts" --> SR
  UI -- "GET words, POST /match_speech" --> HTTP
  UI <-- "room + game events" --> WS
  HTTP --> Data
  WS --> Rooms
```

Audio never reaches our server. The server only ever sees text: candidate
transcripts for matching, and game events.

### HTTP endpoints

| Endpoint | Purpose |
|---|---|
| `GET /`, `/game`, `/online`, `/pitfalls` | Pages |
| `GET /get_words` | 100 random words from the built-in 150-word HSK 1 list (local game) |
| `GET /random_words?level=1..4\|mix&n=` | Random sample from the leveled word bank (max 200) |
| `GET /wordbank_info` | Word counts and labels per level, for the lobby |
| `POST /match_speech` | `{target, candidates[]}` → `{match}`; pinyin-based match, see §5 |

## 4. Online play

The server owns the room: board, cell owners, whose turn it is, and the win
check. Clients render what the server broadcasts and never mark a cell on their
own.

```mermaid
sequenceDiagram
  participant A as Host (P1)
  participant S as Server
  participant B as Guest (P2)

  A->>S: create_room {words}
  S-->>A: room_joined {code, you: 1}
  B->>S: join_room {code}
  S-->>B: room_joined {you: 2}
  S-->>A: peer_update {players: 2}
  A->>S: start_game
  S-->>A: game_started {board, turn: 1}
  S-->>B: game_started {board, turn: 1}

  Note over A: P1 picks a cell and says the word.<br/>Recognition and matching run on P1's device.
  A->>S: claim_cell {index}
  Note over S: check turn, cell free, win
  S-->>A: cell_claimed {index, owner, turn}
  S-->>B: cell_claimed {index, owner, turn}

  alt out of tries
    A->>S: pass_turn
    S-->>B: turn_changed
  else N in a row
    S-->>B: game_over {winner}
  end
```

Room state, one dict per code:

```
code, pool (word list), custom, board {cells, cols, win},
owners [0|1|2 per cell], players {sid: 1|2}, host_sid,
turn, started, over, winner
```

Rules and where they are enforced:

- **Server:** only the player whose turn it is can claim or pass; a cell can be
  claimed once; only the host can start or rematch; a room holds two players.
- **Client:** 3 attempts per cell, 2 failed cells per turn before the turn
  passes, and a 5-second countdown per attempt (paused while listening).
- **Board size** follows the vocabulary size: 9 words → 3×3 (3 to win), up to
  100+ words → 10×10 (5 to win). Fewer than 9 custom words is rejected.
- **Disconnect** ends the match for the remaining player; the room is deleted
  when empty. There is no reconnect.

The local game (`/game`) keeps all of this in the browser: fixed 10×10 board,
5 in a row, win check in `script.js`.

## 5. Speech matching

The Web Speech API returns transcribed text, not a pronunciation score, and it
is weak on short words: a single syllable often comes back as a different
character with the same sound. Matching is therefore layered, cheapest first.

```mermaid
flowchart TD
  A["Player presses Speak"] --> B["SpeechRecognition<br/>zh-CN, interim results on,<br/>up to 8 alternatives"]
  B --> C{"Any candidate equals or<br/>contains the target?<br/>(in browser)"}
  C -- yes --> OK["Correct"]
  C -- no --> D{"Final result,<br/>or recognition ended?"}
  D -- "no" --> B
  D -- "yes" --> E["POST /match_speech"]
  E --> F{"Same toneless pinyin,<br/>syllable by syllable,<br/>anywhere in a candidate?"}
  F -- yes --> OK
  F -- no --> X["Wrong, attempt used"]
```

- **Interim results** are checked as they arrive, so a short word is accepted
  before the recognizer's silence timeout. This replaced the earlier advice to
  "drag out" single characters.
- **Pinyin match** (`pron_match` in `app.py`) looks each character up in
  `pinyin.json` and accepts a candidate if every syllable shares a reading with
  the target, at any offset. So 事 passes for 是. Characters with several
  readings match on any of them.
- **Tones are not checked.** `pinyin.json` stores toneless syllables, and the
  recognizer gives us characters, not tones.
- **Errors are specific.** `onerror` codes map to messages for blocked mic, no
  speech, no device, network, and an unfocused tab.

## 6. Data

| File | Contents | Source |
|---|---|---|
| `wordbank.json` | 10,969 words in 4 levels: HSK 1–2 (1,256), 3–4 (1,925), 5–6 (2,182), 7–9 (5,606) | drkameleon/complete-hsk-vocabulary |
| `pinyin.json` | 44,435 characters → list of toneless readings | mozillazg/pinyin-data |
| `HSK_WORDS` in `app.py` | 150 HSK 1 words, the default pool | Original project |
| `SETS` in `static/pitfalls.js` | Flashcard decks; add one by pushing onto the array | Hand-written |

Both JSON files are read once at import. If either is missing the app still
starts, with an empty bank or exact-match-only speech.

## 7. Key choices and trade-offs

| Choice | Why | Cost |
|---|---|---|
| Browser Web Speech API | Free, no infrastructure, no audio handling on our side | Works well only in Chrome; no control over cutoff timing; no tone or pronunciation scoring |
| Match on the server by pinyin | The 700 KB pinyin table stays off the client | One extra round trip per failed attempt |
| Rooms in process memory | No database to run for a two-player game | Single gunicorn worker only; rooms are lost on deploy, crash, or Fly idle stop; cannot scale horizontally |
| Server-authoritative board | Both clients always agree; turn and win logic in one place | — |
| Client-trusted speech result | The server never sees audio, so it cannot verify it | A modified client can claim any free cell on its turn. Acceptable for tutoring, not for competitive play |
| No build step, vanilla JS | Small app, easy for the original author to keep editing | `script.js` and `online.js` duplicate the modal, timer, speech and mark-drawing code |
| Fly auto-stop, zero minimum machines | Near-zero cost when unused | First request after idle waits for a cold start |

## 8. Known gaps

- **Leftover files.** `models.py`, `game.db` and `instance/game.db` are unused:
  `models.py` imports a `db` that `app.py` does not define, and SQLAlchemy is
  not in `requirements.txt`. `SELECT` and a `.pyc` file are also tracked.
- **No tests** and no CI.
- **Open defaults.** Socket.IO allows all origins, and `SECRET_KEY` falls back
  to a hard-coded string if the environment variable is unset.
- **Room lookups are not fully locked.** `rooms_lock` guards create and delete
  only; game events mutate a room without it.
- **Local game is fixed** to the 150-word HSK 1 list and a 10×10 board; levels
  and custom vocabulary exist only online.
- **Safari and mobile** recognition is unreliable. The planned direction
  (push-to-talk, teacher confirm, server-side speech-to-text) is in
  `brainstorm_mic_solutions.md`; none of it is built.
