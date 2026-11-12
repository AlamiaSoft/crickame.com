# ADR-006: Multilingual Localization & RTL Architecture (English, Urdu, Hindi)

## Status
**Accepted**

## Context
Cricket is deeply popular across the Indian subcontinent (Pakistan, India) and the diaspora worldwide. Limiting the user interface and guess input strictly to Latin English excludes vast regional audiences. Screen B and Screen A in the Stitch design specifications mandate multilingual readiness with right-to-left (RTL) support for Urdu alongside English and Hindi.

## Decision
1. **Lightweight Client-Side i18n Catalog**:
   - Zero-dependency client-side localization dictionaries (`apps/web/src/locales/en.json`, `ur.json`, `hi.json`).
   - Active language saved in `localStorage` under `crickiq_locale`.
   - Root HTML document dynamically applies language and direction attributes:
     - English: `<html lang="en" dir="ltr">`
     - Urdu: `<html lang="ur" dir="rtl">`
     - Hindi: `<html lang="hi" dir="ltr">`
   - Tailwind RTL utility classes (`rtl:space-x-reverse`, `rtl:text-right`) handle directional layout flipping automatically.
2. **Multilingual Guess Matching**:
   - The game engine's `normalizeText` function is extended to handle Urdu (Nastaliq/Arabic script) and Hindi (Devanagari script) character forms, diacritics, and zero-width non-joiners.
   - Puzzles include regional language spellings in `accepted_variants` (e.g. `["Sachin Tendulkar", "सचिन तेंदुलकर", "سچن تندولکر"]`).

## Consequences
- **Positive**: Native, accessible experience for Urdu and Hindi cricket fans with instant 0ms language toggling.
- **Trade-offs**: Requires maintaining localized UI dictionary keys and adding regional aliases to puzzle data.
