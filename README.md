# WhatsApp AI Chatbot Template

A production-ready WhatsApp chatbot with multi-agent AI routing. Auto-replies to customers, takes orders, captures leads, and handles FAQs — all inside WhatsApp.

## Features

- **24/7 Auto-Reply** — Answers FAQs about pricing, hours, location, services
- **Order & Booking Intake** — Customers can place orders via WhatsApp
- **Lead Capture** — Saves customer details for follow-up
- **Multi-Agent AI** — Separate agents for sales, support, and logistics
- **Multi-Language** — English, Malay, Mandarin support
- **Interactive Menu** — Tap-to-select UI for WhatsApp

## Tech Stack

- Node.js + Express
- Twilio WhatsApp API
- OpenAI (GPT-4o-mini) for intelligent routing
- In-memory session store (easy to swap for Redis/Postgres)

## Quick Start

```bash
git clone https://github.com/haoyuan1313/whatsapp-bot-template
cd whatsapp-bot-template
npm install
cp .env.example .env
# Add your Twilio + OpenAI keys to .env
npm start
```

## Environment Variables

| Variable | Purpose |
|----------|---------|
| `TWILIO_ACCOUNT_SID` | Twilio account |
| `TWILIO_AUTH_TOKEN` | Twilio auth token |
| `OPENAI_API_KEY` | OpenAI API key |
| `PORT` | Server port (default 3000) |

## Architecture

```
POST /whatsapp → Orchestrator → Router (AI)
                                    ├── Sales Agent (pricing, catalog)
                                    ├── Support Agent (FAQs, help)
                                    └── Booking Agent (orders, scheduling)
```

## Customization

Edit `services.json` with your business catalog — the bot reads from it as source of truth.

## Need It Set Up For You?

Don't want to deal with code? I'll set up and deploy this for your business.

**$10 — 24-hour delivery**
**Buy now:** https://botworks-buy.vercel.app/buy.html
**Live demo:** https://botworks-landing.vercel.app

Includes Twilio sandbox setup, customization for your business, and 7 days of support.

## License

MIT
