"""
Avaaz QA exercise: donation submission service.

Run with:
    flask --app app run

The `payments` object below is an in-memory stand-in for our real payment
provider wrapper. It does not talk to the network and stores nothing. Treat it
as a faithful mimic of how the real provider behaves.
"""
from flask import Flask, request, jsonify, render_template

app = Flask(__name__)

SUPPORTED_CURRENCIES = {"EUR", "USD", "GBP"}
MIN_AMOUNT = 5
MAX_AMOUNT = 10000


# --- Fake payment provider (do not modify) -------------------------------
class Charge:
    _counter = 1000

    def __init__(self, amount, currency, interval, email):
        Charge._counter += 1
        self.id = f"ch_{Charge._counter}"
        self.amount = amount
        self.currency = currency
        self.interval = interval
        self.email = email
        self.status = "succeeded"


class _Payments:
    VALID_INTERVALS = {"one_time", "monthly"}

    def create_charge(self, amount, currency, interval, email):
        # The real provider rejects intervals it does not recognise.
        if interval not in self.VALID_INTERVALS:
            raise ValueError(f"unknown interval: {interval!r}")
        return Charge(amount, currency, interval, email)


payments = _Payments()
# -------------------------------------------------------------------------


@app.route("/")
def index():
    return render_template("donate.html")


@app.route("/thanks")
def thanks():
    return f"Thank you. Donation id: {request.args.get('id', 'unknown')}"


@app.route("/api/donations", methods=["POST"])
def create_donation():
    data = request.get_json(silent=True) or {}
    amount = data.get("amount")
    currency = data.get("currency", "EUR").upper()
    interval = data.get("interval", "one_time")
    email = data.get("email", "").strip()

    if amount is None or not email:
        return jsonify({"error": "missing_fields"}), 400

    amount = float(amount)

    if currency not in SUPPORTED_CURRENCIES:
        return jsonify({"error": "unsupported_currency"}), 400
    if amount < MIN_AMOUNT or amount > MAX_AMOUNT:
        return jsonify({"error": "amount_out_of_range"}), 400

    amount_minor = int(amount * 100)
    charge = payments.create_charge(
        amount=amount_minor,
        currency=currency,
        interval=interval,
        email=email,
    )
    return jsonify({"id": charge.id, "status": charge.status}), 200
