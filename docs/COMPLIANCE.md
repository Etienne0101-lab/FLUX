# FLUX — Compliance, Source Legality, Privacy, and Hard Limits

> **Compliance disclaimer (read first).** FLUX is software, not a law firm,
> regulator, licensing body, or safety inspector. **FLUX does not certify
> the legality** of any gig, venue, producer, booking, payment arrangement,
> or Signal listed, imported, or discovered through the platform. Listing
> on FLUX — including a "verified" platform badge, which means only that
> FLUX checked the documents stated in the app — is not a representation
> that a venue is licensed, that an engagement complies with labour, tax,
> immigration, liquor, cabaret/entertainment, or local NYC law, or that a
> workplace is safe. Dancers, venues, and producers remain responsible for
> their own legal compliance and due diligence. This document describes
> FLUX's internal policies and engineering limits; it is not legal advice.

## 1. Scope

This document governs: External Signal Ingestion (T1–T5), the Source
Registry, takedowns, privacy/PII handling, escrow, and content limits.
Product copy in the app must not contradict this document; where app copy
and this document differ, this document wins until both are corrected.

## 2. Signals are unverified — always

- Every Signal is labelled **"Unverified Signal"** in every surface
  (card, detail, share/export if any), with source tier and a link to the
  source.
- Signals are **leads**, not gigs, offers, or bookings. FLUX does not
  represent that a Signalled engagement exists, is still open, pays the
  stated amount, or is lawful.
- A Signal can only become a bookable Gig through the normal gig-posting
  flow by a venue/producer account — never automatically.

## 3. Source Registry

The Source Registry is the allow-list of external sources for T1/T2/T3/T5
ingestion. **No source is ingested from until it has a Registry entry.**
T4 (dancer screenshots) is user-submitted and does not need a Registry
entry, but the submission flow enforces §5.

Each Registry entry records:

| Field | Example / notes |
|---|---|
| `source_id`, name, base URL / feed URL | Exact origin; wildcards not permitted for T3 |
| Tier | T1 / T2 / T3 / T5 |
| Legal basis | `api_terms` (T1, + agreement date), `written_authorisation` (T2, + who authorised and when), `public_page` (T3), `partner_agreement` (T5) |
| `robots_txt` status (T3) | Checked at registration and weekly; a source whose robots.txt disallows the path is auto-suspended |
| Rate limit | Max requests/hour FLUX will make — set at or below anything the source publishes |
| Data retained | Which fields FLUX extracts; raw-retention days (default 30) |
| Owner / reviewer | FLUX staff member who approved the entry |
| Status | `active` / `suspended` / `removed` + reason |

Registry changes are admin actions, audit-logged, and reviewed in the
weekly signal-ops review (`ADMIN_RUNBOOK.md §3`).

### 3.1 Source legal notes

- **T1 (official APIs):** use is bounded by the provider's API terms.
  If the terms prohibit storing, republishing, or commercial use of the
  data, the source is not registered — or is registered for metadata/link
  only. API keys are FLUX's own; no key sharing, no use of a user's
  personal account credentials to access an API.
- **T2 (venue-authorised):** authorisation must come from someone with
  authority over the venue's calendar/content, recorded with name, role,
  and date. Verbal authorisation is logged as provisional and expires in
  30 days unless confirmed in writing (email suffices).
- **T3 (polite public web):** public accessibility is necessary but not
  sufficient — see the hard limits in §5. FLUX honours `robots.txt`,
  crawl-delay, and published terms that prohibit automated access; a
  terms prohibition overrides "the page is public".
- **T5 (partner feeds):** governed by the partner agreement; on agreement
  termination, ingestion stops and retained partner data is handled per
  the agreement (default: published Signals withdrawn, raw purged).
- **Copyright:** FLUX stores and displays **excerpt + link only** (§5.4).
  Source text is never republished in full; images from sources are not
  copied — FLUX links to the source. Extracted *facts* (venue name, date,
  borough) are structured data, displayed as FLUX's own Signal card.

## 4. Takedown policy — 72-hour SLA

