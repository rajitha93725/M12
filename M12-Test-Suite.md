# M12 Digital: End-to-End Test Suite & Execution Report

| Item | Detail |
|---|---|
| Application | 2012 Mahindians (M12) website, member portal and admin workspace |
| Environment | `https://test.2012mahindians.org` (public site, `/portal` member portal, `/admin/dashboard` admin) |
| Payment gateway | PAYable IPG **sandbox** (MPGS hosted fields + ACS 3-D Secure emulator) |
| Execution date | 15 Nov 2026 (baseline) · re-run 2 Dec 2026 on `test.` and `www.` (see §2.1) |
| Execution method | Scripted browser runs (Playwright + Chromium, headless) against the live test site, verified from every viewer's side |
| Focus | How **admin actions show up for Standard and Premium members** (and anonymous visitors), plus payment flows |
| Out of scope (by request) | QR scanning / gate check-in, creating new user roles |

---

## 1. Test Accounts & Test Data

### 1.1 Accounts (pre-defined roles only)

| Alias | Account | Role / Tier at start | Role / Tier at end |
|---|---|---|---|
| **ADMIN** | garliccollective1@gmail.com | SUPER ADMIN | SUPER ADMIN (unchanged) |
| **STD** | garliccollective2@gmail.com | USER / STANDARD | USER / STANDARD (restored) |
| **PREM** | garliccollective3@gmail.com | USER / PREMIUM (exp 15 Nov 2027) | USER / PREMIUM (exp 15 Nov 2027, unchanged) |
| **ANON** | not logged in | n/a | n/a |
| **TEMP** | garliccollective2+m12reg@gmail.com | created during M12-T018 | **deleted** (profile + auth account) |

Passwords are shared with the team separately and are not stored in this file.

**Accounts from 2 Dec 2026** (same on `test.` and `www.`; garliccollective1 can no longer sign in on the test site):

| Alias | Account | Role / Tier |
|---|---|---|
| **ADMIN** | garliccollective2@gmail.com ("Admin User") | ADMIN (not super admin: no *Admin Roles* section) |
| **PREM** | garliccollective3@gmail.com ("Premium User") | USER / PREMIUM |
| **STD** | rajitha93725@gmail.com ("Rajitha Weerasooriya") | **ADMIN** / STANDARD (see OBS-08) |

Because ADMIN is not a super admin and STD already holds the ADMIN role, M12-T016/T016b are skipped automatically
and M12-T001 checks STD's `/admin` access against its actual role. A USER-role Standard account is needed to cover
the "Standard member is bounced from /admin" rule.

### 1.2 PAYable sandbox test cards (from *PAYable IPG Sandbox Testing Document v1.3*)

| Brand | Card number | Expiry → response | CVV |
|---|---|---|---|
| Visa | 4508750015741019 | 01/39 → APPROVED · 05/39 → DECLINED · 04/27 → EXPIRED_CARD | 100 |
| Mastercard | 5123450000000008 / 2223000000000007 | same as above | 100 |
| AMEX | 371881245560002 | 01/39 → APPROVED | 1000 |

3-D Secure: every card goes through the **ACS Emulator**. Choose `(Y) Authentication Successful` for the happy path, or `(R) Authentication rejected` / `(N)` for failure paths.

### 1.3 Test-data naming convention
All data created by the suite is prefixed **`M12 TEST`** and deleted at the end (see §6).

---

## 2. Execution Summary

| ID | Flow | Area | Result |
|---|---|---|---|
| M12-T001 | Authentication & role-based access control | Security | ✅ Pass |
| M12-T002 | Admin creates **Members-only** ticket (free for Premium) → visibility per tier | Admin → Member visibility | ✅ Pass |
| M12-T003 | Premium **free enrollment** on members-only event → admin roster & ledger | Admin → Member / Payments | ✅ Pass |
| M12-T004 | Admin creates **Public** ticket → Standard buys with Mastercard | Admin → Member / Payments | ✅ Pass |
| M12-T005 | Admin creates **Merchandise** → Premium buys a size with Mastercard | Admin → Member / Payments | ✅ Pass |
| M12-T006 | Admin creates **Members-only Patronage** → Standard donates with AMEX | Admin → Member / Payments | ✅ Pass |
| M12-T007 | Admin **deactivates** campaigns → hidden from all viewers | Admin → Member visibility | ✅ Pass |
| M12-T008 | Portal initiative category filter & sale-window visibility | Member portal | ✅ Pass |
| M12-T009 | **Standard → Premium upgrade** (approved card + 3DS) → Premium benefits unlocked | Payments / Membership | ✅ Pass |
| M12-T010 | Upgrade failure paths: declined, expired, 3DS rejected | Payments | ⚠️ Pass with defect (DEF-03) |
| M12-T011 | Admin **manual tier change** (Premium → Standard) → member view updates | Admin → Member visibility | ✅ Pass |
| M12-T012 | Admin **News** create → edit → delete → visibility for all viewers | Admin → Member visibility | ✅ Pass |
| M12-T013 | **Constitution document versioning** (v1.0 → v2.0, retire v1.0) | Admin → Member visibility | ⚠️ Pass with defect (DEF-02) |
| M12-T014 | Admin **Job listing** post → archive → delete | Admin → Member visibility | ✅ Pass |
| M12-T015 | Admin **Committee member** add → remove | Admin → Public visibility | ✅ Pass |
| M12-T016 | **Admin role delegation**: Standard → Editorial admin → publishes → revoke | Admin roles | ⚠️ Pass with defect (DEF-04) |
| M12-T017 | **Gateway fee** change reflected in Standard & Premium checkout | Admin → Member visibility | ✅ Pass |
| M12-T018 | **Registration → admin approval** → Standard tier auto-assigned | Onboarding | 🟡 Partially blocked (email confirmation) |
| M12-T019 | **Delete campaign that has purchases**: ledger & member history integrity | Admin / Finance | ❌ Fail (DEF-01) |

