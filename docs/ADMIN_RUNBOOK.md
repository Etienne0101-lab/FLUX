# FLUX — Admin Runbook

For FLUX Admin-role operators. Policies referenced here live in
`COMPLIANCE.md`; this runbook is the *how*, with queues, steps, and SLAs.
Escrow in V1 is **sandbox** — every money word below means sandbox ledger
units until a real processor is contracted (`COMPLIANCE.md §6`).

## 0. Ground rules

- Every admin action is audit-logged (actor, action, target, reason).
  If an action isn't in the audit log UI, don't do it another way.
- Never view safety location, verification documents, or incident
  attachments without an active case (queue item, dispute, or safety
  event). Curiosity access is a dismissible policy breach.
- Two-person rule: permanent bans of verified venues, FPR record voids,
  and takedown refusals require a second admin's approval.
- Write case notes like the dancer/venue will read them — on appeal, they
  may.

## 1. Queue overview

| Queue | Contents | SLA | § |
|---|---|---|---|
| Moderation — Reports | Reported gigs, profiles, media | Triage 24h; action 72h (aligns with takedown SLA) | §2 |
| Moderation — Verification | Venue/producer document review | 3 business days | §2.3 |
| Signals — Review | Signals scoring 0.60–0.85, T4 submissions, provisional venues | 48h | §3 |
| Signals — Takedowns | Takedown requests (all content) | Ack 24h; action **72h**; fast lane ≤ 4h | §3.4 |
| Safety — Active | Overdue check-ins, panic events, incident reports | Panic/overdue: immediate during coverage hours | §6 |
| Disputes | Booking/escrow disputes | Ack 24h; resolution target 7 days | §4 |
| Incidents (platform) | Outages, security, data issues | Per severity, §5 | §5 |

Coverage hours and the on-call rota are operational facts to be filled in
by the operating team before launch — this runbook does not invent them.
Panic/overdue alerting must not be enabled for users until coverage exists
to receive it; an unmonitored panic button is worse than none.

## 2. Moderation queues

### 2.1 Reported content — triage

1. Open the report; the item is shown with reporter category (not reporter
   identity, unless the reporter consented to sharing it).
2. Classify: `spam` · `impersonation` · `stolen_media` · `false_venue` ·
   `prohibited_content` (minor-suspected / NCII / doxxing → **fast lane,
   hide immediately, §2.2**) · `harassment` · `scam_payment` (off-platform
   payment demands) · `other`.
3. Act: `dismiss` (note required) · `hide_pending` · `remove` ·
   `warn_account` · `suspend_account` · `ban_account` (two-person rule
   for verified venues).
4. Notify the reporter of the outcome category (not internal notes).

### 2.2 Fast lane (hide first, review second)

Triggers: apparent minor, non-consensual intimate imagery, home address /
personal phone published, credible imminent-safety claim.
Steps: hide item → suspend posting ability of the uploader pending review
→ senior admin review within 4 hours → remove or restore with note →
if a minor may be involved, follow the legal escalation path in the
internal compliance contacts (do not attempt to investigate identity/age
beyond the content and account record).

### 2.3 Verification review (venues / producers)

- Check submitted documents are present, legible, and match the account
  name/address. FLUX verification = documents checked, **not** legality
  certified (`COMPLIANCE.md §7`) — never write "confirmed licensed" in a
  case note unless a licence document was actually submitted and checked,
  and even then record it as "licence document provided, exp. <date>".
