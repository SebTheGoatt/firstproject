# Post One Lawn Co. — project notes for Claude

Read this first in every new session. It carries the decisions made in earlier conversations so nothing
has to be re-explained. Keep it current: when the owner makes a new standing decision, add it here.

## The business
- **Post One Lawn Co.**, a d/b/a of **Semper Green LLC** (the legal name stays in the footer and policies until the
  Texas assumed-name filing is done). Veteran-owned lawn mowing based in Spring, TX.
- Lawn mowing is the main service (it matches the Google Business Profile's primary category, "Lawn care service").
  Bin cleaning and gutter cleaning are add-ons to a mowing visit. Holiday lighting is quote-only (Oct 15 – Jan 15).
- Promote the business, not the owner's backstory. No military role-play or jargon in customer copy.
- **Why it exists (owner, Oct 29 2026):** still an idea, with no launch date. The mission is jobs for veterans and for
  formerly incarcerated people rebuilding their lives (second-chance hiring), and a share of every price goes to
  charities for the community. Build toward that mission: steady, fair work; the giving stays in every price. Don't
  claim the hiring on the site until people are actually hired, and how to present second-chance hiring to customers is
  the owner's call.
- **Mission, in the owner's words (Nov 12 2026):** an organization that mows lawns and gives back to the kids and the
  future of the community: raising funds for Christmas gifts and for education, like paying for their Sophia Learning
  courses. Giving causes customers pick, kids first: holiday toy drive, education fund, VFW, NICU families
  (`app/charity.py` CHOICES; names in Render `CHARITY_*_NAME`). Still open and the owner's call, with advice: who
  holds and pays out the funds, how kids and students are chosen, and the legal form (the LLC is not a charity, so
  never say "tax-deductible" or "donate to us"; a 501(c)(3) partner or fiscal sponsor would allow that). Sophia
  Learning is named only as an example of the courses paid for: no partnership is claimed.
- Live site: https://property-dispatch.onrender.com (Render). The domain postonelawn.com is not bought yet.

## Other projects in this repo
- `goat-creations/`: **GOAT CREATIONS**, a separate open-source creative suite (not Post One). npm-workspaces
  monorepo: `packages/sebastina-core` (shared AI pipeline, Lago credits, x402 AI-crawler paywall) used by
  `apps/server`, `apps/desktop-tauri`, `apps/mobile-expo`, `apps/cli`, and the Python ComfyUI pack `apps/comfyui-goat`
  (catalog generated from core: `npm run catalog`); the Rust/egui editor is `apps/desktop-egui`.
  Phone-only use on mobile data = GOAT Cloud (`apps/cloud-node/setup.sh` on a rented GPU: ComfyUI + server on
  127.0.0.1, HTTPS front door via Cloudflare quick tunnel or Caddy `--domain`); the apps refuse http:// internet addresses.
  Its own README covers it; `cd goat-creations && npm install && npm test`. Post One's rules don't apply there.
  Its crawler paywall must never go on the Post One site, which welcomes AI search crawlers on purpose (GEO).

- `little-roar/`: **LITTLE ROAR**, the owner's dinosaur adventure game for kids (not Post One; its rules don't apply there).
  three.js, no build step; read its `README.md` and `CONTRACT.md` first. Private page:
  https://claude.ai/artifact/8ccJ9myRZtM2PvZvzrmApE (update that same page; upload only changed files). Owner's standing wishes:
  original characters only (helper pups and living toys, never the real brands), no gore, prayer and the Bible treated
  with reverence and never as a score, Mexican and American food, bosses that all feel different with no respawns,
  smooth play first. Credits for the CC BY models must stay in the game.
  **Centered on learning (owner, Dec 2026):** letters, numbers and colors are the heart of the game: hear it, see it, use it,
  remember it, get rewarded (`js/lessons.js` content, `js/learn.js` memory boxes). A wrong answer is never punished, no reading
  is needed, and lesson text uses plain letter shapes, never the storybook font. Weapons sound like toys, never like real guns.
  **Little Explorer (owner, Dec 2026):** a mode for about ages 2–4 (`js/tot.js`): touch to walk, one big button, no fighting, nothing scary or lost,
  never stuck, its own save with shared learning progress. New features must keep it that way.

## Code map (all code is in `property-dispatch/`)
- FastAPI app: `app/main.py`. Data: Supabase in production, `MemoryRepository` in tests.
- Prices: `app/pricing.py` (yield engine, add-ons). Areas and days: `app/zones.py`. Never hard-code a price,
  day or area in a page; read it from these.