**Totals:** 19 flows · 14 Pass · 3 Pass with defect · 1 Fail · 1 Partially blocked · **5 defects / observations logged** (§5)

### 2.1 Re-run 2 Dec 2026 (new accounts, scripts updated)

Accounts: ADMIN garliccollective2 (admin, not super admin) · PREM garliccollective3 · STD rajitha93725 (ADMIN role, Standard tier).
The site had changed since 15 Nov (button labels, payment return URL, registration message, committee table paging), so the
scripts were updated (see "Script fix") and five new cases were added (M12-T020 – T024).

| ID | `www.` 2 Dec (no payments, old scripts) | `test.` 2 Dec (updated scripts) | Script fix / note |
|---|---|---|---|
| M12-T001 | ❌ STD reached `/admin` | ✅ Pass | Check `/admin` against the account's role; menu without *Admin Roles* for a non-super admin (OBS-08) |
| M12-T002 | ❌ "Get Tickets" not found | ✅ Pass | Button is now **"Get Free Ticket"** |
| M12-T003 | n/a (payment) | ✅ Pass | Same rename; return URL is `/portal?inv=M12-FR…` |
| M12-T004 – T006 | n/a (payment) | ✅ Pass | |
| M12-T007, T008 | ⏭ blocked by T002 | ✅ Pass | |
| M12-T009 | n/a (payment) | ⛔ Not run: sandbox outage | Success is now read from the **"Payment Successful!"** dialog (return URL is `/portal?inv=…&statusIndicator=…`). Passed functionally in the morning run (`M12-M156433924-868` SUCCESS) |
| M12-T010 | n/a (payment) | ⛔ Declined ✅ · Expired ✅ · 3DS-rejected blocked | Card fields are re-typed when a hosted field stays empty. The Mastercard 3-D Secure emulator returned **"Internal Error"**, then the site reported *"Unable to connect to the payment gateway"* (ENV-01) |
| M12-T010b (DEF-03) | n/a | ⏭ Skipped (no 3DS invoice) | Morning run: still INITIATED (`M12-M156329430-346`), defect open |
| M12-T011 | ✅ Pass | ⏭ Not run (blocked by T010 / ENV-01) | |
| M12-T012, T013, T014 | ✅ Pass | ✅ Pass | |
| M12-T013b (DEF-02) | ⚠️ defect still open | ⚠️ defect still open | |
| M12-T015 | ❌ dropdown label | ✅ Pass | Member picked by e-mail; table is paginated and not refreshed after *Add*, so the script reopens the section and pages with *Next* |
| M12-T016 / T016b | ❌ no *Admin Roles* | ⏭ Skipped | Needs a super admin and a USER-role Standard account; skips without touching roles |
| M12-T017 | ⏭ skipped (live site) | ✅ Pass | |
| M12-T018 | ✅ Pass | ✅ Pass | Message is now **"Account created! We've sent a verification link…"** |
| M12-T019a | ⏭ blocked | ✅ Pass | |
| M12-T019b (DEF-01) | ⏭ blocked | ⚠️ defect still open | Ledger shows the 4 campaign purchases as MEMBERSHIP after deletion |
| M12-T020 – T024 (new) | n/a | ✅ Pass (5/5) | Wrong password, public vs member pages, directory search, Premium page, sign out |

**Totals on `test.` (updated scripts), 28 cases:** **20 Pass** · 2 known defects still open (T013b DEF-02, T019b DEF-01) ·
4 not run / blocked by the payment sandbox outage (T009, T010, T010b, T011; ENV-01) · 2 skipped (T016, T016b: no super admin).
Playwright's own "passed" count is higher because it also counts the 3 sign-in setup steps and known-defect tests that fail as expected.

---

## 3. Admin → Member Visibility Matrix (core focus)

What each viewer saw after an admin action. "404" means the direct URL returned *"This page could not be found"*.