- Outcomes: `verify`, `request_more` (say exactly what's missing),
  `reject` (reason required; appeal route in the message).
- Re-check on: address change, ownership change report, 12-month expiry.

## 3. Signal operations

### 3.1 Review queue (0.60–0.85 confidence)

For each Signal: check extracted fields against the source link —
venue identity, date, borough. Then:

- **Approve** → publishes labelled *Unverified Signal* (approval raises
  publication status, never the "verified" status — Signals are never
  verified).
- **Edit & approve** → correct fields; the edit is logged and the card
  shows "details corrected by FLUX review" only if a factual field changed.
- **Reject** → pick a reason: `not_a_gig`, `stale_date`, `private_content`
  (T4 DM screenshot — also warn the submitter), `pii_present` (redaction
  failed — escalate as a pipeline bug, §3.3), `duplicate`, `source_removed`.

### 3.2 Source Registry ops

- New source: verify legal basis paperwork, robots.txt (T3), rate cap;
  create entry as `suspended`, enable after a second admin checks it
  (two-person rule for T3 sources).
- Weekly: review auto-suspensions (robots change, 403/429 blocks),
  takedown counts per source (3 in 90 days → suspend, `COMPLIANCE.md §4.5`),
  and sources with zero yield in 60 days (retire or note why kept).
- A source asking to be removed: set `removed`, stop ingestion the same
  day, withdraw its published Signals unless the agreement says otherwise.

### 3.3 Extraction quality

- Sample 10 published Signals/day (or all, at low volume): field accuracy
  for venue/date/borough. Target ≥ 95% on approved-queue items.
- Any `pii_present` rejection = file a pipeline issue the same day; check
  whether other Signals from the same source/tier leaked the same PII
  pattern and redact/remove them proactively.
- Gazetteer gaps (new venue names/aliases) go to the gazetteer list — the
  deterministic extractor is the live one; the LLM seam is not in
  production use (`VALIDATION.md`).

### 3.4 Takedowns

Follow `COMPLIANCE.md §4` exactly. In the queue: start the 72h clock from
the receipt timestamp shown on the item — do not restart it by reassigning.
Fast-lane items are already hidden on intake if the intake category
matches §2.2; confirm the hide, don't assume it.

## 4. Dispute handling (bookings & sandbox escrow)

Dispute states mirror the booking machine: a booking in `DISPUTED` freezes
the sandbox escrow (`fund` stays held; no release/refund without a
resolution action).

1. **Acknowledge within 24h** to both parties, with the case id and what
   happens next.
2. **Gather:** booking record, gig terms as posted at booking time
   (snapshot — later gig edits don't change the disputed terms), check-in
   record, in-app messages for the booking. Off-platform claims ("they
   texted me…") are noted as party statements, not evidence FLUX can verify.
3. **Common cases:**
   - *Dancer no-show / late:* check-in data decides most cases; if no
     check-in exists and venue confirms absence → sandbox refund to venue,
     reliability event on dancer record (factual, appealable).
   - *Venue cancelled / gig materially changed on arrival* (pay, hours,
     duties differ from the post): dancer's incident report + gig snapshot
     → sandbox release to dancer per the cancellation terms shown at
     booking; venue warned / repeat → verification review.
   - *Pay dispute (amount):* gig snapshot pay terms govern. FLUX decides
     the *sandbox ledger* outcome only and states plainly that real-world
     payment between the parties is outside FLUX in V1.
   - *Safety-related dispute:* route any safety element to §6 first;
     the money outcome waits for the safety review.
4. **Resolve within 7 days target:** outcome + short factual rationale to
   both parties; either party may appeal once within 14 days (second
   admin decides appeals).
5. Never promise a real-money outcome; never use the words "guaranteed"
   or "held in escrow" about sandbox funds (`COMPLIANCE.md §6`).

## 5. Platform incidents

| Severity | Examples | First response | Updates |
|---|---|---|---|
| SEV1 | Data breach suspected; safety data exposed; platform down; sandbox ledger corruption | 30 min: contain (disable affected feature/source), page tech lead + compliance contact | Every 2h until resolved |
| SEV2 | Fanout down (gigs not delivering in real time); signal pipeline stuck; login failures | 2h: triage, fall back to polling feed (`GET /gigs?since=`) — realtime is an enhancement, the feed must still work | Every business day |
| SEV3 | Single-source ingestion failure; non-critical UI/report bug | Next business day | On resolution |

Post-incident: blameless note within 5 business days (timeline, impact,
fix, prevention), filed with the audit log. For any suspected personal-data
breach, the compliance contact owns the legal notification clock — admins
preserve evidence and do not delete logs.

Kill switches (know where they are before you need them): per-source
ingestion disable (Registry), signal auto-publish disable (forces all to
review), gig posting disable, sandbox escrow freeze, WS gateway drain.

## 6. Safety operations

- **Overdue check-in:** app prompt to dancer first (they may just have
  forgotten to close it). If no response in the escalation window and
  coverage is active: contact the dancer via their chosen channel, then
  their trusted contacts per the dancer's own escalation settings. Admins
  follow the dancer's settings — do not improvise disclosures.
- **Panic event:** treat as real until the dancer confirms otherwise.
  Contact dancer → trusted contacts per settings → if the dancer requests
  emergency services or cannot be reached and the event data indicates
  immediate danger, escalate per the internal emergency contacts sheet.
  Document times and actions contemporaneously.
- **Incident reports:** acknowledge within 24h; categorise (venue conduct,
  payment, harassment, safety); link to disputes (§4) or moderation (§2)
  as needed; the reporter chooses whether their identity is shared —
  default is **not shared**.
- After any safety event: offer the dancer the report/export of their own
  event record; restrict case access to the admins who worked it.

## 7. Daily / weekly checklist

Daily: fast-lane queue empty · panic/overdue queue clear · takedown clock
check (nothing > 48h unactioned) · signal review queue < 48h oldest item.
Weekly: Source Registry review (§3.2) · extraction sample audit (§3.3) ·
dispute ageing (nothing > 7 days without an update) · audit-log spot check
(admin access to safety/verification data all case-linked).
Monthly: takedown SLA report (`COMPLIANCE.md §4.6`) · sandbox ledger
reconciliation (ledger sums to zero per booking; discrepancies = SEV2).
