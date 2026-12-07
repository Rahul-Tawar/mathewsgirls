# Domain — Acme Invoicing (fictional example)

## Sensitive data
- Customer tax IDs (`tax_id`), bank account numbers. Masked as `****1234` everywhere.
- On screen: the Customer panel on `/invoices/:id` shows the tax ID — crop it out of screenshots.

## Money and precision
- Amounts are integer cents (`amount_cents bigint`). Never floats. Currency is per invoice; no conversion.

## Tenancy and access
- Every query is scoped by `org_id` through `scopedRepo(orgId)`. Roles (`admin`, `billing`, `viewer`) are separate from scoping.

## Migrations
- Both directions. Backfills write to `migration_audit` so `down` can be exact. `invoice_events` is append-only: never UPDATE it.

## Glossary
| Term | Means | Don't confuse with |
|---|---|---|
| Dunning | the reminder schedule for unpaid invoices | collections (manual, out of scope) |
| Credit note | a negative invoice linked to an original | refund (money movement) |

## Edge cases worth probing
- Invoices imported from the old system have `number` prefixed `L-` and null `due_date`.
- An org with zero tax configuration.

## Things that cost money or write when you read them
- `GET /invoices/:id/pdf` renders and stores the PDF if it's missing.
- The tax-ID validator calls a paid API, even locally.
