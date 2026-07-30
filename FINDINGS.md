# Findings — Donation Form

Findings are grouped by type. Each entry states where it lives, the impact on a member, and whether it should block release.

---

## 1. Blockers — must fix before release

### 1.1 Monthly donations are completely broken

**Where:** `templates/donate.html` line 26 vs `app.py` `_Payments.VALID_INTERVALS`

The radio button submits `value="month"`, but the payment provider only accepts `"one_time"` or `"monthly"`. Selecting Monthly raises an unhandled `ValueError`, which Flask returns as a `500`.

**Impact:** Every member who chooses monthly giving fails to donate. Because `donate.js` has no error handling (see 1.2), they see *nothing at all* — no error, no redirect, no feedback. The form simply appears not to respond.

**Blocker:** Yes. Recurring donations are the higher-value giving path and they are 100% broken.

---

### 1.2 No error handling in the frontend — failures are silent

**Where:** `static/donate.js` lines 17–27

There is no `try`/`catch` anywhere around the `fetch` call or `res.json()`. Two separate failure modes both result in an uncaught exception that halts execution before any user-facing feedback runs:

- **Network-level failure** (dropped connection, timeout, server overloaded) — `fetch()` throws `TypeError: Failed to fetch`
- **Unparseable response body** — `res.json()` throws a `SyntaxError`

**Impact:** The member fills in the form, clicks Donate, and nothing happens. No error message, no redirect, no indication the attempt failed. The brief states *"On any failure, members see a clear, recoverable error"* — this is the direct opposite. It is also the exact scenario the brief anticipates: *"resilient under the traffic spikes a live campaign creates."*

**Blocker:** Yes. Directly contradicts a stated requirement, and silent failure at a tipping-point moment means a lost donation with no recovery path.

---

### 1.3 Nothing about a donation is recorded or returned — no visibility for anyone

**Where:** `app.py` — `Charge` objects are constructed and immediately discarded; `/thanks` displays only an ID

A `Charge` is created holding the amount, currency, interval and email, the route returns `{id, status}`, and the object then goes out of scope. There is no database, no log, and no persistence layer of any kind. The response never echoes back what was actually recorded, and the confirmation page shows nothing but an opaque ID.

The docstring notes the `payments` object is a stand-in for a real provider, so the provider may hold its own record. But the application itself keeps nothing, and — more importantly for testing — nothing is ever returned that would let any caller confirm what was stored.

**Impact, for the organisation:** There is no way to answer basic operational questions. Was the correct amount charged? Was this a one-time gift or a recurring commitment? How many donations sit under one email address? Did a member get double-charged (see 1.7)? Did a one-time donation incorrectly rebill? None of these are answerable, which makes reconciliation, receipting, refunds and donor support impossible.

**Impact, for the member:** The confirmation reads *"Thank you. Donation id: ch_1043."* No amount, no currency, no frequency, no confirmation of whether they committed to a monthly gift or a single one. A member has no way to verify that what they intended is what happened.

**Testability impact:** This is the reason several findings below are undetectable by any test at any layer — truncated amounts (2.3), silently defaulted currency (3.3) and defaulted interval all pass through invisibly, because nothing in the response or the system reflects what was actually stored.

**Blocker:** Yes. The brief is silent on persistence, but a donation platform that cannot confirm what it charged, to whom, or how often is not releasable regardless of what the documentation specifies.

---

### 1.4 Reflected XSS on the thank-you page

**Where:** `app.py`

```python
@app.route("/thanks")
def thanks():
    return f"Thank you. Donation id: {request.args.get('id', 'unknown')}"
```

The `id` query parameter is interpolated directly into the response with no escaping. Because this returns a raw string rather than going through `render_template` (which auto-escapes via Jinja2), Flask serves it as `text/html` and the browser executes any markup it contains.

**Reproduction:** navigate directly to `/thanks?id=<script>alert(1)</script>` — the script executes.

**Impact:** Not reachable through the normal donation flow, since the app only ever puts server-generated IDs there. The attack vector is a crafted link — exactly the delivery mechanism the brief describes members already using: *"Members land on the donation form from campaign emails."* Members are conditioned to click Avaaz links from email, which makes a phishing link pointing at this endpoint unusually credible.

**Blocker:** Yes. One-line fix (`escape()` or render through a template), and the audience-conditioning risk is specific to this organisation.

*Flagged during code review with AI assistance; confirmed manually by navigating to a crafted URL and observing execution.*

---

### 1.5 No server-side email validation

**Where:** `app.py` — the entire email check is `if amount is None or not email`

The only validation is that the string is non-empty after stripping whitespace. There is no format check of any kind. `"invalid-email"` and `"!!"` are both accepted and produce successful donations.

