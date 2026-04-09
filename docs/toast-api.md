# Toast API Reference

Restaurant GUID: `d71a5a30-bec9-4152-ace3-394cbb79a227`  
Credentials: `TOAST_CLIENT_ID` / `TOAST_CLIENT_SECRET` in `.env`  
Base URL: `https://ws-api.toasttab.com`

---

## Authentication

**Every request** needs a Bearer JWT. Tokens expire after ~24 hours.

```js
POST /authentication/v1/authentication/login
Content-Type: application/json

{
  "clientId": "...",
  "clientSecret": "...",
  "userAccessType": "TOAST_MACHINE_CLIENT"
}

// Response
{
  "token": {
    "accessToken": "eyJ...",   // use this
    "expiresIn": 86400
  }
}
```

**Every subsequent request must include:**
```
Authorization: Bearer <accessToken>
Toast-Restaurant-External-ID: d71a5a30-bec9-4152-ace3-394cbb79a227
```

---

## Orders API

### List orders by date (returns GUIDs only)

```
GET /orders/v2/orders?businessDate=YYYYMMDD&pageSize=100
```

- `businessDate`: business day format `20260328` (NOT ISO date)
- `pageSize`: max 100 per page (use `page` param to paginate)
- **Returns: array of order GUIDs** (strings only, not full objects)
- You must fetch each GUID individually to get order details

```bash
# Example: get all order GUIDs for March 28 2026
curl "https://ws-api.toasttab.com/orders/v2/orders?businessDate=20260328&pageSize=100" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Toast-Restaurant-External-ID: d71a5a30-bec9-4152-ace3-394cbb79a227"
# ["cc3f6761-d72f-43af-...", "6ae0c1da-9c57-..."]
```

### Get single order (full detail)

```
GET /orders/v2/orders/{orderGuid}
```

Returns the full order object. Key fields:

```json
{
  "guid": "cc3f6761-...",
  "server": {
    "guid": "c95706d9-..."   // employee v2 guid — use for name lookup
  },
  "checks": [
    {
      "totalAmount": 55.51,           // DOLLARS (not cents)
      "appliedDiscounts": [],          // non-empty = hasComp
      "payments": [
        { "tipAmount": 10.00, "paidDate": "2026-03-28T22:14:00+0000" }
      ],
      "selections": [
        {
          "displayName": "Ribeye",
          "quantity": 1,
          "price": 42.00,
          "voided": false              // true = hasVoid
        }
      ]
    }
  ]
}
```

**Important notes:**
- `totalAmount` is in **dollars** (e.g. `55.51` = $55.51). Never compare against cents.
- `server.guid` is the **v2 employee GUID**. Match against `v2EmployeeGuid` in the employees endpoint.
- A single order can have multiple checks (split bills). Aggregate across all checks.
- Tip lives on `check.payments[].tipAmount` — not directly on the check.
- Void detection: `selection.voided === true` (voided items are still present, just flagged).
- Comp detection: `check.appliedDiscounts.length > 0`.
- `paidDate` on payments is the best proxy for "when the check closed."

---

## Employees API

### List all employees

```
GET /labor/v1/employees
```

Returns array of employee objects:

```json
{
  "guid": "a1cff136-...",           // v1 guid (NOT used in orders)
  "v2EmployeeGuid": "7d85fe41-...", // v2 guid — matches order.server.guid
  "firstName": "Claudia",
  "lastName": "Jeter",
  "deleted": false,
  "deletedDate": null,
  "jobReferences": [...]
}
```

**Important:** Orders reference the **v2 guid** (`v2EmployeeGuid`), not the v1 `guid`. Build your lookup map from `v2EmployeeGuid → name`.

```js
// Correct lookup map
const empMap = {};
for (const emp of employees) {
  if (emp.v2EmployeeGuid) {
    empMap[emp.v2EmployeeGuid] = {
      name: `${emp.firstName} ${emp.lastName}`.trim(),
      deleted: emp.deleted,
    };
  }
}
```

### Known non-server accounts to exclude

- `Default Online Ordering` — exclude from game modes

---

## Revenue Center / Job Filtering

To distinguish FOH from BOH:

- Check `jobReferences` on the employee — each job has a `guid`
- Fetch job list: `GET /config/v2/jobs` to get job names
- OR: use the `toast_employees.is_boh` flag set during the admin sync (the in-app employee sync already handles this — only add to game if `is_boh = 0`)

---

## Webhook Payload

When a check closes, Toast POSTs to our webhook:

```json
{
  "guid": "order-guid",
  "server": { "guid": "employee-v2-guid" },
  "revenueCenter": { "name": "Dining Room" },
  "numberOfGuests": 4,
  "checks": [...]   // same structure as orders API
}
```

Our webhook receiver: `POST /api/webhook/orders`  
Optional secret: `?secret=...` or `X-Webhook-Secret` header

---

## Common Patterns

### Fetch all orders for a shift (for simulation)

```python
# 1. Auth
token = get_token()

# 2. Get GUIDs
guids = requests.get(
    f"https://ws-api.toasttab.com/orders/v2/orders?businessDate={YYYYMMDD}&pageSize=100",
    headers=auth_headers(token)
).json()

# 3. Fetch each order individually (no bulk detail endpoint)
orders = [requests.get(f".../orders/{g}", headers=auth_headers(token)).json() for g in guids]
```

### Parse an order into game engine format

```js
function parseOrder(o) {
  let checkTotal = 0, tipTotal = 0, itemCount = 0;
  let hasVoid = false, hasComp = false, hasDessert = false;

  for (const check of o.checks || []) {
    checkTotal += check.totalAmount || 0;
    for (const pmt of check.payments || []) tipTotal += pmt.tipAmount || 0;
    if (check.appliedDiscounts?.length) hasComp = true;
    for (const sel of check.selections || []) {
      if (sel.voided) { hasVoid = true; continue; }
      itemCount += sel.quantity || 1;
      if (isDessert(sel.displayName)) hasDessert = true;
    }
  }

  return {
    toastEmployeeGuid: o.server?.guid,
    checkTotal,           // dollars
    tipPct: checkTotal > 0 ? tipTotal / checkTotal : 0,
    itemCount,
    hasVoid, hasComp, hasDessert,
  };
}
```

---

## Rate Limits & Gotchas

- No documented rate limit, but fetching 75+ orders individually is ~15-30s. Add 50-100ms delays if hitting limits.
- `pageSize=100` is the max for the orders list endpoint.
- For dates with >100 orders, paginate with `?page=2`, `?page=3`, etc.
- `businessDate` is the **local business date** (America/Chicago), not UTC. A 10pm Saturday order is date `20260328` even if UTC flips to Sunday.
- The orders list endpoint returns GUIDs only — there is no bulk "get all orders with full detail" endpoint. You must fetch individually.
- Employee `firstName`/`lastName` are NOT populated on the `order.server` object — always resolve from the employees endpoint.
