**API REFERENCE**

# POST /api/donations

Project: Lighthouse • Product, Engineering & Design (PED)
Last updated: 2025-11

---

Creates a donation charge.

## Request

Content-Type: `application/json`

| Field | Type | Required | Notes |
|---|---|---|---|
| amount | integer | yes | Amount in minor units (cents). Example: 2500 for €25.00 |
| currency | string | yes | One of EUR, USD, GBP |
| interval | string | no | one_time or monthly. Defaults to one_time |
| email | string | yes | Member email |

## Response

On success, returns `200 OK`:

```json
{ "id": "<charge_id>", "status": "succeeded" }
```

## Errors

Validation failures return `400 Bad Request` with an error code:

| Code | Meaning |
|---|---|
| missing_fields | A required field was absent |
| unsupported_currency | Currency was not EUR, USD or GBP |
| amount_out_of_range | Amount fell outside the accepted band |

---

*Ref: LH-Q3-DFORM-002 • Reference documentation. Treat any disagreement with the brief or the code as something to investigate.*