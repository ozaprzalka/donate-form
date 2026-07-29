"""
One worked example so you can confirm the harness runs end to end.
Extend this file with your own coverage. The example below should pass
against a freshly started server.

Start the app in one terminal:
    flask --app app run

Then in another terminal:
    pytest
"""
import re
from playwright.sync_api import Page, expect

BASE_URL = "http://127.0.0.1:5000"


def test_one_time_donation_happy_path(page: Page):
    page.goto(BASE_URL)
    page.fill("#amount", "25")
    page.select_option("#currency", "EUR")
    page.check("input[name=interval][value=one_time]")
    page.fill("#email", "member@example.org")
    page.click("button[type=submit]")

    expect(page).to_have_url(re.compile(r".*/thanks\?id=ch_\d+"))