| Admin action | ANON (public) | STD | PREM |
|---|---|---|---|
| Ticket, **MEMBERS ONLY** + "Free for Active Premium Members" | Not on home page · direct URL 404 | Listed · pays **LKR 102.60** · upsell *"This event is free for Premium members"* | Listed · **"FREE — Premium Member Benefit" · GET TICKETS** |
| Ticket, **PUBLIC** | Home page + detail page · LKR 102.60 | Listed · LKR 102.60 | Listed · LKR 102.60 (no Premium discount) |
| Merchandise, **PUBLIC** | Home page + detail page · size selector | Listed · size selector | Listed · size selector |
| Patronage, **MEMBERS ONLY** | Not listed · direct URL 404 | Listed · 4 badge tiers | Listed · 4 badge tiers |
| Campaign set **INACTIVE** | Removed · direct URL 404 | Removed · direct URL 404 | Removed · direct URL 404 |
| News article create / edit / delete | Home "Latest News" updates instantly | Same | Same |
| Member doc v2.0 uploaded, v1.0 set **HIDDEN** | `/portal/docs` needs login | Sees **v2.0 only** | Sees **v2.0 only** |
| Job posted / archived / deleted | `/jobs` + `/jobs/{id}` shown → 404 when archived | `/portal/jobs` shown → hidden | `/portal/jobs` shown → hidden |
| Committee member added / removed | Home + `/committee` shown → removed | Same | Same |
| Tier changed by admin (PREM → STD) | n/a | Status "LIFETIME ACTIVE", Upgrade CTA, paid pricing | n/a |
| Gateway fee 2.6% → 3% | Checkout shows 3% | Upgrade "+LKR 150.00", checkout 3% | Checkout 3% |

---

## 4. Test Cases

> Common precondition for all cases: test site reachable; accounts as in §1.1; ADMIN logged in at `/admin/dashboard`; STD/PREM logged in at `/portal`.

### M12-T001: Authentication & role-based access control
**Goal:** Every role lands in the right area and cannot reach areas it isn't entitled to.

| # | Step | Expected | Actual |
|---|---|---|---|
| 1 | ANON opens `/portal` and `/admin/dashboard` | Redirect to `/login?redirect=…` | ✅ Redirected for both |
| 2 | Log in as STD (email + password → *Access Portal*) | Lands on `/portal`, header shows "Standard", status "LIFETIME ACTIVE" | ✅ |
| 3 | STD opens `/admin/dashboard` | Bounced back to `/portal` | ✅ |
| 4 | Log in as PREM; open `/admin/dashboard` | Bounced to `/portal`; status "PREMIUM ACTIVE … through Nov 15, 2027" | ✅ |
| 5 | Log in as ADMIN | `/admin/dashboard` shows full menu (13 sections incl. Admin Roles, Financial Ledger, Pricing) | ✅ |

**Status:** ✅ Pass

---

### M12-T002: Members-only ticket, free for Premium: visibility per tier
**Goal:** An admin-created members-only event is hidden from the public, charged to Standard, and free for Premium.

| # | Step | Expected | Actual |
|---|---|---|---|
| 1 | ADMIN → **Campaigns CMS → New Campaign**: Title `M12 TEST Members Ticket`, Type *Ticket Pass*, Price 100, Visibility **MEMBERS ONLY**, tick **Free for Active Premium Members** + *Generate Digital QR Ticket*, Event 2026-12-20, Window 2026-11-01 → 2026-12-19 → *Publish Campaign* | Row appears: TICKET · LKR 100 · MEMBERS_ONLY · ACTIVE | ✅ |
| 2 | ANON opens home page and the campaign URL | Not listed; URL → 404 | ✅ |
| 3 | STD opens Portal → Initiatives → campaign | Listed; Pass Price 100 + 2.6% fee = **LKR 102.60**; upsell text "free for Premium members"; button *Proceed to Gateway* | ✅ |
| 4 | PREM opens the same campaign | "**FREE — Premium Member Benefit**"; button *Get Free Ticket* (was *Get Tickets* before Dec 2026) | ✅ |

**Note:** The "Free for Active Premium Members" option only appears when Visibility = MEMBERS ONLY (see OBS-05).
**Status:** ✅ Pass

---

### M12-T003: Premium free enrollment → admin roster & ledger
| # | Step | Expected | Actual |
|---|---|---|---|
| 1 | PREM → `M12 TEST Members Ticket` → **Get Free Ticket** | No gateway; back on `/portal` with an `inv=M12-FR…` invoice | ✅ `inv=M12-FR758737780-745` |
| 2 | PREM portal counters | PASSES +1 | ✅ |
| 3 | ADMIN → Campaigns CMS → *View Purchases / Enrollments* | 1 order, LKR 0, member tagged **FREE • PREMIUM** | ✅ |
| 4 | ADMIN → Financial Ledger, search invoice | TICKET · LKR 0.00 · SUCCESS | ✅ |

**Status:** ✅ Pass

---

### M12-T004: Public ticket → Standard purchase (Mastercard)
| # | Step | Expected | Actual |
|---|---|---|---|
| 1 | ADMIN creates `M12 TEST Public Ticket` (Ticket, LKR 100, **PUBLIC**, *Allow Guest Payments*) | ACTIVE, PUBLIC | ✅ |
| 2 | ANON opens home page | Card shown under "Active Initiatives"; detail page shows LKR 102.60 | ✅ |
| 3 | STD → campaign → *Proceed to Gateway* | PAYable page shows **LKR 102.60** + invoice no. | ✅ |
| 4 | Choose **Mastercard** → 2223000000000007 · 01/39 · 100 → *Pay Now* → ACS `(Y)` → *Submit* | Redirect `/portal?payment=success&inv=…` | ✅ `M12-M758780940-393` |
| 5 | STD portal counters | PASSES = 1 | ✅ |
| 6 | ADMIN → View Purchases | Standard Member User · Qty 1 · LKR 102.6 | ✅ |
| 7 | ADMIN → Ledger | TICKET · Gross 102.60 · Fee 2.60 · Net 100.00 · SUCCESS | ✅ |

