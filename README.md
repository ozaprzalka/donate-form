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
