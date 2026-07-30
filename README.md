# Avaaz QA Exercise: Donation Form

Thank you for taking the time to look at this exercise. This should take roughly two hours. We are not looking for exhaustive coverage; we are looking at how you think and the quality of your tests and documentation.

## What's in here

- `app.py` — a small Flask service exposing `POST /api/donations`, plus a form page at `/`
- `templates/donate.html`, `static/donate.js` — the front end that submits the form
- `tests/test_donate.py` — one worked Playwright test so you can confirm the harness runs
- A product brief and an API reference document, supplied alongside this pack

The `payments` object in `app.py` is an in-memory stand-in for our real payment
provider. It does not touch the network, you do not need real credentials.

## Running it

```bash
pip install -r requirements.txt
playwright install chromium
```

Then start the server in one terminal:

```bash
flask --app app run
```

And run the tests in another:

```bash
pytest
```

The example test should pass against a freshly started server. 

## What we'd like back

1. **Test approach.** Provide end-to-end tests for this sample app in Playwright; you can stub functionality as necessary. 
2. **Findings.** List every issue you find across the code, the brief, and the API reference. For each one: tell us where it lives, the impact on users, and whether it should block release. 
3. **Priority & Triage.** What would you need clarify with the PM or engineers before writing tests? In what order would you fix what you found, and why? 
   
If you used AI tools at any point, tell us. You will be asked to explain your approach here if you get through to the next round of interviews.

## TypeScript test suite

The Python example test in `tests/` is unchanged and still runs with `pytest`.
Additional API and end-to-end tests are written in TypeScript with Playwright
and live in `tests/e2e/`.

### Prerequisites

- **The Python setup above must be done first.** The Playwright config starts
  the Flask app automatically, so `pip install -r requirements.txt` needs to
  have been run.
- **Node.js 18 or newer.** Check with `node --version`. If it is not installed,
  get the LTS build from https://nodejs.org or run `brew install node`. npm and
  npx come bundled with it.

### Install

```bash
cd tests/e2e
npm install
npx playwright install chromium
```

The second command downloads the browser binary Playwright drives. It is
separate from the npm package and is required — tests will not run without it.

### Run

All commands are run from `tests/e2e`:

```bash
npm test                 # everything
npm run test:api         # API tests only
npm run test:ui          # browser tests only
npm run test:watch       # interactive mode
npm run report           # reopen the last HTML report
```

The Flask server starts automatically — the config runs
`python3 -m flask --app app run` from the repository root. If the server is
already running it is reused instead, and the command is never invoked. If
`python3` is not the correct command on your machine, adjust
`webServer.command` in `tests/e2e/playwright.config.ts`.

### Layout

```
tests/e2e/
├── playwright.config.ts
├── fixtures.ts             # provides a ready DonatePage to each test
├── pages/
│   └── donate-page.ts      # locators and form helpers
├── api/
│   └── donations.test.ts   # POST /api/donations
└── ui/
    └── donate-form.test.ts # browser-driven form flows
```

### A note on failing tests

The suite currently reports **28 passing and 22 failing**. The failures are
deliberate: those tests assert the behaviour described in the brief and the API
reference rather than the behaviour currently implemented. Each one carries a
comment naming the issue it documents — see [FINDINGS.md](FINDINGS.md).
