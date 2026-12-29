<<<<<<< HEAD
# FreightDesk

MVP for AI driven CRM and logistics automation in freight brokerage: requirement to payment, with vendor
matching, AI voice and WhatsApp quoting, L1 rate suggestion, vendor lock-in, trip tracking, billing and
payment.

=======
<div align="center">
<img src="https://capsule-render.vercel.app/api?type=waving&color=0:020617,50:172554,100:2563eb&height=230&section=header&text=FreightDesk&fontSize=52&fontColor=ffffff&animation=twinkling&fontAlignY=38&desc=AI-Driven%20CRM%20and%20Logistics%20Automation%20for%20Freight%20Brokerage&descAlignY=62&descSize=16&descColor=bfdbfe" width="100%"/>
 🚛 FreightDesk
 
### Requirement to payment, automated end to end.
 
An MVP for AI-driven CRM and logistics automation in freight brokerage — vendor matching, AI voice and Tamil WhatsApp quoting, L1 rate suggestion, vendor lock-in, trip tracking, billing and payment, all in one system.
 
>>>>>>> 8541ca668dbfb044cdc5a5f0a919cd3cc83ece43
🌐 **Live Demo:** [FreightDesk](https://ai-crm-logistics.onrender.com/)
Built from the design document `AI_CRM_Logistics_POC.docx`.
 
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-07405E?style=for-the-badge&logo=sqlite&logoColor=white)
![WhatsApp](https://img.shields.io/badge/WhatsApp-Cloud%20API-25D366?style=for-the-badge&logo=whatsapp&logoColor=white)
![Twilio](https://img.shields.io/badge/Twilio-Voice-F22F46?style=for-the-badge&logo=twilio&logoColor=white)
 
</div>
---
 
## 🧩 What is FreightDesk?
 
Freight brokerage runs on manual phone calls, scattered WhatsApp quotes, and spreadsheets tracking vendor rates. **FreightDesk** automates the entire pipeline: AI-assisted requirement intake, weighted vendor matching, AI-driven quote collection over voice and Tamil WhatsApp, margin-aware pricing, vendor lock-in, trip execution, and billing — with a full audit trail throughout.
 
---
 
## ✨ Key Features
 
| Feature | Description |
|---|---|
| 🧠 **AI Requirement Intake** | Captures freight requirements and tracks them through pricing and trip lifecycle |
| 🎯 **Vendor Matching** | Scores vendors on route, service type, lane coverage, compliance and commercial fit |
| 📋 **Weighted Shortlisting** | Surfaces the most relevant vendors before outreach begins |
| 🗣️ **Voice & WhatsApp Quoting** | AI-driven quote ingestion with confidence scoring and anomaly flags, including Tamil |
| 💰 **Margin-Aware Pricing** | Sales pricing with customer confirmation before booking |
| ✅ **L1 Rate Validation** | Vendor acceptance flow feeding automated trip creation |
| 🚚 **End-to-End Trip Execution** | Dispatch → proof of delivery → invoice → receipt → vendor payout |
| 🎭 **Simulation Mode** | Realistic operational signals so the repo demos without live telephony |
| 🧪 **Testable Domain Logic** | Matching, parsing, aggregation and rate-card checks are unit tested |
 
---
 
## 🚀 Quick Start
 
```bash
npm install
npm run build
npm start            # API + client on http://localhost:4000
```
 
For development with hot reload:
 
```bash
npm run dev           # API on 4000, Vite on 5173
```
 
First boot creates `data/freightdesk.db` (SQLite) and seeds it with sample vendors, customers, rate card rows, and six requirements across every lifecycle stage.
 
> 💾 **Data survives restarts** — the working set is snapshotted to SQLite after every write and reloaded on boot. Delete `data/` to reset to the seed.
 
---
 
## 🔐 Accounts
 
| Email | Password | Role |
|---|---|---|
| `admin@freightdesk.local` | `admin123` | Administrator |
| `sales@freightdesk.local` | `sales123` | Sales |
| `ops@freightdesk.local` | `ops123` | Operations |
| `finance@freightdesk.local` | `finance123` | Finance |
 
Sessions are HttpOnly cookies with a configurable lifetime. Administrators can create users, reset passwords, deactivate accounts, and read the audit trail on the **Users and audit** screen.
 
> ⚠️ Change the seed passwords before deploying this anywhere shared.
 
---
 
## 📁 Project Structure
 
```text
shared/types.ts        Types shared by the API and the client
 
server/src/
<<<<<<< HEAD
  index.ts           Boot: open database, hydrate or seed, listen, persist on shutdown
  routes.ts          REST API: auth, requirements, quotes, trips, payments, admin, webhooks
  auth.ts            Password hashing (scrypt), sessions, role middleware
  db.ts              SQLite layer: schema, hydrate, snapshot persist
  audit.ts           Append-only audit log
  channels.ts        Outbound adapters (WhatsApp Cloud API, Twilio) with pure payload builders
  sarvam.ts          Sarvam Voice Agents price enquiry (allowlisted number only) and webhook parser
  simulation.ts      Outreach and lock-in timelines, inbound reply application
  seed.ts            Sample master data and demo requirements
  domain/            Matching engine, quote parser, L1 aggregation, rate card (unit tested)
web/src/             React client: landing, console screens, login, admin console
scripts/smoke_test.py  End-to-end suite: auth, admin, webhooks, full business flow
```

## Key features and project highlights

- AI-assisted requirement intake for freight brokerage workflows, including pricing and trip lifecycle tracking.
- Vendor matching based on route, service type, lane coverage, compliance, and commercial fit.
- Weighted shortlist generation to surface the most relevant vendors before outreach begins.
- AI-driven quote ingestion from voice and WhatsApp channels, with confidence scoring and anomaly flags.
- Margin-aware sales pricing and customer confirmation workflow before committing to a booking.
- L1 rate validation and vendor acceptance flow that supports automated trip creation.
- End-to-end trip execution from dispatch to proof of delivery, invoice, receipt, and vendor payout.
- Simulated real-world operational signals so the repo can be demoed without external telephony integrations.
- Testable domain logic for matching, parsing, aggregation, and rate-card checks to support ongoing iteration.

## How the pieces work

**Matching.** Hard filters on the fifteen vendor attributes, then a weighted score
(availability 30%, reliability 30%, price 25%, response 15%). Excluded vendors carry the reasons.

**Outreach.** Each shortlisted vendor gets an attempt on their preferred channel. In simulation mode (the
default) replies arrive on timers; in live mode the message is actually sent and the reply arrives on the
webhook. Either way the reply text goes through the same rules parser: `"38500, toll extra"`,
`"41k, all inclusive"` and `Rs. 39,500` all parse to a rate with a confidence score. Replies under
0.80 confidence or more than 30% off the rate card reference are flagged and cannot reach L1 until a sales
agent verifies them.

**Pricing.** L1, L2, average and spread over the usable quotes; customer price is L1 plus the agent's
margin. The design document's worked example reproduces exactly: L1 37,800, average 39,760, spread 4,200,
customer price 40,824 at 8%.

**Lock-in to payment.** Top three vendors are offered the job, first acceptance wins with vehicle and
driver details, the trip moves through seven statuses to paid, the invoice is raised at billing with the
customer's credit terms, and the vendor payout is tracked separately.

**Audit.** Every sign-in, outreach run, verification, price, order, trip change, payment and user
management action is recorded with the acting user and shown to administrators.

## Going live with real channels

Outreach stays in simulation mode until credentials are present (see `.env.example`):

- **WhatsApp**: set `WHATSAPP_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID`. Outbound messages go to the Graph
  API; inbound replies must be forwarded to `POST /api/webhooks/whatsapp` with the `x-webhook-token`
  header set to `WEBHOOK_TOKEN` (the GET handshake on the same path answers Meta's verify challenge).
- **Voice**: set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_FROM`. Calls are placed through
  Twilio reading the requirement script; a Twilio-formatted reply (`From`/`Body`) posted to
  `POST /api/webhooks/inbound` is parsed into a quote.

The payload builders and the inbound parser are unit tested; the calls themselves need real accounts and
have not been exercised against live providers from this machine.

### Sarvam AI price enquiry

The requirement screen has a **Call David Transportation** action. It places one Sarvam Voice Agents
outbound call to 6385106931 and asks for the best rate, toll treatment and vehicle availability. That
number is a hard allowlist: `isAllowedNumber` refuses every other number before any HTTP request is made,
so the shortlist outreach can never turn into a call to another vendor.

Set the `SARVAM_*` variables listed in `.env.example` and point `SARVAM_WEBHOOK_URL` at
`/api/webhooks/sarvam` (the webhook token is appended for you). Build the agent in the Sarvam dashboard
with these input variables - `origin`, `destination`, `cargo`, `weight_tonnes`, `vehicle_type`,
`body_size_ft`, `axle`, `loading_date`, `loading_time`, `question` - and one output variable,
`quoted_rate`, extracted as a number. The webhook's `final_agent_variables.quoted_rate` is used when
present; otherwise the English transcript is parsed with the same quote parser as every other channel.
David Transportation (6385106931) is added to the vendor master on boot when no vendor with that number
exists, so existing databases pick it up too.

## Tests

```
npm run typecheck     # server and client
npm test              # 49 unit tests: matching, parser, aggregation, rate card, db, auth, channels, Sarvam
=======
├── index.ts            Boot: open database, hydrate or seed, listen, persist on shutdown
├── routes.ts           REST API: auth, requirements, quotes, trips, payments, admin, webhooks
├── auth.ts             Password hashing (scrypt), sessions, role middleware
├── db.ts               SQLite layer: schema, hydrate, snapshot persist
├── audit.ts            Append-only audit log
├── channels.ts         Outbound adapters (WhatsApp Cloud API, Twilio), pure payload builders
├── simulation.ts       Outreach and lock-in timelines, inbound reply application
├── seed.ts             Sample master data and demo requirements
└── domain/             Matching engine, quote parser, L1 aggregation, rate card (unit tested)
 
web/src/                React client: landing, console screens, login, admin console
scripts/smoke_test.py   End-to-end suite: auth, admin, webhooks, full business flow
```
 
---
 
## ⚙️ How the Pieces Work
 
### 🎯 Matching
 
Hard filters on fifteen vendor attributes, then a weighted score:
 
| Factor | Weight |
|---|---|
| Availability | 30% |
| Reliability | 30% |
| Price | 25% |
| Response | 15% |
 
Excluded vendors carry their exclusion reasons.
 
### 📨 Outreach
 
Each shortlisted vendor gets an attempt on their preferred channel. In **simulation mode** (default), replies arrive on timers; in **live mode**, the message is actually sent and the reply arrives via webhook. Either way, the reply text goes through the same rules parser:
 
```text
"38500 podhum, toll extra"   →  parsed rate + confidence score
"ithu 41k"                   →  parsed rate + confidence score
"Rs. 39,500"                 →  parsed rate + confidence score
Tamil numerals               →  parsed rate + confidence score
```
 
Replies under **0.80 confidence** or more than **30% off** the rate card reference are flagged and need sales-agent verification before reaching L1.
 
### 💵 Pricing
 
L1, L2, average, and spread are computed over the usable quotes; customer price is L1 plus the agent's margin.
 
> **Worked example** (matches the design doc exactly): L1 = ₹37,800 · Average = ₹39,760 · Spread = ₹4,200 · Customer price = ₹40,824 at 8% margin
 
### 🔒 Lock-in to Payment
 
Top three vendors are offered the job → first acceptance wins (with vehicle and driver details) → the trip moves through **seven statuses** to paid → invoice raised at billing per the customer's credit terms → vendor payout tracked separately.
 
### 📝 Audit
 
Every sign-in, outreach run, verification, price, order, trip change, payment, and user-management action is recorded with the acting user and visible to administrators.
 
---
 
## 🌐 Going Live with Real Channels
 
Outreach stays in simulation mode until credentials are present (see `.env.example`):
 
**WhatsApp**
 
```env
WHATSAPP_TOKEN=...
WHATSAPP_PHONE_NUMBER_ID=...
```
 
Outbound messages go to the Graph API. Inbound replies must be forwarded to `POST /api/webhooks/whatsapp` with the `x-webhook-token` header set to `WEBHOOK_TOKEN` (the GET handshake on the same path answers Meta's verify challenge).
 
**Voice**
 
```env
TWILIO_ACCOUNT_SID=...
TWILIO_AUTH_TOKEN=...
TWILIO_FROM=...
```
 
Calls are placed through Twilio reading the requirement script. A Twilio-formatted reply (`From`/`Body`) posted to `POST /api/webhooks/inbound` is parsed into a quote.
 
> The payload builders and inbound parser are unit tested; the calls themselves need real accounts and have not been exercised against live providers from this machine.
 
---
 
## 🧪 Tests
 
```bash
npm run typecheck              # server and client
npm test                       # 45 unit tests: matching, parser, aggregation, rate card, db, auth, channels
>>>>>>> 8541ca668dbfb044cdc5a5f0a919cd3cc83ece43
python scripts/smoke_test.py   # 68 end-to-end checks against a running server
```
 
---
 
## 🚢 Deployment
 
The build is `web/dist` (static), served by the single Node process:
 
```bash
npm run build
PORT=4000 DB_PATH=/var/lib/freightdesk/freightdesk.db WEBHOOK_TOKEN=... npm start
```
 
- 💾 **Back up** by copying the SQLite file (WAL mode — safe to copy while the process is running via `sqlite3 .backup`, or stop the process first)
- 🛑 Termination signals persist the working set before exit
- 🐳 No Dockerfile included — the process needs **Node 22+** and no other system dependencies
---
 
## ⚠️ Known Limitations
 
- 📞 Voice replies via webhook carry transcribed text only — a live voice conversation (barge-in, DTMF) is out of scope for this MVP
- 🗄️ The store is a single SQLite file: one process, no clustering — move to PostgreSQL before running multiple instances
- 🔐 Lock-in acceptance is simulated even in live mode — it needs a real vendor confirmation flow (reply keyword or operator action) before going live
---
 
<div align="center">
## 👨‍💻 Author
 
### Shaik Abdullah Azam
 
**B.Tech Artificial Intelligence Student**
 
AI • Full-Stack Development • Automation
 
<a href="https://github.com/Azam-star">
<img src="https://img.shields.io/badge/GitHub-Azam--star-181717?style=for-the-badge&logo=github&logoColor=white"/>
</a>
</div>
---
 
## ⭐ Support
 
If you found this project interesting:
 
- ⭐ Star the repository
- 🍴 Fork it
- 🐛 Open an issue
- 💡 Suggest an improvement
---
 
<div align="center">
**From a freight requirement to a paid, delivered trip — automated.**
 
<img src="https://capsule-render.vercel.app/api?type=waving&color=0:2563eb,50:172554,100:020617&height=120&section=footer" width="100%"/>
</div>
