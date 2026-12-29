# Changelog

Notable changes to this project. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project uses
[semantic versioning](https://semver.org/spec/v2.0.0.html).

Two things in this repository are versioned together: the PowerShell module
`CloudHarbor.M365SecurityInvestment` and the browser app. They share a version because they
share an engine, and a change to how a figure is derived usually touches both.

**A note on what counts as breaking.** A change to the shipped price table or the
entitlement map can move every dollar figure in a customer's board pack without changing a
single function signature. Those changes are listed under Changed with the figures they
move, and the price table records the date and source of every entry.

## [Unreleased]

### Added

- **HTTP security headers, from a new host.** The app now deploys to Azure Static Web Apps,
  which serves the new address (see Changed), as well as to GitHub Pages. Azure sends HTTP
  security headers, which GitHub Pages cannot: the same Content-Security-Policy as the page
  plus a rule that no other site may frame it, HSTS, `nosniff`, `no-referrer` and a
  Permissions-Policy. The sign-in redirect page may be framed by the app itself, because
  MSAL's silent token renewal loads it in a hidden iframe. A test holds the header policy to
  the page's own. Pull requests that change the app get a preview address.
- **A reference data watch.** CI now fails when any price in the table was last checked more
  than 180 days ago, and warns in the 30 days before, so an unchecked price cannot sit in a
  board pack unnoticed. A weekly job runs the same check and compares Microsoft's published
  licensing CSV with a saved baseline of which licences carry the service plans that make a
  scored control assessable. When a licence gains or loses one, it opens an issue for a
  person to add the dated, sourced packaging change, so the newly entitled flag stays
  current without guessing at dates. It reads public data only and never edits the
  repository.
- **Where to close each gap.** For 18 of the highest-value gaps, "How to close this" now
  says where to go: the portal, the menus in order, and the setting, each with the
  Microsoft Learn page it came from and that page's date. Where Microsoft's own link only
  opens the Secure Score page and Learn gives a direct one, the report links straight to
  the setting; a specific Microsoft link is kept. The route is also in the roadmap CSV, in a
  new "Where to do it" column, and in the JSON export. Routes Learn states only in part, or
  that were put together from more than one Learn page, say so. The other gaps keep
  Microsoft's guidance and link as before. No figure or ordering changes. The
  [release checklist](docs/RELEASE-CHECKLIST.md) gains a check to walk every route in a
  live admin centre before each release, so it now has 18.

### Changed

- **The app has a new address: <https://m365report.cloudharborconsulting.cloud/>.** The
  previous github.io address serves the same app until 12 April 2027, then sends visitors
  to the new one. **If you use your own app registration** (Option 2), add
  `https://m365report.cloudharborconsulting.cloud/redirect.html` as a Single-page
  application redirect URI before then, or sign-in on the new address fails with
  `AADSTS50011`. Nobody needs to consent again. Steps are in
  [Moving to the new address](docs/APP-REGISTRATION.md#moving-to-the-new-address). The
  README, the app registration guide and script, and the link in the PowerShell HTML report
  now use the new address.
- **App Governance entitlement settled.** Its 2 Secure Score controls are now entitled by
  full Defender for Cloud Apps (`ADALLOM_S_STANDALONE`: standalone, EMS E5, Microsoft 365
  E5, the Defender and Purview Suites, the F5 add-ons) and no longer by Office 365 Cloud App
  Security (`ADALLOM_S_O365`, inside Office 365 E5), which Microsoft's editions comparison
  shows does not include it. **Figures that move:** on a tenant whose only Cloud App
  Security plan comes from Office 365 E5, those 2 controls read as scored but not licensed
  instead of drawing on Office 365 E5's cost, and Office 365 E5's realization is measured
  without them. It rises if they were not in place and falls if they were. Tenants with any
  full Defender for Cloud Apps licence, and the sample tenants, are unchanged. Sources are in
  [CONTROL-ENTITLEMENTS.md](docs/CONTROL-ENTITLEMENTS.md#66-app-governance-settled-november-2026).
  No entitlement is marked Open any more.
- **Microsoft 365 E7's price is now `listed`, re-checked December 2026.** It stays at USD 99.
  It was `reasoned` and dated May 2026, the only entry the new freshness check would have
  failed. Microsoft still prints no E7 price, but 2 partners publicly quote USD 99 as
  Microsoft's list price, which meets the bar for `listed`. No figure moves. The table is
  now 33 verified, 10 listed and 1 reasoned.
- `preact` 10.29.8 to 11.3.0. Nothing changes for a user. Preact 11 checks ARIA roles
  against the HTML element, so the 3 side panels (Pricing, Compare and Exports) are now a
  `div` with `role="dialog"` rather than an `aside`; a screen reader announces them as
  before, because the role already replaced the `aside`.
- `@azure/msal-browser` 5.26.0 to 5.32.0. Sign-in looks and behaves as before.
- Build and test tooling updated (Vite 8.4, Vitest 5.1, jsdom 31). The standalone build no
  longer prints 8 `import.meta` warnings; its output is byte-for-byte the same. Nothing
  changes for a user.

### Fixed

- **"Start over" can now read a different tenant.** Signing in again in the same tab reused
  the account from the last report, so a second tenant's domain was ignored and the first
  tenant was read again. Every sign-in now clears the last account's tokens and asks which
  account to use, and "Start over" also forgets the last tenant typed.

## [1.1.0] - 2026-11-02

What was spent but not used, measured more completely, for one client or several. Waste now
covers over-provisioned and duplicated licences, expected loss is sized to the tenant, every
price in the table is checked against a public Microsoft list price, and the app has a new
look with the client's own logo. One permission is added, `Reports.Read.All`, and it is
optional.

### Security

- Build and test tooling updated past 4 published advisories, 2 of them rated high:
  `vite` 8.2.2 to 8.3.5, `vitest` and `@vitest/mocker` 5.0.0 to 5.0.5, and `source-map-js`
  1.2.1 to 1.2.2 through `vite`. None of these ships to a user, so the hosted app and every
  exported report were unaffected. 3 of the `vite` advisories affected the local
  development server on Windows.
- The declared minimum versions now exclude the vulnerable releases, so a fresh install
  cannot resolve one. Updating only the lockfile would have left them valid.

### Changed

- A new look for the browser app and the one-file report, in both light and dark themes.
  Cards are frosted glass over a soft glow in the brand blues, and every action button has
  an icon. Board pack, the main action, is a bright gradient. Cards rise into place when a
  view opens, and all of this motion stops for anyone whose system asks for reduced motion.
  The printed board pack is unchanged.
  - **Progress after sign-in.** A 5-part bar fills as each read finishes. The part being
    read shimmers, and it counts half, so the bar moves as soon as a read starts. A screen
    reader hears "2 of 5 reads finished".
  - **Where the commitment goes.** The Board view adds a donut and a bar that split the
    annual commitment into realized, assigned but not yet switched on, and idle. The
    realized part is the spend realized figure, and the 3 parts add up to the commitment.
    It is not drawn when spend realized is withheld.
  - **Missing prices.** A notice in the corner says how many SKUs have seats but no price,
    with a button that opens Pricing. It stays out of presenter mode and off the printout.
  - **Contrast is still tested.** Text now sits on translucent cards, so the contrast audit
    works out what each card and the page look like where the glow is brightest, and holds
    every text pairing to WCAG AA there too. 4 dark-theme colours and 2 light-theme ones
    were adjusted to pass.
  - **The main action's label is dark ink.** White on Cumulus Blue is 3.1:1, below AA, and
    the old primary button used it.
- **The 14 unchecked prices are now checked, and 4 were wrong.** Every price in the table
  now has a public source. These 4 move dollar figures for any tenant that holds them:

  | SKU | Was | Now | Why it was wrong |
  |---|---|---|---|
  | `INTUNE_A_D`, Intune Plan 1 per device | $8.00 | $2.70 | $8 is the per-user Intune price, so every device seat was overstated almost 3 times |
  | `WIN_DEF_ATP`, Defender for Endpoint P2 | $5.50 | $5.20 | No source supports $5.50, which is the Defender for Identity price |
  | `MCOEV`, Teams Phone Standard | $8.00 | $10.00 | Microsoft raised it on 1 April 2025 |
  | `MCOMEETADV`, Microsoft 365 Audio Conferencing | $4.00 | $2.50 | $4 is a different add-on, Extended Dial-out Minutes |

  The other 10 hold. 5 are checked against a price Microsoft prints, or last printed:
  Exchange Online Plan 1 and Plan 2, Defender for Office 365 P1 and P2, and SharePoint
  Online Plan 1. SharePoint Plan 1 left sale on 31 May 2026, and its entry says so. The
  other 9 have no Microsoft page, mostly because Microsoft shows the standalone Defender
  components only inside the Defender Suite. They use a new confidence, `listed`:
  Microsoft's list price as at least 2 partners quote it publicly, with the partners named.
  None of the 14 was changed by Microsoft's 1 July 2026 update. All 14 product names were
  checked against Microsoft's licensing reference CSV. The sample tenant holds none of the
  4 corrected SKUs, so its figures do not move. The table now reads as of 2026-10.
- Security value shares re-derived for 12 SKUs after Microsoft's 1 July 2026 change, by
  splitting each price increase across what it added. Microsoft 365 E3 moves from 0.15 to
  0.16 and E5 is unchanged at 0.40. 9 of the other 10 come down, because the September 2026
  price sweep raised their prices without re-deriving their shares. Office 365 E3 goes up,
  from 0.10 to 0.17, because it gained Defender for Office 365 Plan 1. Only the security
  budget in the exports moves: on the sample tenant, from $49,209.60 to $50,515.44 a year.
  The method is in [Where prices come from](docs/METHODOLOGY.md#2-where-prices-come-from),
  and each SKU's arithmetic is in `pricelist.json`.
- `@azure/msal-browser` 5.21.0 to 5.26.0.
- **Expected loss is sized to the tenant.** Every impact in `risk-model.json` now
  describes an organisation of 500 people, and each tenant's impacts are multiplied by the
  square root of its headcount over 500: 0.32 at 50 people, 3.16 at 5,000. Headcount is
  the enabled accounts holding a licence, never fewer than the most seats assigned on any
  one paid licence. Every risk figure moves, and so can the roadmap order, because only the
  risk part of a step's value is sized. On the sample tenant (288 people) expected loss
  goes from $648,500 to $492,177 a year and retained from $398,733 to $302,617; 3 roadmap
  steps swap places. The roadmap, the board pack and the exports say how impact was sized,
  the threat CSV carries the impact both before and after sizing, and a comparison of 2
  runs counts retained risk at the later run's headcount. Method in
  [Sized to the tenant](docs/METHODOLOGY.md#sized-to-the-tenant).

### Added

- **The client's own logo.** Both tiers read the square logo, and its dark-theme version,
  from the tenant's Entra company branding, and the app shows it in place of the initial
  in the top bar and beside each client in the portfolio. It needs no new permission:
  Graph serves it under `Organization.Read.All`, which the tool already holds. It is saved
  in the snapshot, so a saved session and the one-file report show it, and Redact blurs it
  with the tenant name. Only PNG, JPEG, GIF or WebP up to 200 kB is kept; an SVG is
  refused because it can carry script. A tenant with no branding keeps its initial, and a
  logo that cannot be read is noted in Evidence without affecting anything else. The
  PowerShell Graph function gains `-AsImage` and stays GET-only.
- **A release checklist for a real tenant.** [docs/RELEASE-CHECKLIST.md](docs/RELEASE-CHECKLIST.md)
  lists 17 checks to run on a test tenant before each release: consent, collection,
  the report, both themes, 768px, keyboard only, and the PowerShell collector. CI proves
  the engine against fixtures; only a live run caught the apps usage endpoint refusing
  JSON in October 2026.
- **Local portfolio mode.** Drop several snapshots or sessions at once and the app lists
  every client on one screen: spend realized, annual commitment, spend not switched on, seat
  waste and newly entitled controls not yet switched on, largest opportunity first. Files are
  grouped by tenant; the newest run is shown and compared with the one before it, so the
  change since the last review appears beside each client. Prices follow the client, from
  its newest session even when the newest run is a raw snapshot, and the page says when.
  A file that cannot be read is named and left out without losing the rest. Open a client
  for its full report and return with any prices changed. Totals say how many clients they
  cover when one has no figure, and never add different currencies. Download as CSV for
  your own tracking. Held only in the tab: nothing is stored or uploaded, and the page warns
  that every client is on screen.
- **Licences duplicated by another on the same account.** A 6th waste category: a licence
  whose every service plan the account already gets from another licence it holds, such as
  a standalone Defender for Office 365 Plan 1 seat on an E3 account after Microsoft added
  Plan 1 to E3 in July 2026. Removing it costs no security, so its whole price is the
  saving. When a dated packaging change explains the overlap, the account's line names it.
  Licences are tried cheapest first so 2 identical ones never both count, and a plan the
  tenant switched off does not stand in. No new permission. The sample tenant gains Alan's
  Entra ID P1 beside Microsoft 365 E3, $84 a year. Method in
  [Duplicated by another licence](docs/METHODOLOGY.md#duplicated-by-another-licence).
- **Over-provisioning is measured.** The 5th waste category. An account
  licensed for the desktop Microsoft 365 apps that used them on neither Windows nor Mac in
  90 days is counted, with what it did use. Accounts created inside the 90 days, and ones
  already counted as disabled, never signed in or inactive, are left out. A saving is
  priced only where removing a licence costs the account no security plan, which today is
  a standalone Apps for business seat held beside Office for the web and file storage.
  E3, E5, Business Standard and Business Premium are counted and not priced, because
  every cheaper licence drops a security plan. When a tenant hides names in usage reports
  the count is a floor and no accounts are listed. The sample tenant shows 2 accounts,
  both on E3. The waste CSV gains Seats is a floor and Note. Method in
  [Over-provisioned](docs/METHODOLOGY.md#over-provisioned).
- **A 6th permission, `Reports.Read.All`, optional.** Both collectors now read Microsoft's
  Microsoft 365 apps usage report for the last 90 days, keeping only whether each account
  used the apps on Windows, Mac, mobile and the web. It is the evidence for the
  over-provisioned waste category. Per-user rows also need a reports role such as Reports
  Reader, because Microsoft gives Global Reader tenant totals only. Without the permission
  or the role, nothing else changes and over-provisioning stays not measured. A
  registration made before this change needs the permission added and admin consent
  granted again; `New-AppRegistration.ps1` adds it when re-run. When a tenant hides names
  in usage reports, which Microsoft does by default, that is recorded and respected.
- **New in your licence.** A control the tenant has only because Microsoft recently added
  it to a licence the tenant already held is marked on Security features and the Roadmap,
  with a note naming the change, its date and how many of its controls are not deployed,
  and a filter to show only those. The first change listed is Microsoft's of 1 July 2026,
  which added Defender for Office 365 Plan 1 to Microsoft 365 E3 and Office 365 E3: a
  tenant on either suite alone sees Safe Links, Safe Attachments, impersonation protection
  and the rest of Plan 1's scored controls marked. A tenant that also holds E5
  or standalone Defender for Office was already paying for them and sees none. The
  controls CSV gains Newly entitled since and Newly entitled through. URL time-of-click
  protection, added to Office 365 E1 and Business Basic and Standard with no service plan
  to show for it, is reported under Not measured. Method in
  [Newly entitled](docs/METHODOLOGY.md#newly-entitled).
- **Since last review.** Compare the report on screen with an earlier run of the same
  tenant, from a snapshot or a saved session. A new view opens on what changed: spend
  realized, Secure Score, idle seat spend and annual commitment, then the controls that
  regressed, closed or improved, the licences bought or dropped, and seat-level waste by
  category. Both runs are priced the same way, so a price change never reads as something
  the tenant did, and a figure measured in only one run is marked not comparable rather
  than compared as zero. The board pack gains a page, the exports gain 2 sections and a
  `comparison` field in the JSON, and a session saved while comparing reopens on the
  comparison. Method in [Comparing 2 runs](docs/METHODOLOGY.md#10-comparing-2-runs).
- Dependabot version updates for npm and GitHub Actions, with a 7-day wait on new releases
  and 30 days for a major version. Security updates are unaffected by the wait.
- The app's licence inventory CSV carries the annual security budget, in a column whose
  header labels it an allocation, and the export README explains it. It was already in the
  PowerShell CSV and the app's JSON, but not in the app's CSV, which is the export most
  people take. Written to the cent.

### Removed

- The `risk` block in the configuration file (`annualLikelihood` and `impactUsd`). Nothing
  read it: every likelihood and impact comes from `risk-model.json`, so editing the block
  changed no figure, although the README said the file held the risk-model inputs. A
  config file that still has the block loads as before and the block is ignored, as it
  always was.

### Fixed

- Tables no longer spill out of their column. At about 950px wide every table overflowed
  by 22px and the comparison table by 51px, because each had a 620px minimum width. The
  sidebar now folds into tabs below 1040px rather than 860px, and the report works down to
  768px.
- 4 headline tiles sit 4 across or 2 by 2, never 3 and 1.
- "free to fix" under a figure in the capability table was clipped by 4px. It now wraps.
- **Keyboard access.** The "choose files" link on the landing page and in the portfolio
  could not be reached with Tab, because it was a label around a hidden input. It is now a
  button. A table box that scrolls, such as the capability table or the inventory at
  768px, can now take focus and is announced by its table's name, so it can be scrolled
  without a mouse.
- The board pack printed $0 for a waste category with nothing in it, and a waste total
  whose real seats were all unpriced could read $0 because an empty category's $0 was
  added in. An empty category now reads "None found", and is left out of the total.
- Over-provisioning was never measured against a real tenant. The Microsoft 365 apps usage
  report was asked for as JSON on Graph v1.0, which Microsoft documents but answers with
  HTTP 400 "JSON format is not supported". Both tiers now read it from the beta endpoint,
  the only one that returns JSON. The default CSV is no alternative for the browser app: it
  redirects to a download host the page is not allowed to reach.
- A tenant that approved an earlier version was never told this one asks for more. Sign-in
  succeeded on the permissions it already had, and the sections needing the new one
  quietly reported not measured. Now, after sign-in and before anything is read, the app
  names each permission the tenant has not approved, says what it is for, and offers
  **Grant admin consent and collect**, which opens Microsoft's consent screen with the full
  list. **Continue without it** collects as before, and that browser does not ask about
  the same permission again; it keeps the tenant ID and permission names in `localStorage`
  for this, and nothing else. The Connect page also counted 5 permissions where there are
  6.
- Declining Microsoft's consent screen ended in "Allow pop-ups for this site" instead of a
  report. The app retried sign-in with the 3 required permissions in a second window, and
  browsers block a window no click opened. Now the Connect page says the permissions were
  not approved and offers **Try again** or **Continue with what is already approved**. A
  browser that went on without a permission also stops asking Microsoft for it, so the
  consent screen does not return at every sign-in.
- The PowerShell report promised analysis it will never contain. Its "Still to come in
  this report" box, the feature realization note and 2 glossary entries named v1.0
  milestones (M2, M3, M4) for security features, the other waste categories, Secure Score,
  expected loss and the roadmap. All of these shipped in the browser app, and by design the
  PowerShell report covers spend only. The report now says so and links to the app, where
  the same snapshot opens. The samples are regenerated.
- The app's Overview listed 2 things as still to come that it already does: dollarized
  risk reduction and a remediation roadmap ranked by value against effort. Both are on the
  Roadmap page. The list now names only what is not built yet.
- The README screenshot script could report success while leaving every image as it was.
  Edge's launcher sometimes exits before the browser it started has written the image, or
  hands the capture to an Edge window already open, and the script took the clean exit as
  done. It now gives each shot its own browser profile outside the repository, waits for
  the image to arrive, and stops with an error naming the stale image if it never does.
- The app's CSV exports wrote any negative number as text. The guard against spreadsheet
  formulas prefixed every field starting with a minus sign, so -8 became '-8 and could be
  neither summed nor sorted. No v1.0 column held a negative figure, but the new change
  columns do. Numbers the tool computed are now written as numbers. Text from the tenant
  is still neutralised, including text such as "-5".
- The screenshot script no longer waits forever when headless Edge writes the image and
  then fails to exit. It stops after 90 seconds, and continues only if the image was
  written by that capture.
- CSV exports from both tiers wrote figures at full binary precision. The app's threat and
  roadmap sheets carried values such as 94829.26829268293, expected loss came out as
  42000.00000000001, and any price that is not a whole number of dollars put noise into
  every money column: 8.55 x 12 is 102.60000000000001. Money is now written to the cent,
  ratios to 4 decimal places and Secure Score points to 2, and the export README says so.
  The JSON exports keep full precision, and nothing in the model is rounded.
- Inactive accounts were measured against the date the report was opened, not the date
  the tenant was collected. The snapshot is fixed when it is read and
  the clock is not, so a saved session showed more inactive accounts every time it was
  reopened, and the test suite would have started failing on 23 November 2026 with no code
  changed. Inactivity is now measured back from the collection, and an account's detail
  reads "days before collection" rather than "days ago".

## [1.0.0] - 2026-09-14

First public release.

### Added

- **Spend realization.** Reads one Microsoft 365 tenant through Microsoft Graph and reports
  how much of the security capability the licences pay for is actually deployed, what the
  gap costs, and what to fix first.
- **Three ways in.** A synthetic sample tenant that needs nothing, browser sign-in with
  one-time admin consent, or a snapshot produced by the PowerShell collector for
  organisations that prefer to run code they can read.
- **Read-only by construction.** Every Graph call goes through a single function that
  hardcodes `GET` and exposes no method parameter. 5 delegated read-only scopes, and the
  guards reject any scope that is not `.Read` or `.Read.All`. Both tiers are checked, and
  the 2 test files must request the identical scope set.
- **Entitled versus deployed.** Every control Microsoft scores for the tenant, what
  entitles it, whether it is switched on, and the spend riding on it. Entitlement is
  derived from the tenant's own service plans rather than a hardcoded table of SKUs.
- **Secure Score as the only deployment evidence**, so the consent dialog stays short and
  every claim about deployment traces to something Microsoft measured.
- **5 categories of seat-level waste**, with the category that cannot be measured reported
  as *not measured* rather than as zero.
- **Expected loss and a ranked roadmap**, ordered by value against effort.
- **Live pricing.** Edit any price in the app and every dependent figure moves. A SKU the
  shipped table has never heard of can be priced inline, which is what makes a tenant with
  no priceable SKU analysable at all.
- **Exports.** A 6-page board pack for print or PDF, a single interactive HTML file that
  opens offline and reaches no external origin, JSON and CSV for finance, and session files
  that reopen with your negotiated prices intact.
- **Accessibility checked in CI.** Contrast computed from the design tokens for both
  themes, overlays as modal dialogs with focus trapped and restored, captions and column
  scopes on every table.
- **Documentation**: methodology, privacy, app registration, entitlement research with
  citations and confidence marks, security policy, and a contributor guide covering both
  code and reference data.

### Notes for this release

- **Prices are public list prices.** The table prices 44 SKUs and every entry carries its
  own source and confidence. 28 were checked against Microsoft's published pricing in
  September 2026, including the increase effective 1 July 2026. None of them is your
  contract rate. See [Where prices come from](docs/METHODOLOGY.md#2-where-prices-come-from).
- **The engine exists twice.** PowerShell collects, TypeScript computes, and parity tests
  assert the two agree to the cent on the same fixtures.
- **Stateless by design.** Snapshots are a convenience, not state. No run depends on a
  previous one, which is what keeps the future delta feature honest.

### Known limitations

- **Expected loss does not scale with tenant size.** Impact is a flat assumption, so a
  300-seat tenant and a 30,000-seat tenant carry the same per-threat impact figure. Tuneable
  in the risk model, and addressed properly in a later release.
- **Over-provisioned licensing is not measured.** Detecting a user on a richer licence than
  they use needs per-user service-plan activity, which the collector does not gather. The
  waste total is reported as a floor and the category says why.
- **14 of the 44 priced SKUs are unverified**, mostly the standalone Defender components,
  for which Microsoft withdrew public per-seat pricing. They carry seed values, are marked
  `unverified`, and should be overridden with the customer's actual rate.
- **The dollarized capability subset is smaller than the reported one.** Every control
  Secure Score scores for a tenant appears in the report; a capability earns a dollar figure
  only once its entitlement has been researched and cited, because a wrong mapping moves
  money silently.

[Unreleased]: https://github.com/Cloud-Harbor-Consulting-LLC/M365-Security-Investment-Report/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/Cloud-Harbor-Consulting-LLC/M365-Security-Investment-Report/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/Cloud-Harbor-Consulting-LLC/M365-Security-Investment-Report/releases/tag/v1.0.0