- Server-rendered public pages: `app/local_pages.py` (area + neighborhood pages, sitemap, the shared `layout()`),
  `app/service_pages.py`, `app/about_page.py`, `app/legal_pages.py`.
- Static pages: `static/*.html` (home, book, crew, crew-dashboard, command, team, visit, pay). Spanish: `static/i18n.js`.
- Owner screen: `/owner/command` (`app/command.py` + `static/command.html`). Crew route screen: `/crew/dashboard`.
- Design system: `property-dispatch/DESIGN.md`. Public site = Post Green bands, Big Shoulders uppercase headlines.
  Work app (crew/owner) = bright daylight theme, flat, sentence case. The owner disliked the dark "matrix" look.
- Home page signature sections (Nov 2026 revamp; owner asked to stand out): `#how` = four steps beside a phone card
  quoting the real texts and the visit page (drawn example tiles, captioned "example"); `#why` = "The usual way /
  The Post One way" comparison, six rows, each a policy we keep, no competitor named. Keep both in sync with the
  texts (`app/notify.py`, `app/reminders.py`) and policies; `tests/test_home_page.py` checks the wording.
- Brand kit (private Claude design system built from the above): https://claude.ai/artifact/WNvx4f5pDcb9LnA5NMCUuc
  Build slides, social posts, ads and print from it. If styles.css or the logos change, re-sync it.

## Speed rules (from the full diagnostic)
- Home page: the area map (MapLibre + tiles) loads only when scrolled near; Google address autocomplete loads on the
  first touch of the address form. Keep heavy third-party scripts off the first paint.
- Nothing render-blocking in `<head>` except styles.css: `i18n.js` loads with `defer` (it translates at
  DOMContentLoaded anyway). Text filled in from an API keeps its space while loading (`.po-card-note.is-pending`),
  and scroll code reads layout in `requestAnimationFrame`, never synchronously during page load.
- Static files: `?v=<hash>` URLs are cached for a year; fonts/images/icons a week. New images get new file names.
- Display pages reuse "bookings that day" counts for 30s (`cached_count`); taking a booking always counts fresh.
- Route planning: exact Held-Karp up to 12 stops (milliseconds); OR-Tools above that with a scaled time budget.
- Crew route map: the day's area comes with the route (`RouteView.areas`, from the stops' zones) and is drawn as a
  solid green edge with a light veil outside, so an off-area stop stands out. 3D buildings from OpenStreetMap were
  dropped (0–3 houses per view in our areas); Overture Maps buildings cover them (1,351 in one Klein view, 358 in
  Colony Ridge) and are used on the owner's dispatch board.
- Owner dispatch board `/owner/dispatch` (`app/dispatch_board.py` + `static/dispatch.html`, "Dispatch" in the owner
  menu): the week (area, bookings vs quota, money), the day's real road path (OSRM multi-stop `route_path()`, kept in
  memory per built route; straight legs if OSRM is down), numbered stops, base, area outline, 3D Overture buildings
  (PMTiles `overturemaps-extras-us-west-2/tiles/<release>/buildings.pmtiles`, keyless, CORS-open; bump the release
  now and then), NOAA radar toggle, finish time vs closing ("Done by 2:37 PM · 2h 23m to spare"), visits not on the
  route with the reason, and Build/Rebuild, Rain day, Manifest and Move. Inspired by TopoExport.
  3D layer: the route as a raised ribbon (up close; the flat line hands over at zoom 14.5), stop pillars (taller = more
  minutes on site) and "Play the day": a truck drives the real path on a sped-up clock (~45 s per day), camera riding
  along at street level, stops lighting up as reached. Reduced motion keeps the camera still.
- Dispatch "day at a glance" (owner asked Nov 10 2026 for a better route and board): `app/route_insights.py` gives the
  board minutes and miles saved vs. booking order, share of working time on lawns, each stop's detour (the costliest
  is flagged: a neighbor's booking would pay for it), the day as a timeline to closing, and which stops to move when
  the day runs over. Travel times are fetched once per built route. Solver: 13+ stop days get a second pass
  (`polish()`: move/reverse stretches); benchmarks showed OR-Tools was already at an order it couldn't beat, so it's a
  10 ms safety net, not a speed-up. The order math is near its limit: further gains come from denser bookings.
- Work-app status colors (owner asked Nov 11 2026 for colors that read at a glance): green = earning/done, blue =
  travel/information, amber = worth a look, red = a real problem; always with words, never color alone. On the
  dispatch board now; table in `DESIGN.md`. Use the same meanings on any other crew or owner screen.
