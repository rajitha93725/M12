# M12 end-to-end tests

Automated Playwright tests for the 2012 Mahindians site (`https://test.2012mahindians.org`).
They cover the flows in [M12-Test-Suite.md](M12-Test-Suite.md): what admin actions look like for
Standard, Premium and anonymous visitors, and payments through the PAYable sandbox.

## Setup

```bash
npm install
npx playwright install chromium
cp .env.example .env     # then fill in the three test accounts
```

## Running

| Command | What runs |
|---|---|
| `npm test` | Everything (about 35–45 min; the shared accounts mean tests run one at a time) |
| `npm run test:smoke` | Login / access control only |
| `npm run test:visibility` | Admin → member visibility flows (no payments) |
| `npm run test:payments` | PAYable sandbox payment flows |
| `npm run test:no-payments` | Everything except payments |
| `npx playwright test -g "M12-T013"` | A single test case by id |
| `npm run report` | Open the HTML report of the last run |

Add `--headed` to watch the browser.

## How the suite behaves

- **Test data**: everything the suite creates is named `M12 TEST <name> <run id>` and deleted by the
  same test (or the spec's `afterAll` if a test fails half-way).
- **Shared accounts are restored**: the Standard account is put back to `USER / STANDARD` after the
  upgrade and admin-role tests; the gateway fee is restored to its original value.
- **Payments** use the sandbox cards from `doc/PAYable IPG - Sandbox Testing Document v1.30.pdf` and
  the ACS 3-D Secure emulator. Each run adds sandbox rows to the Financial Ledger (they can't be removed).
- **Known defects**: tests named `(DEF-0x)` are expected to fail while that defect is open, so they
  don't break the run. If one starts *passing*, the run reports it, which means the bug was fixed:
  remove the `knownDefect(...)` line. Run `M12_SHOW_KNOWN_DEFECTS=1 npx playwright test -g DEF` to see
  their actual failures.
- **Registration (M12-T018)** sends a confirmation email to the `M12_REG_EMAIL_TEMPLATE` plus-alias.
- **Account roles**: role delegation (M12-T016) needs a super admin and a USER-role Standard account; otherwise it
  skips itself and changes nothing. M12-T001 checks the Standard account's `/admin` access against its actual role.
- **Premium price period**: the upgrade tests skip themselves when no price period in
  *Admin → Pricing Settings* covers today.

## Layout

```
tests/
  auth.setup.ts          signs in the three accounts once per run (.auth/*.json)
  support/               page helpers: admin sidebar, campaigns, content, members, ledger, PAYable checkout
  specs/
    01-access            M12-T001
    02-campaigns         M12-T002 … T008, T019 (tickets, merch, patronage, payments)
    03-membership        M12-T009 … T011 (upgrade, failure paths, admin tier change)
    04-content           M12-T012, T014, T015 (news, jobs, committee)
    05-documents         M12-T013 (constitution versioning)
    06-admin-roles       M12-T016 (role delegation)
    07-pricing           M12-T017 (gateway fee)
    08-registration      M12-T018 (register → approve → delete)
    09-portal            M12-T020 … T024 (wrong password, public pages, directory, Premium page, sign out)
```
