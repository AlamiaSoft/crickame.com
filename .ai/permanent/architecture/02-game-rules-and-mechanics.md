# 02 - CrickIQ Game Rules, Integrity & Mechanics

## 1. Core Daily Game Loop
CrickIQ ("The Daily Wicket") operates on a 24-hour cycle tied directly to `00:00:00 UTC`.

- **Cadence**: Exactly one canonical puzzle is released globally each UTC calendar day.
- **Attempts**: Each player is granted a maximum of **6 attempts** to solve the puzzle.
- **Progressive Hints**:
  - The puzzle starts with the base question / clue.
  - Up to **5 progressive hints** are revealed sequentially following each failed attempt (Hint 1 after guess 1, Hint 2 after guess 2, etc.).
  - Hints narrow the scope (e.g., career era, country/role, milestone match, jersey/nickname).
- **Completion States**:
  - **Won**: Player guessed the correct answer within 1–6 attempts.
  - **Lost**: Player exhausted all 6 attempts without identifying the answer.
  - Once a terminal state is reached, the full solution, trivia context, and verified citation are shown. The daily puzzle cannot be replayed for additional score or leaderboard points.

---

## 2. Server-Side Guess Validation & Anti-Cheat
1. **Answer Masking**: Network payloads delivered to the client **never** include `correct_answer`, `accepted_variants`, or unrevealed future hints.
2. **Fuzzy String Matching**:
   - Player guesses are normalized (case-folded, whitespace stripped, accents removed).
   - Server checks against the canonical answer and the editorial list of `accepted_variants` (e.g. `["AB de Villiers", "AB deVilliers", "de Villiers", "abd"]`).
3. **Immutable Submissions**:
   - The server validates attempt order and increments server-side attempt counters.
   - Client-reported scores or completion states are strictly untrusted.

---

## 3. Scoring System
Points reflect skill, hint economy, and speed:
$$\text{Score} = (\text{Max Attempts} - \text{Used Attempts} + 1) \times 100 + \text{Time Bonus}$$
- Solve in 1 guess: **600 base pts**
- Solve in 2 guesses: **500 base pts**
- Solve in 3 guesses: **400 base pts**
- Solve in 4 guesses: **300 base pts**
- Solve in 5 guesses: **200 base pts**
- Solve in 6 guesses: **100 base pts**
- Failed (6 misses): **0 pts**

---

## 4. Streaks & Continuity
- **Streak Increment**: Successfully solving a puzzle on consecutive UTC calendar days increments `current_streak` by 1 and updates `max_streak`.
- **Streak Break**: Failing a puzzle or missing a UTC day resets `current_streak` to 0.
- **Storage**: Streaks are tracked in Cloudflare D1 against the anonymous `player_id` and cached in client `localStorage`.

---

## 5. Social Mechanics & Virality

### Spoiler-Free Share Grid
Upon game completion, players can copy or share a formatted text card natively to WhatsApp, Twitter/X, and clipboard:
```text
CrickIQ #42 🏏 3/6
🟩🟥🟩
🔥 Streak: 7 days
https://crickame.com/play?c=ch_8e72fa
```
- Emojis indicate progress without disclosing clues, player names, or answers.

### 1v1 Friend Challenge Links
- Finishing a puzzle allows generating a unique challenge URL `/challenge/:challenge_code`.
- A friend clicking the link can play the exact same puzzle without signing up.
- The friend's result is benchmarked directly against the challenger's score and attempts.
- Challenge endpoints protect the challenger's guesses until the challenged friend finishes playing.