The `type="email"` attribute in `donate.html` is the *only* thing preventing bad addresses, and it only applies to a well-behaved browser. Verified by intercepting the request in-flight and substituting `{"amount": "10.50", "currency": "eur", "email": "!!"}` — the donation succeeded with a `200`.

**Impact:** Donations are recorded against unreachable addresses. The member cannot be receipted, cannot be contacted, and the donation cannot be reconciled to a real person. Any non-browser client bypasses the check entirely. Compounded by 1.3 — with no stored record and no valid email, a donation becomes completely untraceable.

**Blocker:** Yes. A donation with no valid contact address is not a complete transaction.

---

### 1.6 Success is determined by status code alone — no response body validation

**Where:** `static/donate.js` lines 23–25

`res.ok` only checks the HTTP status is 2xx. The code then reads `data.id` and redirects, with no check that the response body actually contains what a successful donation should. If a `200` arrives without an `id`, the member is redirected to `/thanks?id=undefined`.

**Impact:** A member sees a confirmation page reading "Thank you. Donation id: undefined" for a donation that may not exist. There is no error state, no way for them to know something went wrong, and no path to retry.

**Blocker:** Yes. Falsely confirming a donation is worse than failing visibly.

---

### 1.7 Duplicate submissions are possible — members can be charged twice

**Where:** `static/donate.js` — no loading state anywhere; `templates/donate.html` — button is never disabled

Nothing disables the submit button or blocks a second submission while a request is in flight. Verified by test: two rapid clicks send two independent `POST /api/donations` requests, each creating a separate charge.

**Impact:** During the traffic spikes described in the brief, responses will be slow. A member who receives no feedback naturally clicks again — and is charged twice for one intended donation. Compounded by the total absence of a loading indicator, and by 1.3 — with nothing recorded, a double charge cannot even be detected after the fact.

**Blocker:** Yes. Double-charging donors is a trust and financial-reconciliation problem.

---

## 2. Bugs — real defects, non-blocking

### 2.1 No type validation on `amount` — server accepts and crashes on unexpected formats

**Where:** `app.py` line 69 — `amount = float(amount)` with no `try`/`except`

The endpoint documents `amount` as `integer` but performs no type check. Python's `float()` is far more permissive than the documented contract, and any value it *cannot* parse crashes the request.

**Silently accepted** (should arguably be rejected):

| Input | Parsed as |
|---|---|
| `"25"` (string, not integer) | `25.0` |
| `"1_000"` (underscore literal) | `1000.0` |
| `"5e2"` (scientific notation) | `500.0` |
| `"  25  "` (whitespace-padded) | `25.0` |
| `"+25"` (explicit sign) | `25.0` |

**Crashes with 500** (should be a clean `400`):

| Input | Failure |
|---|---|
| `"10,00"` (comma separator) | Unhandled `ValueError` |
| `"0o10"` (octal-prefixed string) | Unhandled `ValueError` |
| `"nan"` | Passes the range check (NaN comparisons are always false), then crashes at `int(nan * 100)` |

**Correctly rejected**, for contrast — the boundary of what the endpoint does handle:

| Input | Result |
|---|---|
| `null` | `400 missing_fields` — `dict.get()` returns `None` whether the key is absent or explicitly null, so both are caught by the same check |
| Key omitted entirely | `400 missing_fields` |
| `NaN` (bare JavaScript value) | `400 missing_fields` — `JSON.stringify` serialises `NaN` to `null` before it ever leaves the client, so this never reaches the server as NaN |

**Impact:** Malformed input from any non-browser client either produces a wrong-value donation or takes the request down with a server error. Note `"1,000"` — a plausible thing for a human to type — crashes, while `"1_000"` silently succeeds. The missing-value cases are handled correctly; it is specifically the type and format of a *present* value that is never checked.

**Blocker:** No, but should be fixed in the first follow-up. Single root cause: no type validation and no exception handling around the conversion.

---

### 2.2 Invalid `interval` returns 500 instead of 400

**Where:** `app.py` — the route never validates `interval`; only `_Payments.create_charge` does, by raising

Sending `interval: "yearly"` (or any unrecognised value, including a number) bypasses the route's validation entirely and raises inside the payment provider, surfacing as an unhandled `500`.

**Impact:** A client-input error is reported as a server failure. This pollutes error monitoring (5xx should mean "we broke"), and returns no structured error code, unlike the three documented validation failures.

**Blocker:** No — but note this is the *same* root cause as 1.1, so fixing the monthly typo without adding route-level interval validation leaves the crash path open.

---

### 2.3 Fractional currency is silently truncated

