# Story Remodeling Estimates

Tablet-first estimate app. Walk the job section by section (Bathroom, Kitchen, Painting…), tap quantities from the price book, and send a branded PDF by email or text.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## How it works

- **Data** lives on the device (browser storage). Use **Settings → Backup** to save a copy. Cloud sync comes in phase 2.
- **Price Book**: import the real price list as CSV (columns: `trade, name, unit, price`, optional `taxable, active, sections`). Prices are copied onto each estimate when added, so later price changes never alter sent estimates.
- **PDF** is built in the browser (@react-pdf/renderer). Two styles: Itemized, or No unit prices.
- **Text / Share** uses the tablet's share sheet with the PDF attached.

## Email setup (Vercel environment variables)

| Name | Required | Example |
|---|---|---|
| `RESEND_API_KEY` | yes | from resend.com |
| `EMAIL_FROM` | yes | `Story Remodeling <estimates@yourdomain.com>` |
| `EMAIL_REPLY_TO` | no | `office@yourdomain.com` |
| `APP_SEND_KEY` | no | any secret; enter the same value in Settings → Device send key |

Without these, the Email button shows a message and Share still works.