**Status:** ✅ Pass

---

### M12-T005: Merchandise → Premium purchase with size (Mastercard)
| # | Step | Expected | Actual |
|---|---|---|---|
| 1 | ADMIN creates `M12 TEST Merch` (Merchandise, LKR 100, PUBLIC, default sizes S–2XL) | ACTIVE | ✅ |
| 2 | ANON/STD/PREM open the campaign | Size selector S, M, L, XL, 2XL; total LKR 102.60 | ✅ |
| 3 | PREM selects **M** → *Proceed to Gateway* → Mastercard 5123450000000008 · 01/39 · 100 → ACS `(Y)` | Payment success redirect | ✅ `M12-M760439058-500` |
| 4 | PREM portal counters | MERCH = 1 | ✅ |
| 5 | ADMIN → View Purchases | Premium Member User · **Size: M** · Qty 1 · LKR 102.6 | ✅ |

**Status:** ✅ Pass

---

### M12-T006: Members-only patronage → Standard donation (AMEX)
| # | Step | Expected | Actual |
|---|---|---|---|
| 1 | ADMIN creates `M12 TEST Patronage` (Patronage, MEMBERS ONLY, first badge "M12 Valuer" = LKR 100) | 4 badges (from LKR 100) | ✅ |
| 2 | ANON opens URL | 404 | ✅ |
| 3 | STD opens campaign | 4 badge tiers; *M12 Valuer* pre-selected; Total LKR 102.60 | ✅ |
| 4 | *Proceed to Gateway* → **AMEX** 371881245560002 · 01/39 · **1000** → ACS `(Y)` | Success redirect | ✅ `M12-M759769051-235` |
| 5 | STD portal counters / ADMIN roster / Initiative Activity | PATRON = 1 · roster "M12 Valuer" · STD shows 1 Badge | ✅ |

**Status:** ✅ Pass

---

### M12-T007: Campaign deactivation hides content everywhere
| # | Step | Expected | Actual |
|---|---|---|---|
| 1 | ADMIN → Campaigns CMS → click **ACTIVE** badge on `M12 TEST Public Ticket` and `M12 TEST Members Ticket` | Badge becomes INACTIVE | ✅ |
| 2 | ANON home page | Public ticket no longer listed | ✅ |
| 3 | STD & PREM → Portal + Initiatives | Neither ticket listed | ✅ |
| 4 | All viewers open direct URLs | 404 | ✅ |

**Status:** ✅ Pass

---

### M12-T008: Portal initiative filter & sale-window visibility
| # | Step | Expected | Actual |
|---|---|---|---|
| 1 | STD → Initiatives → filter *All / M12 Patronage / Merchandise Pre-orders / Event Ticketing* | Only matching types shown | ✅ |
| 2 | Compare admin ACTIVE campaigns vs portal list | Campaigns outside their Start–End window are not shown | ✅ "Be a Patriot!", "Arogya 2026", "Official Merch '26" and "Test Ticket Event 2026" all ended by Oct 2026, so they're correctly hidden |

**Status:** ✅ Pass

---

### M12-T009: Standard → Premium upgrade (happy path)
| # | Step | Expected | Actual |
|---|---|---|---|
| 1 | STD → **Tiers** (`/membership`) | Current plan "Standard Member · LKR 0 lifetime"; Premium card LKR 5,000/yr; "*Includes 2.6% Payable gateway fee (+LKR 130.00)*" | ✅ |
| 2 | Click **Upgrade to Premium (LKR 5,000/yr)** | PAYable page: "M12 Premium Annual Membership", **LKR 5,130.00** | ✅ |
| 3 | **Visa** 4508750015741019 · 01/39 · 100 → *Pay Now* → ACS `(Y)` → Submit | Back on `/portal?inv=…&statusIndicator=…` with a **"Payment Successful!"** dialog (older builds: `/portal?payment=success&inv=…`) | ✅ `M12-M757835033-238` |
| 4 | STD portal | Status **PREMIUM ACTIVE … through Nov 15, 2027** | ✅ |
| 5 | STD `/membership` | "Your Premium M12 Membership", 9 Premium privileges, "Renewal not yet open" | ✅ |
| 6 | STD opens members-only free-for-Premium event | "FREE — Premium Member Benefit" | ✅ |
| 7 | ADMIN → Member Directory / Ledger | Tier **PREMIUM Exp 11/15/2027**; ledger MEMBERSHIP LKR 5,130 SUCCESS | ✅ |

**Status:** ✅ Pass (user reverted in M12-T011)

---

