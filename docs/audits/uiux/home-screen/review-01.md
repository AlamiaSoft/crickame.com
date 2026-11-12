This home screen has a good visual foundation, but it has a more serious problem than the drawer: too many competing features are fighting for the player's attention.

The Daily Wicket should be the reason someone opens CrickIQ. Currently, the screen is trying to sell a daily puzzle, personal statistics, friend standings, group challenges and a match predictor simultaneously.

I'd simplify it considerably.

## 1. Section-by-section review

[Profile & Menu / Game Design by Safira Artemieva on Dribbble](https://images.openai.com/static-rsc-4/ZXYaNnrlvxu4IbHpupmFhuv2qprYSqf8Zcn-z2BDaQgNpfB0QaFlJn2zBzl-zAbf1R_7oZB9OfWkDZWzO-SfQNOcXO2IdFJuf6QT_JkKT6AMZSZsrsIFoc6OfgBwyn3FOReqIca-Gd-vuEqF89R7wcVxN2xYma4nkM9hnkD9Hnw?purpose=inline)

A. Top header

Keep, simplify

- Keep the menu, CrickIQ identity and profile.
- Keep the language selector, but make it less prominent.
- The green `6` icon is unclear. What does it represent? If it is a game currency or lives counter, remove it unless it has a meaningful purpose.
- Avoid showing the puzzle number in multiple places.

[Quiz Playz Free Download for Mobile Game - 51wma](https://images.openai.com/static-rsc-4/XFH3TTBIwy2T7MuAH2ydYpC4Jac8kAHuoDRFVi14yMFnCbPUvEQs_H7_pEqhGG_2KIbqnDfqq-MbzozKy37gxpYS2dOC0kX-HgwpLYeQYgQRiK0sOloyBLwx4UdaSL2JcTVMLB6NDijR1IgsQpOK0DqQLB94-VrsXbxmTWtAsZA?purpose=inline)

B. Daily Wicket hero

Keep — most important section

- The visual identity and dominant green CTA work.
- Change "Mystery Delivery Loaded" to something understandable.
- Change "Who is the mystery bowler?" to "Can you guess the cricketer?"
- "Test Legends" is unclear as a category. Consider "Cricket Legends".
- "MED" should be "Medium".
- "6 Tries" should be "6 guesses".
- Simplify the subtitle to "About 60 seconds. Six guesses. Six chances to get it right."

[Duolingo - Gamified Learning Progress UI by Sadekur Rahman on Dribbble](https://images.openai.com/static-rsc-4/sITouTzTYma0SnsM043KGeOz1CM5yfXJuTjouQ7BzYgI-0ahHYkHdBm08R5e9TPnVnrOSMfg60__9Utmzq2eOEEdp1W1WVYRXNPwODoIJOvr4_7XV14Zo3FrEc27FDxKtj1YNmmT-Q3vPUqmNFh7kaDQBwCmQwhcAgOTB1VpXVA?purpose=inline)

C. Streak and Record

Keep, clarify

- "14 DAYS" is understandable.
- "Top 4% worldwide" is useful only if calculated from genuine player data.
- "2/6 WKTS" is not understandable. Is this the best number of guesses used? Highest score? Something else?
- Rename Record to "Best Score" or "Personal Best", depending on what it actually measures.

[Game Leaderboard Screens - Daily UI 019 by Pratik Soni on Dribbble](https://images.openai.com/static-rsc-4/TLrVme9nmtjWdkyxa_3yfeKVanpaP2cUD9yZHrXERwx41CkS08bXbpC1Q5kcmYii-4_B1gGkU8VmktAmAnwCQMkr_v4d9x1FVdEiK3RT-zUSQH7s7-N4-qJjsYiQUBsVp-Zg4kBwYXWEaC1XIEjDhbCyY511CJuvr5eZB_E_uow?purpose=inline)

D. Friend Standings

Simplify or relocate

- "Friend Standings" is understandable, but this is effectively a leaderboard.
- Put the complete leaderboard under Ranks.
- On Home, show only the top two or three friends and a link to view all.
- Explain what `6/7 completed` means: perhaps "6 of 7 days played".
- Make the user's own position easy to identify.

[Health & Fitness App Interface Design by Mostafizur Rahaman on Dribbble](https://images.openai.com/static-rsc-4/PM8bqfG_6RyMCKtHpuKU7ydRBeIgIs25qMI8b_RJuVzs4679d-_9UAsXlfvZGY5urpa7SSjlFRTli27REfqpmeTLQWemMGvlG3RdC0KG3z7oDhXmiFZvjkJWOpudsVrIH_qS5RoM-tXRrcU1WBuPt0GtY4IzkAOzJ3qKoHtYL8A?purpose=inline)

E. Group Rivalry

Merge with friend challenges

- "Group Rivalry" and "Head-to-Head Duels" in the drawer overlap conceptually.
- "Beat Your Friends Today" is a better headline.
- Keep one clear action: "Challenge Friends".
- Make sure sharing creates a working challenge link, not just a generic WhatsApp message.

[Prediction App UI by Dhruv  on Dribbble](https://images.openai.com/static-rsc-4/3vHmaIAH6HOlPxCcxP4kKCaoseZLDApKzAIt0A36PX6wFvvKGz8kLjmLeJQDkRCo7SBNVvzgbjRwC2Niv40Gu6GDSRTjdc71AofiFSIMMij1Yg-61B2ANjVCxYjrLmDwUP_nNUW80beyDBxLJoSmL8SY_toGaIwlgLA-X3CWwu4?purpose=inline)

F. Match Predictor

Remove from MVP

- It distracts from the core product.
- It introduces live data requirements and additional maintenance.
- It makes the product look like a cricket prediction platform rather than a daily trivia game.
- Keep it in the roadmap, not on the Home screen.

## 2. Important inconsistencies and trust issues

These are not just cosmetic issues.

| Observation                                  | Problem                                     |
| -------------------------------------------- | ------------------------------------------- |
| Header says Daily Wicket #842, hero says #12 | Conflicting puzzle identifiers              |
| `14 days` streak                             | Must match actual player history            |
| `48,290 playing today across 18 nations`     | Must be real, verifiable live or daily data |
| `Top 4% worldwide`                           | Requires a genuine comparison population    |
| `6/7 completed`                              | Ambiguous measurement                       |
| `2/6 WKTS`                                   | Unclear statistic                           |
| Match Predictor says `500 Pts Pool`          | Introduces an unexplained points economy    |

Do not display impressive-looking numbers just to make the app look popular. If metrics are not backed by actual data, remove them or label them accurately.

## 3. My recommended Home screen structure

I'd use this hierarchy:

CRICKIQ

THE DAILY WICKET

TODAY'S CHALLENGE

# Can you guess the cricketer?

One mystery cricketer. Six guesses. Six clues.

CATEGORY

DIFFICULTY

GUESSES

Legends\
Medium\
6

## PLAY TODAY'S GAME →

Takes about 60 seconds

Next challenge in 08:41:08

YOUR STREAK

# 14 days

Keep it going!

PERSONAL BEST

# 2 guesses

Your best solve

Your Friends

VIEW RANKS →

1\. Alex M.

18 pts

2\. You

17 pts

CHALLENGE A FRIEND

PLAY

RANKS

DUELS

STATS

Conceptual layout showing the proposed content hierarchy, not a replacement screenshot.

## 4. My strongest recommendations

1. Remove Match Predictor.
2. Remove redundant Group Rivalry promotion and consolidate social challenges.
3. Make the Daily Wicket card the dominant visual element.
4. Keep only two personal statistics on Home.
5. Show a compact friend leaderboard rather than a large standings section.
6. Remove unsupported popularity and ranking claims.
7. Fix the inconsistent puzzle numbering.
8. Use plain English consistently throughout the application.

One more design decision: don't make the Home screen scroll unnecessarily. At 400px mobile width, a user should ideally see the entire daily challenge, their two key stats and the beginning of their social competition without having to scroll through multiple promotional cards.

## 5. Instruction for Antigravity

Review and simplify the CrickIQ Home screen using the supplied screenshot and these decisions.

CORE PRINCIPLE:\
CrickIQ is a daily cricket guessing game. The Home screen must make playing today's challenge the obvious primary action. Everything else is secondary.

IMPLEMENTATION DECISIONS:

1. Preserve the current dark visual identity, typography and green accent palette.
2. Keep the Daily Wicket hero as the dominant card.
3. Replace confusing language:
   - "Mystery Delivery Loaded" → remove.
   - "Who is the Mystery Bowler?" → "Can you guess the cricketer?"
   - "6 Tries" → "6 guesses".
   - "MED" → "Medium".
   - "Test Legends" → use a clear category name, such as "Legends", if factually appropriate.
   - Simplify the explanatory text to "One mystery cricketer. Six guesses. Six clues."
4. Resolve the conflicting puzzle numbers shown in the header and hero. There must be one canonical daily puzzle identifier.
5. Retain Streak and Personal Best, but ensure the values are correctly calculated and clearly explained.
6. Remove unsupported metrics such as worldwide percentile or active player counts unless backed by actual data.
7. Reduce Friend Standings to a compact preview of the top two or three friends, with a link to the complete leaderboard.
8. Consolidate Group Rivalry and Head-to-Head Duels into one coherent Challenge a Friend experience. Avoid duplicated promotional sections.
9. Remove Match Predictor from the Home screen and keep it deferred.
10. Remove unexplained points pools or virtual currencies.
11. Keep the bottom navigation simple: Play, Ranks, Duels, Stats.
12. Make the primary daily game CTA accessible without scrolling.
13. Ensure the screen is responsive, especially at 360px, 390px and 430px widths.
14. Verify all statistics against actual backend or locally stored data. Do not hardcode impressive-looking values.

Before implementing, inspect existing routes, APIs and components. Do not create mock functionality or duplicate existing features.

After implementation:

- Run build and tests.
- Test the complete Home-to-Gameplay-to-Results flow.
- Verify navigation destinations.
- Test mobile layouts.
- Check browser console errors.
- Update the audit report with implemented changes and outstanding issues.

Do not add new features or introduce additional frameworks.

My final verdict: the visual design is already recognizably CrickIQ. Don't redesign it from scratch. Reduce the noise, clarify the language, remove premature features and make the daily game irresistible to start.