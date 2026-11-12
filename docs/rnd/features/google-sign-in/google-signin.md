# Google Sign-In

Google Sign-In is the cleanest solution for reliable cross-device identity and recovery. But I would not make it compulsory at first launch.

Here's why:

### Recommended approach: Anonymous first, Google Sign-In when needed

1. First visit: Player starts immediately with an anonymous account. No registration barrier.
2. During gameplay: Their player ID, progress and scores are stored server-side.
3. Account linking: Prompt them to connect Google when they want to preserve their progress across devices.
4. Returning player: Sign in with Google on another device and retrieve their existing account, streak, history and leaderboard identity.

### Important technical requirement

Don't simply replace the anonymous ID with a Google ID.

Implement account linking:

- Anonymous player ID remains the internal player identity.
- Google OAuth provides a verified external identity.
- Store a unique Google subject (`sub`) mapped to the existing player ID.
- Preserve all historical scores, streaks, duels and achievements.
- Handle duplicate Google accounts and account-linking conflicts safely.

### My recommendation for CrickIQ



Recommended

&#x20;Anonymous-first + optional Google Sign-In.



Make sign-in necessary only when a player wants cross-device recovery or access to account-dependent functionality.

Don't sacrifice the frictionless first game to solve an identity problem that can be handled after the player has experienced the product.