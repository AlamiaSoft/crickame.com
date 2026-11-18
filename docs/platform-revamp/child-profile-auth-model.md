# Parent/Guardian and Child-Profile Authorization Model (P6-08)

**Version:** 1.0.0  
**Phase:** P6 — Identity, Player Profile, and Account Security  
**Status:** RATIFIED  
**Governing Specs:** [`specs/001-platform-vision-and-shell/spec.md`](../specs/001-platform-vision-and-shell/spec.md), [`specs/003-player-identity-and-progression/spec.md`](../specs/003-player-identity-and-progression/spec.md)  

---

## 1. Child Safety Principles (COPPA & GDPR-K Compliance)

GamePad includes a dedicated Kids category catering to age bands `4-6`, `7-9`, and `10-12`. To maintain uncompromising child safety:
1. **Subordinate Child Accounts:** Child profiles (`chd_...`) cannot exist independently. They must be linked to an authenticated adult guardian account (`guardianPlayerId`).
2. **Zero Commercial Solicitation:** Child profiles have no wallet, cannot make purchases, cannot view store promotions, and cannot participate in financial reward settlement.
3. **Communication Air-Gap:** Voice notes, media uploads, and open multiplayer chat are physically unmounted and edge-blocked for all child profile sessions.
4. **Zero Persistent PII:** Child profiles only store a friendly display name (e.g. "Space Explorer"), chosen avatar key, and age band. No birthdates, real names, phone numbers, or emails are requested or stored.

---

## 2. Authorization & Session Token Model

```mermaid
sequenceDiagram
    autonumber
    actor Guardian as Adult Guardian
    participant Web as GamePad Web Shell
    participant Edge as Edge API Gateway
    participant D1 as D1 Database

    Guardian->>Web: Opens Guardian Settings (Enter PIN)
    Guardian->>Web: Create Child Profile ("Little Panda", Age 6)
    Web->>Edge: POST /api/guardian/children (Bearer GuardianJWT)
    Edge->>D1: INSERT INTO child_profiles (id, guardian_id, display_name, age_band)
    D1-->>Edge: OK
    Edge-->>Web: ChildProfileDTO (chd_01HXYZ)
    
    Guardian->>Web: Switch to Child Mode
    Web->>Edge: POST /api/session/switch-profile { profileId: 'chd_01HXYZ' }
    Edge-->>Web: ScopedChildToken (role: 'child', voice: false, wallet: false)
    Web->>Web: Mounts Kids Category Shell (Zero chat/voice UI)
```

---

## 3. Screen Time & Bedtime Limits

Guardians may configure a daily playtime limit (e.g. 45 minutes) and bedtime cutoffs.
When the quota expires:
1. Ongoing moves/levels can finish gracefully.
2. The UI transitions to a gentle "Bedtime / Good Job!" celebration screen.
3. Starting new multiplayer rooms or daily challenges is disabled until the next UTC day or guardian PIN override.
