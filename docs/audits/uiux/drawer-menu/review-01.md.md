Looking at this drawer, I see a bigger product-design issue than just the wording: the menu is exposing too many features at the same level, making CrickIQ feel like a full cricket platform rather than a simple daily game.

The visual styling is coherent, but the information architecture needs work. The daily puzzle should dominate; secondary features should not compete with it.

## 1. Item-by-item review

| Current menu item       | Verdict               | Recommended change                                              |
| ----------------------- | --------------------- | --------------------------------------------------------------- |
| Install CrickIQ App     | Keep                  | Install CrickIQ                                                 |
| Daily Wicket (#042)     | Keep — primary        | Today's Challenge                                               |
| Home Lobby              | Rename                | Home                                                            |
| Match Scorecard         | Reconsider            | Cricket Stats, if it offers genuinely useful cricket statistics |
| Global Leaderboard      | Keep, when functional | Leaderboard                                                     |
| Head-to-Head Duels      | Simplify              | Challenge a Friend                                              |
| Match Predictor         | Remove for now        | Deferred feature; not part of the core game                     |
| Career Stats & Profile  | Simplify              | My Stats                                                        |
| Rules of Play & Scoring | Simplify              | How to Play                                                     |
| WhatsApp Community      | Remove unless active  | Put community access in a secondary location                    |

### Specific problems

Daily Wicket (#042)

The internal puzzle number doesn't help most players. It looks like a technical identifier. Today's Challenge is immediately understandable.

Home Lobby

"Lobby" is gaming jargon. There is no need to make users learn another term. Call it Home.

Also, make sure Home and Today's Challenge have distinct purposes. Otherwise, you're giving users two navigation options for essentially the same experience.

Match Scorecard

"Verified legend & stats grid" is particularly confusing. What is a verified legend? Is this a cricket statistics database, a player's scorecard, or a game history?

Give this feature a clear purpose before keeping it in the main menu.

Global Leaderboard

The description currently advertises "Daily & Weekly Blitz (PKR 8,000)." This is a commitment, not merely a navigation description. Don't advertise a cash prize until the competition is operational and funding is secured.

Head-to-Head Duels

"Challenge a Friend" is better. It describes the action, not the underlying game mechanic.

Career Stats & Profile

"6-ball sweet spot telemetry" is jargon. Nobody needs to know about telemetry. Players want to see their performance.

Rules of Play & Scoring

"How to Play" is enough. A player should be able to understand the game without reading a lengthy rulebook.

## 2. My recommended drawer structure

CRICKIQ

THE DAILY WICKET

Install CrickIQ

Play anytime, even when offline

PLAY

Today's Challenge

Home

COMPETE

Leaderboard

Challenge a Friend

YOUR CRICKIQ

My Stats

How to Play

SETTINGS

Language

English ▾

Feedback & Support

Illustrative proposed menu structure, not a screenshot of the deployed application.

## 3. Three additional observations from your screenshot

1. Install banner: It occupies substantial space at the top of the drawer. Show it only when installation is available, and make it dismissible. Don't let it dominate the navigation.
2. Language settings: English, Urdu, Hindi and Arabic are reasonable language options, but the full language selector shouldn't consume so much vertical space. Put it behind a compact Language setting. Preserve RTL support for Urdu and Arabic.
3. Visual hierarchy: The section headings are quite technical-looking and the subtitles are too prominent. Make the item names dominant and subtitles smaller, lighter and optional.

## 4. There is also a technical issue visible in the console

Investigate before release

The screenshot shows:

`Uncaught add-to-cache-list-conflicting-entries`

It appears to involve duplicate precache entries for `brand.png` with different revision values. This could cause service-worker installation or update problems.

There is also a Tailwind CDN production warning. Verify that the production build uses compiled Tailwind CSS rather than the CDN.

These deserve explicit investigation, especially because CrickIQ is a PWA.

## 5. My final recommendation

The drawer should contain no more than 7–8 primary destinations, with settings and support secondary.

Most importantly, don't build navigation around every idea in the product roadmap. Build it around what a player actually wants to do.

I would give Antigravity this instruction:

Review and redesign the CrickIQ mobile navigation drawer based on the following decisions:

1. Today's Challenge is the primary gameplay destination.
2. Rename Home Lobby to Home.
3. Rename Head-to-Head Duels to Challenge a Friend.
4. Rename Career Stats & Profile to My Stats.
5. Rename Rules of Play & Scoring to How to Play.
6. Rename Global Leaderboard to Leaderboard.
7. Remove Match Predictor from navigation because it is deferred.
8. Investigate Match Scorecard. Keep it only if it provides a distinct, useful feature; otherwise remove it.
9. Remove WhatsApp Community from primary navigation unless an actual active community exists.
10. Move language selection into a compact Settings section. Preserve English, Urdu, Hindi and Arabic support and RTL behavior.
11. Make installation promotion contextual, dismissible and less visually dominant.
12. Use simple, globally understandable English. Remove technical descriptions such as telemetry, intel vectors and sweet spot.
13. Ensure every menu destination actually works. No dead links, placeholder pages or misleading feature descriptions.

Also investigate the duplicate Workbox precache entry error for brand.png and the Tailwind CDN production warning visible in browser DevTools.

Keep the existing visual identity. Do not introduce PixiJS, Phaser or additional frameworks.

First inspect the current implementation and document the proposed changes. Then implement and test the revised drawer at mobile and desktop widths. Verify every navigation destination before declaring completion.

One final point: I would make the daily challenge accessible with one tap from the main screen, without requiring users to open the drawer at all. The drawer is secondary navigation, not the main gameplay interface.