# CrickIQ — UI Copy Dictionary & Terminology Map

> **Status**: Permanent Architectural Reference  
> **Source**: `docs/audits/product-wide-ux-design-content-antislop.md`

This dictionary maps every core interface concept across English, Urdu (RTL), and Hindi to guarantee product-wide terminology consistency.

---

## 1. Master Concepts & Vocabulary

| English (Canonical) | Urdu (اردو • RTL) | Hindi (हिन्दी) | Usage Context & Guidelines |
|---|---|---|---|
| **CrickIQ: The Daily Wicket** | **کرک آئی کیو: روزانہ وکٹ** | **क्रिकआईक्यू: दैनिक विकेट** | Product brand identity & header |
| **Today's Challenge** | **آج کا چیلنج** | **आज की चुनौती** | Primary daily puzzle lobby link |
| **Guesses** | **اندازے** | **अनुमान** | Replaces "Attempts / Vectors / Deliveries" |
| **Hints** | **اشارے** | **संकेत** | Replaces "Clues / Clue Stack / Vectors" |
| **My Stats** | **میری کارکردگی** | **मेरे आंकड़े** | Replaces "Telemetry / Performance Profile" |
| **Leaderboard** | **لیڈر بورڈ** | **लीडरबोर्ड** | Replaces "Stadium Honors Deck / Glory Hall" |
| **Challenge a Friend** | **دوست کو چیلنج کریں** | **दोस्त को चुनौती दें** | 1v1 WhatsApp duel invite |
| **Result** | **میچ کا نتیجہ** | **परिणाम** | Completed puzzle celebration & scorecard |
| **Streak** | **مسلسل دن** | **लगातार दिन** | Consecutive daily puzzle wins |
| **How to Play** | **کھیلنے کا طریقہ** | **कैसे खेलें** | Rules and scoring modal trigger |
| **Reveal Answer** | **جواب دیکھیں** | **उत्तर देखें** | Give up / forfeit action |
| **Clean Bowled!** | **کلین بولڈ!** | **क्लीन बोल्ड!** | Win celebration banner |
| **Better Luck Tomorrow!** | **اگلی بار بہتر کوشش!** | **कल फिर कोशिश करें!** | Unsolved outcome banner |
| **Next Wicket in** | **اگلی وکٹ میں** | **अगला विकेट में** | Countdown ticker to 00:00 UTC |

---

## 2. Interface Button Labels

| Key / ID | English Label | Urdu Label (RTL) | Hindi Label | Action Context |
|---|---|---|---|---|
| `btn-play-today` | Play Today's Wicket | آج کی وکٹ کھیلیں | आज का विकेट खेलें | Primary home CTA |
| `btn-submit-guess` | Submit Guess | اندازہ جمع کریں | अनुमान दर्ज करें | Gameplay guess input |
| `btn-reveal-answer` | Reveal Answer | جواب دیکھیں | उत्तर देखें | Forfeit modal trigger |
| `btn-share-whatsapp` | Share on WhatsApp | واٹس ایپ پر شیئر کریں | व्हाट्सएप पर शेयर करें | Result celebration action |
| `btn-connect-google` | Sign in with Google | گوگل سے لاگ ان کریں | गूगल से साइन इन करें | Optional cloud backup |
| `btn-sign-out` | Sign out | لاگ آؤٹ | साइन आउट | Disconnect from device |
| `btn-how-to-play` | How to Play | کھیلنے کا طریقہ | कैसे खेलें | Drawer navigation link |
| `btn-install-app` | Install App | ایپ انسٹال کریں | ऐप इंस्टॉल करें | Contextual PWA prompt |

---

## 3. Hint Tier Labels

Hints unlock progressively with each incorrect guess:

1. **Hint 1: Debut & Career Era**  
   *(اردو: پہلا اشارہ: کیریئر کا آغاز اور دور • हिन्दी: संकेत 1: पदार्पण और युग)*
2. **Hint 2: Career Milestones & Averages**  
   *(اردو: دوسرا اشارہ: اہم سنگِ میل اور اوسط • हिन्दी: संकेत 2: मील के पत्थर और औसत)*
3. **Hint 3: Domestic & Franchise Teams**  
   *(اردو: تیسرا اشارہ: ڈومیسٹک اور فرنچائز ٹیمیں • हिन्दी: संकेत 3: घरेलू और फ्रेंचाइजी टीमें)*
4. **Hint 4: Signature Records & World Cups**  
   *(اردو: چوتھا اشارہ: عالمی ریکارڈز اور یادگار لمحات • हिन्दी: संकेत 4: प्रमुख रिकॉर्ड और विश्व कप)*
5. **Hint 5: Nicknames & Famous Trivia**  
   *(اردو: پانچواں اشارہ: عرفیت اور دلچسپ معلومات • हिन्दी: संकेत 5: उपनाम और रोचक तथ्य)*