Who can request: a venue, a dancer, a rights holder, a source operator, or
any person depicted/named in a Signal or profile.

Channels: in-app "Report / Request removal" on every Signal, gig, and
profile; plus the published takedown email/contact in the app. No account
is required to file a takedown about your own data/content.

Policy:

1. **Acknowledge within 24 hours** (automated receipt + human review queue
   entry).
2. **Decide and act within 72 hours** of receipt — the SLA clock starts at
   receipt, not at review. "Act" means: remove, or (only where the content
   is plainly lawful FLUX-native content, e.g. a factual booking record)
   reply with the reason for refusal and the appeal route.
3. **Fast lane (target ≤ 4 hours, still inside the 72h SLA):** content
   involving a minor or apparent minor, non-consensual intimate imagery,
   doxxing (home address, personal phone), or an imminent-safety claim.
   Fast-lane items are hidden immediately pending review, not left up
   while reviewed.
4. Removal removes the published item and its search/feed presence;
   audit/raw copies are retained only as required for abuse/legal records,
   access-restricted, and purged on the raw-retention schedule (default
   30 days) unless a legal hold applies.
5. Repeat-source rule: a T3/T5 source generating 3 upheld takedowns in
   90 days is suspended in the Registry pending review.
6. SLA compliance is reported monthly in admin metrics (requests,
   median time-to-action, % within 72h, fast-lane count).

The same 72-hour SLA applies to gig posts and profiles reported for
impersonation, stolen media, or false venue claims.

## 5. Hard limits — engineering-enforced, not guidelines

These are implemented as code/config constraints, not staff discretion:

### 5.1 No authentication-wall bypass
FLUX never accesses content behind a login, paywall, follow-gate, or
access control it is not itself authorised for. No credential sharing, no
using a dancer's social account/session to fetch content, no cookie or
token reuse, no CAPTCHA-solving services, no rotating proxies to evade
blocks. If a source starts requiring auth, ingestion from it stops until
it is re-registered as T1/T2 with a proper basis.

### 5.2 No private DM / message scraping
FLUX never ingests direct messages, group chats, close-friends content,
or any non-public communication — from any tier, including T4: the
screenshot flow warns submitters not to upload private conversations and
the review queue rejects screenshots whose content is a private DM thread
rather than a public post/flyer.

### 5.3 PII redaction
- Extraction targets event facts (venue, date, borough, styles, pay band).
  Personal phone numbers, personal emails, home addresses, and personal
  social handles of private individuals are **redacted at extraction**:
  detected by pattern + gazetteer rules, replaced with `[redacted]`, and
  not stored in the Signal record (raw payloads containing them are kept
  only in the access-restricted raw store on the 30-day schedule).