**Where:** `app.py` line 76 — `amount_minor = int(amount * 100)`

`int()` truncates rather than rounds. `25.999` becomes `2599` minor units (€25.99), not `2600`. `25.50634` becomes `2550`.

**Impact:** The amount charged can differ from the amount submitted, with no error raised. Per 1.3, there is no way for the caller — or for the organisation — to detect that it happened.

**Blocker:** No, but it is a money-handling defect and should be prioritised accordingly.

---

### 2.4 Errors give the member no indication of which field failed

**Where:** `static/donate.js` lines 3–7, and `templates/donate.html`

```js
el.textContent = `Something went wrong (${code}). Please try again.`;
```

A member entering €1 sees: *"Something went wrong (amount_out_of_range). Please try again."*

Two problems compound here. First, the message exposes a raw internal error code rather than telling the member what to change. Second — and more significant — the error appears only as a single banner beneath the form. Nothing marks the input that actually failed: no red border, no colour change, no focus moved to the field, no inline message beside it. Standard form behaviour is to draw the eye directly to the field that needs fixing; here the member is told something went wrong and left to work out which of the four inputs caused it.

Neither `#amount` nor `#email` carries a `required` attribute either, so an empty field is not caught inline before submission — it round-trips to the server and comes back as the same undifferentiated banner.

**Impact:** The brief requires *"a clear, recoverable error"* and that members *"never lose the details they have already entered."* The values are preserved, but recovery still depends on the member guessing which field is wrong. At a tipping-point moment, that friction is exactly what the brief warns against.

**Blocker:** No, but it is a direct miss against a stated brief requirement and cheap to fix.

---

## 3. Contradictions between the brief, the API reference, and the code

These are cases where the three sources disagree. In each, at least one document is wrong and needs correcting regardless of which behaviour is chosen.

### 3.1 Minimum donation amount: 2 vs 5

| Source | Says |
|---|---|
| Brief | *"The minimum donation is 2 EUR, USD or GBP. We keep the floor low so giving stays accessible to members in every economy."* |
| Code | `MIN_AMOUNT = 5` |
| API reference | Silent — only names the `amount_out_of_range` code |

**Impact:** Members donating 2–4 units are rejected. The brief does not simply state the number, it gives the reasoning behind it — keeping the floor low so giving stays accessible to members in every economy. That is a deliberate, mission-level product decision, which makes the brief the source of truth here and the code wrong.

**Blocker:** Yes. Members in lower-income economies are exactly the group this floor was set for, and they are currently blocked from giving at all.

---

### 3.2 Amount units: whole units vs minor units

| Source | Says |
|---|---|
| Brief | *"Members enter an amount in whole currency units... they type 25 for twenty five euros, not 2500."* |
| API reference | `amount \| integer \| Amount in minor units (cents). Example: 2500 for €25.00` |
| Code | Treats input as whole units, converts via `int(amount * 100)` |

**Impact:** The brief and the code agree; the API reference directly contradicts both. Any integrator building against the documentation would send `2500` intending €25.00 and produce a **€2,500 charge** — a 100x error on a real donation.

**Blocker:** Yes for the documentation. The code is correct; `api-reference.md` must be fixed before any third party integrates against it.

---

### 3.3 `currency` documented as required, implemented as optional

| Source | Says |
|---|---|
| API reference | `currency \| string \| Required: yes` |
| Code | `data.get("currency", "EUR")` — silently defaults |

**Impact:** A request omitting `currency` entirely succeeds and is charged in EUR. For a member in the US or UK, a silently wrong currency is a material error — and per 1.3, one that leaves no trace. The code applies the same treatment given to `interval`, which *is* documented as optional with a default, suggesting this is an oversight rather than intent.

**Blocker:** Yes if a non-browser client can reach this endpoint. The UI always sends a currency, so the browser path is unaffected.

---

### 3.4 Decimal amounts: forbidden in the UI, accepted by the API

| Source | Says |
|---|---|
| `donate.html` | `<input id="amount" type="number" step="1">` — whole numbers only |
| API reference | `integer` — no decimals |
| Code | `float()` + `× 100` conversion — actively supports cents, at unlimited precision |

**Impact:** The UI blocks `25.50` while the API accepts `25.999`. The code contains deliberate minor-unit conversion logic, which suggests decimals *were* intended at some point. See 4.2 — this needs a product decision, not just a code fix.

---

## 4. Unspecified — needs PM or engineering input

In normal circumstances I would raise these before writing tests, since in each case there is no documented correct behaviour to assert against. For this exercise I have written the coverage anyway, asserting the behaviour I believe is intended and marking my assumption in a comment on each test — several of these findings surfaced precisely because I did. The tests below are in place; answers to these questions would change which assertions are correct, not require new tests to be written.

