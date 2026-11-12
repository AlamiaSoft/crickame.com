# CrickIQ — Content Style Guide & UX Microcopy Standards

> **Status**: Permanent Architectural Standard  
> **Source**: `docs/audits/product-wide-ux-design-content-antislop.md` & `Alamia-Skills-System/vendor/ux-writing-skill`

---

## 1. Capitalization & Punctuation Rules

### Headings and Titles
* **Sentence case** for standard interface headings, dialogs, and navigation:
  - *Correct*: "Today's challenge", "Weekly standings", "Guesses to win", "Language settings"
  - *Incorrect*: "Today's Challenge", "Weekly Standings", "Guesses To Win"
* **UPPERCASE** is strictly reserved for:
  - The master product logo: `CRICKIQ`
  - Small, high-contrast category or state badge pills (maximum 2 words): `TODAY'S WICKET`, `CLEAN BOWLED!`, `TEST LEGEND`
* **Never shout** in main headings or descriptions:
  - *Incorrect*: "WHO IS THE MYSTERY BOWLER? STRIKE FIRST ON WHATSAPP!"
  - *Correct*: "Who is today's mystery cricketer? Challenge a friend on WhatsApp."

### Buttons and Actions
* Follow the active `[Verb] [Object]` formula:
  - *Correct*: "Play today's wicket", "Reveal answer", "Share on WhatsApp", "Connect Google", "Sign out"
  - *Incorrect*: "Submit", "Click Here", "OK", "Banter Action"
* Keep button labels under 28 characters for 360px mobile viewport safety.

---

## 2. Formatting Numbers, Units & Scores

* **Points**: Always write as `600 pts`, `100 pts`, never `600 Points Units` or `pts.`.
* **Streaks**: Write as `14-day streak` or `14 Days` in metric tiles.
* **Ball counts**: Write as `3/6 balls` or `3 guesses`.
* **Timers**: Format countdowns as `HH:MM:SS` (e.g. `08:32:15`).
* **Time to solve**: Use `s` for seconds (e.g. `48s`) and `m` for minutes (e.g. `1m 12s`).

---

## 3. Error Messages & Empty States

All error messages must follow the 3-part UX Writing formula:
`[What failed]. [Why it happened]. [Clear recovery step].`

| Scenario | Anti-Pattern | Approved UX String |
|---|---|---|
| **Invalid Guess** | *"Error 400: Invalid payload vector."* | *"Player not recognized. Try searching by surname or selecting from suggestions."* |
| **Duplicate Date (Admin)** | *"Collision in schema on scheduled_date."* | *"A puzzle is already scheduled for this date. Choose another day or reschedule the existing puzzle."* |
| **No Internet / Offline** | *"Network socket closed abruptly."* | *"You're offline. Your progress is saved locally and will sync when you reconnect."* |
| **No Active Duels** | *"No records in table."* | *"No active duels right now. Tap 'Challenge a Friend' to start a matchup via WhatsApp."* |

---

## 4. Internationalization & Multilingual Copy

* CrickIQ supports **English (EN)**, **Urdu (UR with RTL)**, and **Hindi (HI)**.
* **Text Expansion Rule**: Urdu and Hindi text strings can expand up to 25% wider than English. Always test that container elements avoid hardcoded pixel widths (`w-[120px]`) in favor of flexible constraints (`min-w-0 flex-1 truncate` or auto wrapping).
* **RTL Mirroring**: In Urdu (`dir="rtl"`), navigation arrows, chevrons, and layout flex directions mirror naturally. Do not hardcode directional margins like `mr-2` when `me-2` or `gap-2` works adaptively across RTL and LTR.