- Crew route screen uses the same status colors (Nov 12 2026): blue dashed line = still to drive, soft green pins =
  done, solid green pin with a dark ring = the stop you're on, white pins = to do; chips: green paid, amber cash to
  collect, blue ETA and travel. The big step button keeps its sun-readable colors.
- Rain radar on the route map ("Rain radar" toggle, remembered per phone; `/crew/dashboard?radar=1` from the owner's
  "Check the radar" link next to Rain day): NOAA nowCOAST WMS, keyless and CORS-open — MRMS base reflectivity
  (~4 min) + NLDN lightning density (~10 min), refreshed every 5 min, credited in the map attribution. Idea taken
  from God's Eye View (bilawalsidhu/gods-eye-view); its camera/flight/satellite layers were left out on purpose.

## Marketing, SEO and GEO
- Marketing hub `/owner/marketing` (`app/marketing.py`, `static/marketing.html`): this week's posts from live data
  (EN/ES), tagged links + QR codes (`?ref=<channel>-<area>`), printable yard sign / door hanger / flyer, and a
  scoreboard of bookings per channel. `static/site.js` keeps the visitor's source (ref, UTM, or Google / ChatGPT /
  Perplexity referrer) 30 days and the booking saves it in `jobs.source`. Only short labels, never personal data.
