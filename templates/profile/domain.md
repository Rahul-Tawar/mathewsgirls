# Domain — the rules every North Star and review respects

## Sensitive data
Never in logs, API responses, error messages, audit payloads, fixtures, test names, PRDs, tickets,
PR bodies, screenshots or chat. Mask in examples.
- <e.g. national ID numbers, tax IDs, bank account numbers, full card numbers, health data>
- <where they show up on screen — so screenshots get cropped: e.g. the "Applicant" panel on the case page>

## Money and precision
- <e.g. amounts are integer minor units / numeric(18,2) — never floats; rounding rule; currency handling>

## Tenancy and access
- <e.g. every query is scoped by tenant_id via scopeHelpers; scoping is not the same thing as roles>

## Migrations
- <tool, folder, both directions required, data backfills record what they wrote, audit rows are never updated>

## Glossary (terms Sonya should explain at Y2 when they're load-bearing)
| Term | Means | Don't confuse with |
|---|---|---|
| <…> | <…> | <…> |

## Edge cases worth probing on most tickets
- <e.g. legacy rows created before 2024 have null X>
- <e.g. a tenant with no subdomain>
- <e.g. migrated data from the old system>

## Things that cost money or write when you read them
- <e.g. the KYC lookup is a paid live call even in local dev>
- <e.g. GET /documents/:id generates and uploads a PDF if missing>
