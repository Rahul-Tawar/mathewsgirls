# Lessons — Acme Invoicing (fictional example)

- **New invoice field:** add it to `toInvoiceDto`, the CSV export (`exportInvoices.ts`) and `web/src/api/types.ts`. (INV-212)
- **Invoice numbers:** never strip prefixes positionally (`slice(2)`); use `parseInvoiceNumber`. (INV-340)