### 4.1 Amount field is pre-filled with `25`

`templates/donate.html` sets `value="25"` on the amount input. The brief describes members entering an amount but never mentions a default or suggested value.

**Question:** Is this a deliberate suggested donation amount, or leftover scaffolding? It affects the stated success metric — *"completion rate above 92 percent for members who begin entering an amount"* — because a pre-filled field changes what "begin entering an amount" means.

---

### 4.2 What decimal precision should be accepted?

EUR, USD and GBP all subdivide into 100 minor units, so 2 decimal places is the natural limit. Currently the API accepts unlimited precision and silently truncates.

**Question:** Should the API reject more than 2 decimal places, round to the nearest minor unit, or reject decimals entirely to match the UI's `step="1"`? All three are defensible; none is documented.

---

### 4.3 The success metric is not currently measurable

The brief targets *"completion rate above 92 percent for members who begin entering an amount."* Nothing in the application instruments this — there is no analytics, no event tracking, and no funnel measurement.

**Question:** How is this metric intended to be captured? Without instrumentation, the primary success criterion for this work cannot be evaluated at all.

---

### 4.4 Which document is authoritative when they disagree?

Section 3 lists four cases where the brief, the API reference and the code contradict each other. Test expectations depend entirely on which source is treated as canonical.

**Question:** Is the brief the source of truth for behaviour, with the API reference treated as documentation that follows it? I have assumed so throughout — most visibly in 3.1, where I have treated the code as wrong and the brief as correct — but this needs confirming rather than assuming.

---

## Priority and triage

### Suggested fix order

**First — donations currently being lost or misrecorded**

1. **Frontend error handling (1.2)** — every other failure mode is currently invisible to the member; fixing this makes all subsequent bugs *observable*, which is why it comes first.
2. **Monthly interval typo (1.1)** — one-character fix, restores a completely broken giving path.
3. **Minimum amount lowered to 2 (3.1)** — one-line fix, unblocks the members the brief explicitly set this floor for.
4. **Duplicate submission guard (1.7)** — prevents double-charging.
5. **Response body validation (1.6)** — stops false confirmations reaching the member.
6. **Donation persistence and confirmation detail (1.3)** — by far the largest piece of work here, and the one needing a design decision rather than a patch, so it should start in parallel with the items above rather than queue behind them. Until it lands, several fixes below cannot be verified as working.

**Second — trust and traceability**

7. **XSS escaping on `/thanks` (1.4)** — one-line fix, disproportionate risk given the email-driven traffic pattern.
8. **Server-side email validation (1.5)** — donations are currently recorded against unreachable addresses.

**Third — validation and documentation correctness**

9. **Route-level `interval` validation returning 400 (2.2)** — same root cause as 1.1; fixing the typo alone leaves the crash path open.
10. **Amount type validation and exception handling (2.1)** — stops malformed input either crashing the server or silently succeeding.
11. **`currency` required check (3.3)** — aligns the code with its own documentation.
12. **Correct the units error in `api-reference.md` (3.2)** — before any third party integrates against it.

**Fourth — member experience**

13. **Field-level error indication and human-readable messages (2.4)** — mark the failing input, drop the raw error codes, add `required` attributes.
14. **Loading state on submit** — pairs with 1.7; the guard prevents the double charge, the indicator prevents the second click.
15. **Decimal truncation (2.3)** — pending the precision decision in 4.2.

The ordering is deliberate: error handling first because it makes everything else visible, then anything that costs money or trust, then correctness, then polish.

---

## Use of AI tools

I used Claude and GitHub Copilot throughout. Copilot for editor autocomplete, mostly repetitive test scaffolding. Claude for:

- **Playwright patterns I had not used** — `page.route()`, `page.on('pageerror')`, and `evaluate()` to read an input's `validity` state, since native validation tooltips render outside the page and cannot be asserted on directly.
- **How values behave across the stack** — Python's `float()` accepting underscore literals, scientific notation and padded whitespace prompted most of the amount coverage in 2.1; the same thread explained why a bare `NaN` reaches the server as `null`.
- **A second pass over the code** — the XSS in 1.4 came from that review rather than my own reading. I reproduced it manually before including it.
- **Debugging tests that behaved unexpectedly** — for example an unreadable response body after navigation, and `toHaveValues` only applying to multi-selects.
- **Writing this document** from my findings, reproductions and open questions. The judgement calls are mine: blocker severity, treating the brief as source of truth over the code, and the fix order.

Every finding here was reproduced and verified by me directly. I am happy to walk through any of them, or the reasoning behind the test structure, in a follow-up conversation.