- Area map cards: `tools/make_area_cards.py` draws every street of each area (OpenFreeMap tiles, Post One colors,
  the mowed area outlined in brass) as `static/img/area-<slug>-<weekday>.jpg` (1200x630, the area and neighborhood
  pages' share image) and `-square.jpg` (posts; downloadable on the marketing hub). Re-run it when an area's boxes
  or day change; `tests/test_area_cards.py` fails until you do. Keep the OpenStreetMap credit on the cards.
- Service map poster: `tools/make_area_poster.py` (18x24 in, 150 dpi, JPEG + PDF) shows every area with its day and a
  QR code to `/?ref=poster`. File name = fingerprint of areas/boxes/days (`poster_path()`); re-run after a schedule
  change or once postonelawn.com is live (pass the new URL), so new prints carry the right link.
- GEO: `/llms.txt` (plain facts for AI assistants, live data), FAQPage data on home (parsed from the visible FAQ) and
  on each area page (`area_faq`), robots.txt welcomes AI search crawlers, `sameAs` from the *_URL profile settings.
- Repeat bookings: after a visit is done, the visit page shows "Book your next mow" → `/book?again=<code>`, which fills
  the form from `GET /api/visit/{code}/again` (name, phone, address, yard choice, yard type, add-ons; the code leaves
  the address bar at once). Price, area check, consent and payment run as for any booking; tagged `source=rebook`
  ("Repeat customer" on the scoreboard). Never put a "book again" pitch in the texts: SMS consent covers booking
  updates only.
- AI prompt pack on the marketing hub (`prompt_pack()` / `business_facts()` in `app/marketing.py`): six copy-ready
  prompts (review reply, customer reply, property-manager email, video caption, Spanish, weekly plan), each carrying
  live areas/days/prices/policy and the claim rules (insurance and background checks only when the settings say so).
  When a policy or fact changes, it changes there too. Inspired by prompts.chat; generic libraries don't know us.
- Owner numbers `/owner/numbers` (`app/numbers.py`, "Numbers" in the owner menu): KPIs from real bookings and routes
  (visits a week, average ticket, repeat customers, crew time on lawns, earned per crew hour, next 4 weeks booked,
  cancellations, giving), one mow's contribution after giving, card fee, crew pay, truck miles and supplies, break-even
  and owner-pay goal, a ±$10 price check and equipment payback. Cost assumptions are typed on the page and kept on that
  phone (localStorage). Planning numbers until 3 visits are done. The skill's `references/graduate-toolkit.md` maps the
  owner's MBA courses onto these decisions.
- Where to knock first `/owner/targets` (linked from the marketing hub): every Census block group in our areas ranked by
  owner-lived single-family homes, weighted by median income (ACS 5-year via Census Reporter, keyless; the Census API now
  needs a key). `tools/make_target_map.py` writes `static/data/targets-<fingerprint>.json` (neighborhood totals only);
  re-run after an area/box/day change (`tests/test_target_map.py` fails until you do) or when a new ACS release is out
  (each December). Plan copy uses EDDM ~$0.65/home all-in and 0.5–1.5% response (2026 industry estimates).
- SEO/GEO research `tools/seo_research.py` → `data/seo-research.json` (re-run monthly; `tests/test_seo_research.py`
  fails when areas change): Google search-box suggestions (EN/ES) × our towns, Stack Exchange how-to titles, NOAA
  1991–2020 normals per area (nearest of Houston IAH / Conroe / Cleveland stations), and a check of our sitemap pages.
  Obeys robots.txt (DuckDuckGo's /ac and NOAA's /data files are disallowed, so they're not used); no competitor sites, no
  results pages, no personal data. Feeds the area FAQ "When does grass grow fastest in X?", /llms.txt "Local climate",
  the prompt pack's first prompt "Answer what people search" and the hub's "What people search". Biggest gap (Nov 2026):
  St. Augustine and Bermuda mowing height and timing (24 searches); the crew's real cut heights are the owner's call
  before anything is published.
- Competitor scan `tools/competitor_scan.py` → `data/competitor-scan.json` (owner asked Nov 10 2026 to out-position
  other mowing services): one public landing page per competing business (the SITES list), read like a customer, robots
  obeyed. Saves totals only, never a claim about a named business (`--details` prints site rows for the owner). Feeds
  the hub's "How we compare online" and the prompt pack. First scan (8 pages): none name a set day or giving, 1 mentions
  texts, 1 offers Spanish; 6 ask for a quote first. "Combat" = clearer message; never reviews, attacks or naming a rival.
  The scan also showed our home page served "$–" and no Spanish to crawlers: the price is now filled in on the server
  (`home_page` in `app/main.py`) and the footer links `/?lang=es`. Spanish is still script-only: real Spanish pages
  crawlers can read are the next step if the owner wants the Spanish lane.
- Marketing agent `.claude/agents/post-one-marketer.md` (owner asked Nov 10 2026): drafts the weekly kit per outlet in
  EN/ES from the live facts and research, with tagged links; the owner posts. It never posts itself (no accounts or
  keys are connected, on purpose). Ask for it by name: "have the marketer write this week's kit".
- Scarcity and framing, honest only (owner asked Nov 15 2026 to "master framing and showing scarcity"): every count is
  live. `SCARCITY_SHOW` = 8 in `app/booking.py` is the one line for naming openings left (home page, booking form day
  list, area pages, weekly posts); `area_outlook()` gives each area page its next open day, the booking deadline,
  the next area day after it (what waiting costs: a week) and homes booked in the next two weeks (from 5,
  `NEIGHBORS_SHOW`). No fake timers, invented "spots left", "was" prices or "selling fast": FTC rules and trust.
- Market trends `tools/trend_scan.py` → `data/trends.json` (owner asked Nov 15 2026; re-run each quarter): Houston-metro
  housing permits, population (metro, Harris, Montgomery, Liberty), metro jobs, U.S. building-services jobs and Houston
  prices, all U.S. government data via FRED (robots allow it; BLS's own and Census Reporter's robots.txt now block
  automated visitors). Plain-sentence signals show on the hub's "Market outlook". First read: Liberty +31% and
  Montgomery +25% population in five years; 43.5k single-family permits a year (−13% y/y).
- Business plan (owner asked Nov 15 2026, to showcase): private page https://claude.ai/artifact/JK8LDTw3QhcJFnKFXTgMFo,
  built from the trend scan, the competitor scan, live prices and the Numbers page's default assumptions (all money
  figures labeled planning figures). Not committed: the repo is public. Update it when prices, areas or results change.
- Day-before reminder (`app/reminders.py`, from the route build in `run_nightly`): one text per booking ("we're coming
  tomorrow, likely between 9 and 11 AM; unlock the gate, pets inside; cancel free until the on-the-way text"), EN/ES,
  8 AM–9 PM only, never a pitch. Customer "Something not right?" on the visit page (`POST /api/visit/{code}/report`) lands
  with the crew's reports on the owner screen, shown to every finished visit next to the review button, never instead of
  it (no review gating, no discount for reviews: Google's rules). Both need `20261108000000_reminders_and_customer_reports.sql`.
- Crew "Report a problem" (`app/issues.py`): damage / equipment / access / delay with a photo; first item on the owner
  screen; email via Resend when set. Needs `supabase/migrations/20261028000000_issues_and_sources.sql`.

## Standing decisions
- **One area per day, enforced:** Mon Spring · Tue Klein · Wed New Caney & Splendora · Thu Colony Ridge ·
  Fri Cleveland & Plum Grove · Sat make-up only. Bookings on the wrong day are rejected; the route builder drops
  off-area stops.
- **Pay first, then we mow:** while Stripe is set up, bookings are card only (Apple Pay / Google Pay included) and paid
  at booking. Cash bookings are refused, and an unpaid card booking stays off the crew's route (`prepay_required`
  in `app/config.py`; `unpaid_card()` in `app/nightly.py`). The owner screen marks them "Not paid yet".
- **Working hours:** Mon–Fri 8 AM–5 PM, Saturday 8 AM–2 PM (make-ups only), Sunday off. The crew leaves base so
  the first lawn is mowed at 8:00 (`first_mow_time`); the 5 PM booking cutoff and route build stay. Published to
  Google from `weekday_hours` / `saturday_hours` in `app/config.py` — keep the Google Business Profile matching.
- **Refunds (terms effective Oct 22, 2026):** cancel free until the "crew on the way" text (the app closes online
  cancel then); after it, no refund. Light rain: we mow; lightning/heavy rain/soft ground → make-up day (usually
  Saturday) or full refund. Locked out (gate, loose pet, blocked lawn): unreached parts not refunded. Hazards we
  find: return visit or partial refund. Price is locked: never charge a card more on site without the customer's OK.
- **Pre-orders before launch:** `LAUNCH_DATE` (Render, e.g. 2027-03-01) opens the booking window on opening day and
  runs the 60-day horizon from there, so every booking until then is a pre-order: same price, area day and pay-first
  rules, free to cancel until the "on the way" text. Home and booking pages say "Opening day · pre-order now"; the
  public count shows only from 5 real pre-orders (`PREORDER_SHOW_MIN`); the owner sees the exact count on the
  marketing hub, and this week's posts point at opening week. Blank = ordinary booking.
- **Storm mode (crisis plan):** `CLOSED_UNTIL` (+ optional `CLOSED_NOTE`) in Render closes service through that date:
  a notice tops every page (`storm_banner()`), closed days are refused, booking starts the day after, and the owner's
  Today screen counts booked visits inside the closure (move each day with Rain day, which texts customers). It turns
  itself off after the date. Use it for hurricanes, flooding and freezes; single bad days stay with Rain day.
- **Neighbor discount (option A):** 5% off the mowing with 2–4 customers booked within half a mile, 10% with 5+.
- **Nothing is free (owner, Oct 2026):** no free mows. Giving = the cause share of every paid mow, an optional
  round-up on the pay page (to the next $5, all to the customer's cause), and "Sponsor a neighbor's mow" (add-on at
  full YIELD_BASE price, taxed). `/community` (`app/community.py`) shows real totals and takes private nominations;
  the owner books a sponsored mow on `/owner/community` only against a paid, unused sponsorship, after calling the
  neighbor (consent box), on their area's day (`payment_method = sponsored`, $0 due). Never show nominee details publicly.
- Pages only for places we actually mow. No near-duplicate town-swap pages.
- The business phone number stays off the site unless the owner sets `BUSINESS_PHONE`.
- Ciro stays in the pending founders list until the owner says otherwise.

## Hard rules
- Never ask the owner to paste secrets in chat (Supabase, Stripe, Twilio, VAPID, Resend, crew token). Secrets live
  only in Render's environment settings.
- The repo is public: never commit customer names, addresses or phone numbers.
- Photos never keep camera metadata (GPS would reveal a customer's home): `normalize_photo()` in `app/media.py`
  strips EXIF/XMP/text on every upload. Any new photo route must go through it.
- No claims that can't be backed up: insurance, background checks and ratings show only when the owner's settings
  say they're true. No fake stats, reviews or addresses.
- No model names in commits, PRs or code.

## The standard (skill)
- `.claude/skills/post-one-standard/` is how every request is handled, owner's standard since Oct 2026: intake
  (reel fetch, frames, transcript), privacy gate, business lens, verdict, build, prove (demo server + page check),
  ship, report, remember. Its `references/reel-log.md` lists everything the owner has sent and what was decided;
  add a row for each new item. When the owner says "make it a skill" / "this is the standard", update or add a skill.
- Status pane mod `.claude/mods/post-one-status/` (Claude Code mod, owner asked Oct 28 2026): tests, branch and merge
  state, and the owner's to-dos from this file, beside the chat; `/post-one` reopens it. When the owner asks for it in a
  new cloud session: load the plugin-authoring skill, copy the folder into the session's dev-mods folder (its WHERE TO
  WRITE IT), and the app asks once to turn mods on. Keep the to-dos section heading as is: the pane reads it.

## How work ships
- Develop on `claude/property-service-routing-jntyoz`; open the PR into `claude/veteran-gibill-platform-NAd4k`.
  When the owner says "Merge" (or gives a direct request), create the PR, merge it, then reset the branch:
  `git fetch origin claude/veteran-gibill-platform-NAd4k && git checkout -B claude/property-service-routing-jntyoz origin/claude/veteran-gibill-platform-NAd4k && git push -f origin claude/property-service-routing-jntyoz`
- Before shipping: `cd property-dispatch && python3 -m pytest -q` (all tests must pass). For page changes, also check
  the page in a browser at 1440 / 768 / 390px and run an axe-core accessibility pass.
- Test convention: `tests/conftest.py` relaxes the area-day rule unless a test is marked `area_days`.

## Owner's open to-dos (outside the code)
- Render env: `LIABILITY_COVERAGE` only once insured; `BUSINESS_EMAIL`, Stripe and Twilio keys.
- File the Texas assumed-name certificate (Form 503) for Post One Lawn Co.
- Buy postonelawn.com and point it at Render.
- Google Search Console: add the site (URL prefix, HTML tag method: paste only the code into Render
  `GOOGLE_SITE_VERIFICATION`), verify, submit `/sitemap.xml`. Same for Bing Webmaster Tools (`BING_SITE_VERIFICATION`;
  Bing feeds Copilot and ChatGPT search). The go-live page (`/owner/readiness`) tracks both. Google Business Profile: primary category
  "Lawn care service", website link, ask first customers for reviews.
- Stripe public business name and statement descriptor → Post One.
- No launch date yet (Oct 29 2026): leave `LAUNCH_DATE` blank until there is one. When there is, set it in Render with
  Stripe live first, so pre-orders are paid; Houston mowing restarts mid-to-late March.
- Before hiring: look into the Work Opportunity Tax Credit (veterans and people with a felony record; certify each hire
  with the Texas Workforce Commission within 28 days of the start date). The IRS lists it for hires who began work by
  Dec 31, 2025 (checked Nov 15 2026): confirm Congress extended it before counting on it and the free Federal Bonding Program for
  second-chance hires. Crew pay and classification (W-2 vs contractor) is the owner's call; get advice first.
- Delete the mock bookings from testing.
- Run `supabase/migrations/20261028000000_issues_and_sources.sql` (problem reports + booking sources).
- Run `supabase/migrations/20261029000000_community.sql` (sponsored mows + nominations).
- Run `supabase/migrations/20261108000000_reminders_and_customer_reports.sql` (day-before texts + customer reports).
- The live site is suspended in Render ("suspended by its owner", seen Nov 8 2026). While it is, Google, Bing and AI
  assistants can't read any page. Resume it when ready (Render → the web service → Resume).
- Decide the crew's mowing heights (St. Augustine, Bermuda) so the top search gap can be answered on the site.
- Giving, before any money is raised in its name: decide who holds and pays out the toy and education funds and how
  recipients are chosen; ask an accountant or attorney about a 501(c)(3) partner or fiscal sponsor. Optional Render
  settings to name specific programs: `CHARITY_TOYS_NAME`, `CHARITY_EDUCATION_NAME`.
- Claim the same name, hours, site and service area on Bing Places, Apple Business Connect, Yelp and Nextdoor (AI
  assistants pull from these); set the *_URL profile settings in Render as each one goes live.

## Market notes (Oct 2026 research, public sources)
- Houston-area mowing commonly quotes ~$35–$55 a visit for typical lots (marketplaces advertise "from $19"; GreenPal
  shows ~$39 average in Cleveland). Post One's base is $75 before tax: position on reliability (set day, upfront
  price, texts, photos, pay-first refunds) or revisit the base price — owner's call.
- Competitors are mostly solo crews on directories plus marketplaces (LawnStarter, GreenPal, Lawn Love). "Texas
  Veteran Lawn Service" also brands as veteran-owned in Spring. Colony Ridge / Plum Grove have no dedicated
  providers online, and Spanish-language marketing is an open lane there.
- Lessons from failed home-service startups (startupgraveyard.io): Homejoy kept ~25% of customers past month one and
  <10% past six, lost workers to clients going direct, expanded too fast and was sued over worker classification;
  Exec had high worker turnover, spiky demand and tried to do too many things. Post One's answers: repeat bookings in
  one tap, one area a day, mowing first, no expansion beyond our areas. Crew pay/classification is the owner's call.

