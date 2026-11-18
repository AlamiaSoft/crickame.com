# GamePad Platform Revamp — Voice Messaging & Live Audio Architecture

**Governing DAG Task:** P2-10  
**Status:** Validated Architecture  
**Governing ADRs:** [GP-ADR-010 (Voice Messages)](file:///e:/Alamia/crickame.com/docs/platform-revamp/architecture-decisions.md#gp-adr-010--voice-messages) & [GP-ADR-011 (Live Voice Deferred)](file:///e:/Alamia/crickame.com/docs/platform-revamp/architecture-decisions.md#gp-adr-011--live-voice-deferred)  

---

## 1. Executive Summary

This specification establishes the asynchronous voice messaging pipeline using browser `MediaRecorder` and Cloudflare R2 object storage. It also details the technical prerequisites, trade-offs, and decision criteria for the deferred real-time live voice capability (GP-ADR-011).

---

## 2. Asynchronous Voice Messages (GP-ADR-010)

### 2.1 Audio Capture & Client Packaging
- **API:** Browser native `navigator.mediaDevices.getUserMedia({ audio: true })` and `MediaRecorder`.
- **MIME Types & Fallbacks:**
  - Primary (Chromium, Firefox, Android): `audio/webm;codecs=opus`.
  - Fallback (iOS Safari): `audio/mp4` or `audio/aac`.
- **Constraints & Guardrails:**
  - **Max Duration:** Hard 10-second ceiling per voice note.
  - **Rate Limiting:** Maximum 2 voice notes per player per 60 seconds.
  - **Size Limit:** Max payload size capped at 150 KiB.

### 2.2 Storage & Delivery Pipeline (Cloudflare R2)
1. **Presigned Upload Request:**
   - Client requests upload slot: `POST /api/rooms/:id/voice/presign`.
   - Worker verifies player seat, generates presigned PUT URL for R2 key: `voice/{roomId}/{matchId}/{eventId}.webm`.
2. **Direct Edge Upload:**
   - Client uploads raw audio blob directly to Cloudflare R2 via the presigned URL with `Content-Type` validation.
3. **Room Broadcast:**
   - Client emits `voice_message_ready` event over the room WebSocket with duration and audio URL.
   - Opponents receive an animated audio bubble above the speaker's avatar with 1-tap playback.
4. **Data Retention & Privacy Invariant:**
   - Cloudflare R2 bucket lifecycle rule automatically purges voice objects after **7 calendar days**.
   - Voice messaging is strictly disabled in `/kids` mode.

---

## 3. Real-Time Live Voice Evaluation (GP-ADR-011 — Deferred)

### 3.1 Why Live Voice is Deferred
Full-duplex real-time WebRTC audio requires specialized selective forwarding units (SFUs), regional edge routing, background echo cancellation, and active audio stream moderation. Adopting an unvetted provider at foundation stage introduces unnecessary operational complexity.

### 3.2 Evaluation Matrix for Future Phase Selection
When live voice requirements are prioritized, candidate solutions will be evaluated against:
1. **Cloudflare Calls (WebRTC SFU):** Native integration with Cloudflare network; no separate backend required.
2. **Daily.co / LiveKit Cloud:** Managed WebRTC infrastructure with built-in voice activity detection (VAD) and noise suppression.
3. **Self-Hosted LiveKit on Fly.io / Kubernetes:** Maximum cost control at scale, but requires operational maintenance.