### M12-T010: Upgrade failure paths (negative payments)
| # | Card / 3DS input | Expected | Actual (gateway) | Ledger status | Tier after |
|---|---|---|---|---|---|
| 1 | Visa · **05/39** (DECLINED) · ACS Y | Payment rejected | "Your transaction was unsuccessful. Please check your details and try again." | FAILED ✅ `M12-M757465424-275` | Standard ✅ |
| 2 | Visa · **04/27** (EXPIRED_CARD) · ACS Y | Payment rejected | Same message | FAILED ✅ `M12-M757680303-728` | Standard ✅ |
| 3 | Mastercard 5123… · 01/39 · ACS **(R) Authentication rejected** | Payment rejected and marked FAILED | Same message | ❌ **INITIATED** `M12-M757750926-992` | Standard ✅ |

**Status:** ⚠️ Pass with defect: the user is never upgraded, but a 3DS-rejected payment stays *INITIATED* (DEF-03).

---

### M12-T011: Admin manual tier change → member sees it immediately
| # | Step | Expected | Actual |
|---|---|---|---|
| 1 | ADMIN → Member Directory → STD row → **Change Membership Tier** | Modal: NONE / STANDARD (Lifetime) / PREMIUM Annual (expiry date mandatory) | ✅ |
| 2 | Select **STANDARD Member (Lifetime)** → *Update Tier* | "Successful"; row shows STANDARD | ✅ |
| 3 | STD reloads Portal / Tiers / free-for-Premium event | "LIFETIME ACTIVE"; "Upgrade to Premium" CTA; event shows LKR price + upsell | ✅ |

**Status:** ✅ Pass

---

### M12-T012: News article lifecycle
| # | Step | Expected | Actual |
|---|---|---|---|
| 1 | ADMIN → **Blogs & News → Create News Article**: Title `M12 TEST News Article`, Category *Announcement*, snippet, rich-text body → *Save Article* | Row in Published Articles | ✅ |
| 2 | ANON / STD / PREM open home → *Latest News & Updates* → click card | Card visible; modal shows full body text | ✅ all three |
| 3 | ADMIN → *Edit Article* → title `… (Edited)` → Save | Updated title visible to all three viewers | ✅ |
| 4 | ADMIN → *Delete Article* → confirm | Card removed for all three viewers | ✅ |

**Status:** ✅ Pass

---

### M12-T013: Dummy constitution: version-wise document update
**Goal:** Members always see the current constitution version after the admin publishes a new one.

| # | Step | Expected | Actual |
|---|---|---|---|
| 1 | ADMIN → **Member Docs**: Name `M12 TEST Constitution v1.0`, Category *Bylaws & Rules*, description, PDF → *Upload Document* | Row ACTIVE, 0.05 MB | ✅ |
| 2 | STD & PREM → **Docs** (`/portal/docs`) | v1.0 listed under *Bylaws & Rules*; *View PDF* opens viewer | ✅ |
| 3 | ADMIN uploads `M12 TEST Constitution v2.0` | Both versions ACTIVE | ✅ both listed for STD & PREM |
| 4 | ADMIN clicks **ACTIVE** on v1.0 | v1.0 becomes **HIDDEN** | ✅ |
| 5 | STD & PREM reload Docs | **Only v2.0 visible** | ✅ |
| 6 | Security check: request v1.0's storage URL without logging in | Should be denied (members-only doc) | ❌ **HTTP 200, PDF downloaded**, even after the doc was hidden and deleted (DEF-02) |
| 7 | ADMIN deletes v1.0 and v2.0 | Removed from admin and member lists | ✅ |

**Status:** ⚠️ Pass with defect: versioning works as a process (upload new → hide old); there is no built-in version field or history, and files stay public (DEF-02).

---

### M12-T014: Job listing lifecycle
| # | Step | Expected | Actual |
|---|---|---|---|
| 1 | ADMIN → **Job Listings → Post New Job**: `M12 TEST QA Engineer`, company, industry, location, Full-time, description, contact, *Active Listing* ✔ → *Publish Job* | Row ACTIVE | ✅ |
| 2 | STD & PREM → `/portal/jobs`; ANON → `/jobs` and shareable `/jobs/{id}` | Visible everywhere | ✅ |
| 3 | ADMIN clicks status → **ARCHIVED** | Hidden from all lists; direct URL 404 | ✅ |
| 4 | ADMIN → *Delete* → confirm | Row removed | ✅ |

**Status:** ✅ Pass

---

### M12-T015: Committee member lifecycle
| # | Step | Expected | Actual |
|---|---|---|---|
| 1 | ADMIN → **Committee CMS → Add Committee Member**: Term '26-'27, quick-pick the PREM account (entry "<name> (garliccollective3@gmail.com)"; the automation picks it by email), Role `M12 TEST Coordinator`, Order 99 → *Add Member* | Row added | ✅ |
| 2 | ANON / STD / PREM → home *Executive Committee* and `/committee` | Shown in "Executive Roster (5 members)" | ✅ |
| 3 | ADMIN → *Remove Member* → confirm | Removed for all viewers | ✅ |

**Status:** ✅ Pass

---