- Public *business* contact routes a venue itself publishes for bookings
  (e.g. a venue's public booking email) may be shown as "contact via
  source" **as a link to the source page**, not copied into FLUX.
- Safety data (check-in/panic location, trusted contacts) is never used
  for signals, marketing, or reputation, and is access-logged.
- Logs: tokens, passwords, and precise location are redacted before write.

### 5.4 Excerpt + link only
Published Signals show a short excerpt (≤ 280 characters of source text),
the extracted facts, and a prominent link to the source. Full text, full
images, and video from a source are never republished by FLUX.

### 5.5 Robots, rate, and identification
T3 fetching honours `robots.txt`, identifies itself with an honest
user-agent string including a contact URL, respects per-source rate caps
in the Registry, and stops on 403/429 blocks rather than retrying around
them. A block is treated as a "no" until a human reviews it.

### 5.6 No age-ambiguous content
FLUX is an 18+ platform for performers. Accounts and gigs are 18+ only;
any content suggesting a minor is fast-lane removed (§4.3) and the account
suspended pending human review.

## 6. Escrow — SANDBOX disclaimer

> **ESCROW IN V1 IS A SANDBOX. NO REAL MONEY MOVES.**

- The V1 escrow module is an internal ledger simulation ("sandbox escrow"):
  `fund`, `release`, `refund`, and `dispute` operations move *test units*
  in FLUX's own database. No payment processor is integrated, no card is
  charged, no bank transfer occurs, and no funds are held by FLUX or any
  third party.
- UI and API responses must carry the sandbox state (`"escrow_mode":
  "sandbox"`) and the app shows a sandbox banner wherever escrow balances
  or actions appear. Sandbox balances have no cash value and are not
  redeemable, transferable, or a promise of future payment.
- Real escrow requires contracting a payment processor that accepts this
  business category ("high-risk processor"), completing its underwriting,
  and a legal review of money-transmission / escrow-agent licensing in
  New York. Until all three happen, FLUX must not describe any feature as
  "secure payments", "guaranteed payment", or "funds held in escrow" in
  user-facing copy — the honest wording is "sandbox escrow (simulation)".
- Dispute handling in `ADMIN_RUNBOOK.md §4` operates on the sandbox ledger
  in V1; its timelines are policy practice for the real flow, not a claim
  about real funds.

## 7. FLUX does not certify legality (restated for product use)

Approved short-form disclaimer for in-app use (Signal cards, gig detail,
venue profiles):

> "FLUX lists opportunities and signals as provided or discovered. FLUX
> does not certify that any venue, gig, or engagement is legal, licensed,
> or safe. Verify independently before accepting work."

Venue "verification" in FLUX means: the venue submitted the stated
documents and FLUX checked they were present and plausible. It does not
mean FLUX audited the venue, inspected the premises, or confirmed any
licence with any authority.

## 8. Privacy templates

The app ships template texts (maintained with this document; final legal
review required before a public launch — they are templates, not advice):

1. **Privacy Policy (template)** — covers: account data; profile data the
   dancer chooses to publish; booking data; safety data (check-ins, panic,
   trusted contacts — purpose-limited, never sold, never used for ads);
   signal-submission data; FPR import/export data; retention schedule
   (account data while account is active + 30 days after deletion request,
   raw signal payloads 30 days, audit log 12 months, safety-event records
   12 months); sharing (venues see applicant profiles for gigs they
   applied to; no data sale; processors listed by category); user rights
   (access, correction, export — including FPR export — deletion, with
   the safety/audit retention exceptions stated plainly).
2. **Terms of Service (template)** — 18+, account responsibility, gig/
   booking terms between dancer and venue (FLUX is the platform, not the
   employer or agent — stated explicitly), sandbox-escrow clause (§6),
   Signals-are-unverified clause (§2), prohibited conduct, takedown (§4).
3. **Dancer Safety Data Notice (template)** — short, plain-language notice
   shown at check-in/panic setup: what is collected, who sees it (trusted
   contacts the dancer names; admins only on an active safety event),
   how long it is kept, how to turn location sharing off.
4. **Signal Submission Attestation (template, T4)** — "I took/was given
   this screenshot, it shows a public post or flyer (not a private
   conversation), and I give FLUX permission to extract and publish the
   event facts with a link to the source."
5. **FPR Import Consent (template)** — "I obtained this export from the
   named platform for my own account and authorise FLUX to import it
   under the mapping in ADAPTERS.md."
6. **Venue Authorisation (template, T2)** — feed/scrape authorisation
   wording recorded in the Source Registry.

Deletion: an account-deletion request deletes or anonymises profile and
booking PII on the schedule above; published Signals sourced from public
pages are handled via §4 takedown if they contain the requester's PII.

## 9. Data-protection operating rules

- Collect the minimum: no precise home address for dancers (home base =
  neighbourhood/borough + radius point the dancer sets, jittered in any
  venue-facing surface — venues never see a dancer's home base).
- Encryption in transit everywhere; at rest via platform defaults;
  verification documents and incident attachments in the private bucket
  with per-object signed URLs (≤ 15 min expiry).
- Access: role-based, least-privilege; admin access to safety and
  verification data is individually audit-logged.
- Breach response: follow `ADMIN_RUNBOOK.md §5` (contain, assess,
  notify per applicable law's timelines — this document sets no shorter
  promise than the law requires).