### M12-T016: Admin role delegation (Standard → Editorial admin → revoke)
| # | Step | Expected | Actual |
|---|---|---|---|
| 1 | ADMIN → **Admin Roles** → click *Standard Member User* | Role checkboxes shown, all unticked by default | ❌ **Membership Administrator and Campaigns & Events Admin are pre-ticked** (DEF-04) |
| 2 | Tick *Editorial Administrator* → **Grant Admin Privileges** | STD listed under Active Administrative Accounts | ✅ (granted Membership + Campaigns + Editorial because of the defaults) |
| 3 | STD opens `/admin/dashboard` | Limited admin menu; no Admin Roles, Financial Ledger, Pricing or QR | ✅ Menu: Executive Home, Member Directory, Member Approvals, Initiative Activity, Campaigns CMS, Blogs & News, Committee CMS, Member Docs, Job Listings |
| 4 | STD (as delegated admin) publishes `M12 TEST News Article` | Visible to ANON, STD and PREM | ✅ (deleted afterwards) |
| 5 | ADMIN → **Revoke Admin** on STD | Role back to USER; `/admin/dashboard` → `/portal` | ✅ |

**Status:** ⚠️ Pass with defect (DEF-04)

---

### M12-T017: Payment gateway fee setting → member checkout
| # | Step | Expected | Actual |
|---|---|---|---|
| 1 | ADMIN → **Pricing Settings** → fee 2.6 → **3** → *Save Gateway Fee* | Value persists after reload | ✅ |
| 2 | STD → `/membership` | "*Includes 3% Payable gateway fee (+LKR 150.00)*" | ✅ |
| 3 | STD & PREM → merchandise checkout | "Payable Gateway Fee (3%) + LKR 3.00 · Total LKR 103.00" | ✅ |
| 4 | ADMIN restores **2.6** | STD sees 2.6% / +LKR 130.00 again | ✅ |

**Status:** ✅ Pass

---

### M12-T018: Registration → admin approval → tier assignment
| # | Step | Expected | Actual |
|---|---|---|---|
| 1 | ANON → `/login` → **Register**: Full name `M12 TEST Registrant`, phone, email `garliccollective2+m12reg@gmail.com`, password → *Register Account* | "Registration initiated! Your profile is pending verification." | ✅ (response took ~10–30 s with only a spinner, OBS-06) |
| 2 | ADMIN → **Member Approvals** | 1 pending application with name / email / phone | ✅ |
| 3 | ADMIN → **1-Click Approve** | Directory row: USER · **STANDARD** (auto-assigned) | ✅ |
| 4 | TEMP logs in | Lands on `/portal` as Standard | 🟡 **Blocked:** "Email not confirmed" (confirmation mail sent to the test inbox, which wasn't accessible during the run) |
| 5 | Cleanup: ADMIN → Directory → *Delete Profile* → *Delete Permanently* | Profile removed; login fails | ✅ Profiles back to 10; login → "Invalid login credentials" |

**Status:** 🟡 Partially blocked. To finish step 4, click the confirmation link in the inbox before logging in.

---

### M12-T020: Wrong password is rejected
| # | Step | Expected |
|---|---|---|
| 1 | ANON → `/login` → PREM email + wrong password → *Access Portal* | "Invalid login credentials"; stays on `/login` |
| 2 | ANON opens `/portal` | Redirect to `/login?redirect=…` (no session was created) |

---

### M12-T021: Public pages vs member-only pages (anonymous)
| # | Step | Expected |
|---|---|---|
| 1 | ANON opens `/`, `/committee`, `/jobs`, `/membership` | Page loads, no 404, no login redirect |
| 2 | ANON opens `/directory`, `/portal/docs`, `/portal/campaigns`, `/portal/jobs` | Redirect to `/login?redirect=<path>` |

---

### M12-T022: Member directory search
| # | Step | Expected |
|---|---|---|
| 1 | STD → **Directory** → search the PREM member's name ("Premium User") → *Search* | "Showing 1 of N members"; PREM card shown |
| 2 | Search a keyword nobody has (`zzqq-no-such-member`) | "Showing 0 of N members · No members found" |

---

### M12-T023: Premium member's membership page
| # | Step | Expected |
|---|---|---|
| 1 | PREM → **Tiers** (`/membership`) | "Your Premium M12 Membership", "active through <date>"; **no** *Upgrade to Premium* button |

---

### M12-T024: Sign out ends the session
| # | Step | Expected |
|---|---|---|
| 1 | Sign in as PREM → user menu → **Sign Out** | Back on the home page |
| 2 | Open `/portal` in the same browser | Redirect to `/login?redirect=…` |
| 3 | (clean-up) Sign in again and save the session for later tests | n/a, see OBS-07 |

---

### M12-T019: Delete a campaign that already has purchases (integrity)
| # | Step | Expected | Actual |
|---|---|---|---|
| 1 | ADMIN → Campaigns CMS → *Delete Campaign* on the 4 `M12 TEST` campaigns (they hold paid / free purchases) | Delete is blocked, or purchases keep their category and history | ❌ Only a generic "This cannot be undone" confirmation, then deleted |
| 2 | ADMIN → Financial Ledger, search the 4 invoices | Still TICKET / MERCHANDISE / PATRONAGE | ❌ All 4 now show **MEMBERSHIP · "Membership Fee"** |
| 3 | ADMIN → Initiative Activity (STD, PREM) | Tickets / items / badges still counted | ❌ Reset to 0, while *Total Spent* is unchanged |
| 4 | STD portal counters | Consistent with history | ❌ Shows "1 enrolled · 1 PATRON" for a campaign that no longer exists |

**Status:** ❌ Fail (DEF-01)

---

## 5. Defects & Observations

| ID | Severity | Title | Details / Evidence | Suggested fix |
|---|---|---|---|---|
| **DEF-01** | **High** | Deleting a campaign with purchases corrupts financial reporting | After deleting campaigns, their transactions are relabelled **MEMBERSHIP / Membership Fee** (invoices `M12-FR758737780-745`, `M12-M758780940-393`, `M12-M760439058-500`, `M12-M759769051-235`). That inflates the dashboard *Memberships* revenue tile, zeroes Initiative Activity counts, and leaves orphan counters on the member portal. | Block deletion when purchases exist (allow only INACTIVE), or soft-delete and keep the category and title on the transaction. |
| **DEF-02** | **High (Security)** | "Members-only" documents are publicly downloadable | Files are stored in the Supabase **public** bucket `member-docs`; the raw URL returns **HTTP 200 without login**. It stays reachable after the doc is set HIDDEN **and after it is deleted** (files are never removed from storage). The viewer also passes the URL to Google Docs Viewer, so the "protected read-only mode" claim doesn't hold. | Use a private bucket with short-lived signed URLs issued only to authenticated members; delete the storage object when the doc is deleted. |
| **DEF-03** | Medium | 3DS "Authentication rejected" and abandoned checkouts stay **INITIATED** | `M12-M757750926-992` (ACS result R) shows INITIATED, not FAILED. Every gateway session that was opened but not completed also leaves an INITIATED row (16 such rows from this run, listed in §6.2). | Mark FAILED from the gateway callback / status check; expire INITIATED rows after a timeout. |
| **DEF-04** | Medium (least privilege) | Admin promotion pre-selects extra roles | Selecting a member in *Admin Roles* pre-ticks **Membership Administrator** and **Campaigns & Events Admin**. An admin who means to grant only *Editorial* grants three roles. | Start with all roles unticked. |
| **OBS-05** | Low (content / config) | Premium benefit text vs. actual pricing | `/membership` promises "Free entry to the Timeless 12 – Annual Get Together", but the public **Timeless Twelve 2026** event charges Premium LKR 5,130. "Free for Active Premium Members" is only available for MEMBERS ONLY campaigns. | Make the main event members-only with the free flag, or allow the free-for-Premium flag on public campaigns. |
| **OBS-06** | Low (UX) | Registration has no progress feedback | *Register Account* showed only a spinner for more than 9 s; the success message appeared after ~10–30 s. | Show progress text or a timeout message. |
| **OBS-07** | Low (UX / session) | *Sign Out* ends the account's sessions on every device | Signing PREM out in one browser also logged out a separate, already signed-in browser (2 Dec 2026). Likely Supabase `signOut()` with the default global scope. | Use `signOut({ scope: 'local' })` unless a "sign out everywhere" action is intended. |
| **ENV-01** | n/a (environment) | Payment sandbox outage, 2 Dec 2026 ~14:40 | Mastercard 3-D Secure emulator (`mtf.gateway.mastercard.com/acs/…`) returned "Internal Error"; minutes later the site showed *"Unable to connect to the payment gateway at this moment"* on *Upgrade to Premium*. Not an M12 defect. | Re-run `npx playwright test tests/specs/03-membership.spec.ts` when the sandbox is back. |
| **OBS-08** | Info (test data) | The "Standard member" account holds the ADMIN role | rajitha93725@gmail.com shows `ADMIN · STANDARD` in Member Directory and opens the full Admin Workspace on `test.` and `www.`. This is consistent with its role, not an access-control bug, but it means no USER-role Standard account is available for M12-T001 / T016. | Provide a USER-role Standard test account. |

---

## 6. Test Data Cleanup & State Restoration

### 6.1 Cleanup performed (verified after the run)

| Item | Action | Verified |
|---|---|---|
| 4 campaigns `M12 TEST *` | Deleted | 0 left in Campaigns CMS |
| 2 news articles `M12 TEST News Article` | Deleted | 0 left |
| 2 documents `M12 TEST Constitution v1.0 / v2.0` | Deleted from Member Docs | 0 left (storage files remain public, DEF-02) |
| Job `M12 TEST QA Engineer` | Deleted | 0 left |
| Committee member `M12 TEST Coordinator` | Removed | 0 left |
| Temporary user `garliccollective2+m12reg@gmail.com` | Profile deleted | Directory back to 10 profiles; login rejected |
| STD tier (upgraded to Premium in T009) | Reverted to **STANDARD** via admin | Directory: USER · STANDARD; portal "LIFETIME ACTIVE" |
| STD admin role (granted in T016) | **Revoked** | Admin accounts back to 4; `/admin` redirects to `/portal` |
| Gateway fee (changed in T017) | Restored to **2.6%** | Pricing Settings = 2.6 |
| PREM | Never changed | PREMIUM, exp 11/15/2027 |

### 6.1b Cleanup on 2 Dec 2026 (verified after every run)
All `M12 TEST … <run id>` records were deleted and a scan of every admin section and public page found none left:
4 campaigns per run (Members Ticket, Public Ticket, Merch, Patronage), news article (+ "(Edited)"), job `QA Engineer`,
committee member `Coordinator`, documents `Constitution v1.0 / v2.0 / Storage Check`, temporary registrant
`garliccollective2+m12reg-<run id>@gmail.com`. STD ends as **ADMIN · STANDARD**; the gateway fee was restored by M12-T017.
Storage files of deleted documents stay downloadable (DEF-02).

Ledger rows added on `test.` on 2 Dec 2026 (sandbox, permanent):
- Campaign purchases from M12-T003 – T006, relabelled MEMBERSHIP after deletion (DEF-01): `M12-FR200215701-996` (PREM, free),
  `M12-M200265490-852` (STD), `M12-M200356696-979` (PREM), `M12-M200456620-132` (STD), all SUCCESS.
- Premium upgrade (STD): `M12-M156433924-868` SUCCESS (tier set back to Standard afterwards).
- Failed upgrades (STD), FAILED: `M12-M156219748-612`, `M12-M156282000-209`, `M12-M200726787-924`, `M12-M202348432-850`,
  `M12-M202785488-783`, `M12-M202954153-288`, `M12-M203012549-595`.
- Upgrade attempts left INITIATED (STD, DEF-03 / interrupted by ENV-01): `M12-M156329430-346`, `M12-M200780097-544`,
  `M12-M201873199-438`, `M12-M202409987-118`, `M12-M202464394-399`, `M12-M202728264-643`, `M12-M202832603-913`,
  `M12-M203059568-752`.

### 6.2 Residual data that cannot be removed from the UI (sandbox only, no real money)
- **Ledger rows** for test payments stay as an audit trail. STD: 3 SUCCESS, 2 FAILED, 8 INITIATED. PREM: 2 SUCCESS, 8 INITIATED.
  - INITIATED (STD): M12-M757093959-133, M12-M757150105-483, M12-M757223772-328, M12-M757264841-810, M12-M757342832-602, M12-M757393318-180, M12-M757750926-992 (3DS rejected), M12-M759354792-308
  - INITIATED (PREM): M12-M758874720-827, M12-M759167640-404, M12-M759580356-152, M12-M759878176-186, M12-M760072261-985, M12-M760284467-507, M12-M760335433-615, M12-M760381753-451
- STD's *Total Spent* in Initiative Activity is LKR 5,335.20 and the STD portal still shows "1 PATRON" (side effect of DEF-01).
- Dashboard revenue tiles include the sandbox amounts above.

---

## 7. Automation (Playwright)

Every flow above is automated under `tests/` (see [README.md](README.md) for setup and commands). Test titles start with the case id, so `npx playwright test -g "M12-T013"` runs one case.

| Case | Automated test | Spec |
|---|---|---|
| M12-T001 | Authentication & role-based access control | `tests/specs/01-access.spec.ts` |
| M12-T002 – T008 | Campaign visibility, free enrollment, ticket / merch / patronage payments, deactivation, filter | `tests/specs/02-campaigns.spec.ts` |
| M12-T019 | T019a delete campaigns with purchases · T019b ledger integrity (**DEF-01**, known defect) | `tests/specs/02-campaigns.spec.ts` |
| M12-T009 – T011 | Upgrade, failure paths, admin tier revert · T010b (**DEF-03**, known defect) | `tests/specs/03-membership.spec.ts` |
| M12-T012, T014, T015 | News, job listing, committee member | `tests/specs/04-content.spec.ts` |
| M12-T013 | Constitution versioning · T013b storage access (**DEF-02**, known defect) | `tests/specs/05-documents.spec.ts` |
| M12-T016 | Role delegation · T016b default roles (**DEF-04**, known defect) | `tests/specs/06-admin-roles.spec.ts` |
| M12-T017 | Gateway fee | `tests/specs/07-pricing.spec.ts` |
| M12-T018 | Registration → approval → delete (asserts "Email not confirmed" before confirmation) | `tests/specs/08-registration.spec.ts` |
| M12-T020 – T024 | Wrong password, public vs member pages, directory search, Premium membership page, sign out | `tests/specs/09-portal.spec.ts` |

Known-defect tests are expected to fail while the defect is open. When a fix lands, the run reports them as unexpectedly passing.

---

## 8. Not Covered / Suggested Next Runs
- QR ticket scanning and gate check-in (excluded by request).
- Premium **renewal** (opens 30 days before expiry, so it can't be reached with current data) and the *"no price period covers today → upgrade disabled"* rule in Pricing Settings (left untouched to avoid disrupting the shared test site).
- Guest (logged-out) checkout on campaigns with *Allow Guest Payments*.
- Member profile editing and alumni directory search.
- First login after registration (needs the email confirmation link, M12-T018 step 4).
- Diners Club / Discover cards (Visa, both Mastercards and AMEX were exercised).
