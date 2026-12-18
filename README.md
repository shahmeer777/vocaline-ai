# VocaLine AI

A voice and text receptionist demo for eight fictional businesses. Try a conversation, confirm an appointment request and teach a receptionist how to answer common questions.

Run `npm ci` on a fresh checkout, then `npm run dev -- --hostname 127.0.0.1 --port 3210`. Open http://127.0.0.1:3210. Use `npm run build` and `npm start` for a production build.

## Teach your first answer

1. Open [Receptionist training](http://127.0.0.1:3210/training) and choose BrightSmile Dental.
2. Enter “Is there parking?” and “Yes, there’s a free lot behind the clinic.” Select **Publish answer**.
3. Open the live demo, choose Dental Clinic, select **Try text chat** and ask the question. Edit the saved answer and ask again.

Each business has a separate FAQ list and public profile. The standard demo chat and browser voice flow check approved answers before calling a model. Booking confirmations are handled separately. For other wording, keyword retrieval supplies up to four relevant excerpts to the configured model. This does not retrain a model. Hosted third-party voice agents use their own settings. Treat every published answer as public.

Select **Business profile & PDF** to enter notes or import selectable text from a PDF. Review the draft before publishing. Extraction happens in the browser, and only the reviewed text is saved. Scans require separate OCR. Limits are 5 MB, 25 pages and 24,000 characters per profile. The starter PDFs are static examples. Changing a profile does not edit existing FAQ answers or the built-in service menu.

To populate a fresh demo on Node 24, run `node --env-file=.env.local starter-guides.cjs --seed` with Turso configured. For local SQLite, run `node --conditions=development -e "process.env.NODE_ENV='development';process.argv.push('--seed');require('./starter-guides.cjs')"` without Turso credentials. Seeding skips existing records and restores missing starter questions.

Development uses SQLite in `.private/vocaline.db` until both `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` are set. Restart after changing settings. The training screen shows the active database. Local answers stay local when switching databases. Turso needs a database-scoped read/write token. It stores FAQs, public profiles and fictional reservations.

Keep development bound to loopback. On a hosted site, configure Turso and set a random server-side `TRAINING_SECRET` of at least 32 characters. The owner enters that secret at `/training`. Without it, hosted editing is locked. This is a single-owner portfolio demo. Use separate authenticated accounts and business permissions before onboarding independent customers.

Run `node --env-file-if-exists=.env.local verify-training.cjs` on Node 24 with Chrome and the local development server running. This creates and removes a temporary FAQ in the selected database.

## Try the receptionist

Select any sample business and ask for prices or use the booking prompts. Use fictional information. The CRM preview uses pattern matching on the conversation, so check its interpretation of free text. Reset or change business to clear it. No external CRM, telephony forwarding, messaging channel or calendar is connected by default.

The built-in chat streams scripted replies. In Windows development mode the server generates local speech with System.Speech when no hosted voice is available. Other environments fall back to browser speech synthesis. The demo requests microphone access before the greeting so callers can interrupt it. Run `node setup-speech.cjs` for the local Whisper model. When GROQ_DEMO_AUDIO=true and a Groq key is set in development, speech clips go to Groq Whisper Large V3. The app translates non-English transcripts to English for the booking workflow. Local fallback uses English input. If unavailable, browser speech recognition can use its own cloud service. The app processes audio in memory and sends each phrase after about one second of quiet. Run `node verify-local.cjs` on Windows with Chrome to test generated English speech and desktop navigation. If unavailable, use the typed fallback. Run `node check-chat.mjs` on Node 24 to check service matching and off-topic replies.

## Optional integrations

For text replies only, set GEMINI_API_KEY and/or GROQ_API_KEY in .env.local using free-tier projects. Gemini 3.1 Flash-Lite runs first. Groq GPT-OSS 20B handles outages or quota errors, then scripted replies take over. These providers receive recent conversation text and the selected business profile. Use fictional details only. Leave all paid credentials blank. Run node verify-providers.cjs to check routing offline.

Copy .env.example to .env.local and restart the server. Keep private keys on the server. A configured OpenAI key enables streamed responses and voice synthesis. ElevenLabs takes priority for synthesis. Set VOICE_PROVIDER=realtime for direct OpenAI WebRTC calls. Vapi auto mode needs a public key plus a hosted assistant ID. Include {{business}} in the assistant system prompt so it receives the selected persona. Hosted calls use the provider's conversation engine.

Consultation requests append to .private/consultations.jsonl on a writable local server. For deployment set CONSULTATION_WEBHOOK to an HTTPS endpoint accepting JSON with name, email, business, time and created. The confirmation acknowledges receipt only. Connect an email or calendar workflow at the receiving endpoint if needed. Before public deployment, configure request quotas, provider spend limits and a privacy notice appropriate for your data processing.

## Verification

With Chrome installed, run `node verify.cjs` against the running local server on port 3210 with empty provider keys. It uses Playwright, a simulated microphone, and a stub for form submission. Screenshots go to .next. Run `npm run build` to check TypeScript and production compilation.

For voice, choose **Wait until I press Send** for manual turns. Manual mode allows editing a transcript before sending it. The browser fallback waits 1.25 seconds after recognition finishes a phrase. **Appointment history** keeps up to 30 private reservation links per tab. Closing the tab or clearing history loses those links. The database bookings remain until cancelled. Use fictional details. With the dev server running on port 3210 and no hosted voice keys, run `node verify-voice.cjs` to exercise simulated speech fragments, manual sending and booking history.

## Demo calendar

Open [Calendar](http://127.0.0.1:3210/calendar) with the same training key. Choose a business and week, then select a day. Refresh to pull the latest bookings. Each reservation occupies one 30-minute slot in America/Chicago, including multi-service visits. The internal calendar is independent of real businesses, Google Calendar and email. The conversational flow supports weekdays, today and tomorrow. The date picker supports moving bookings up to a year ahead.

Only use fictional details. The owner can see all businesses. Callers can change or cancel from Appointment history with a private per-booking token. Cancelled records remain visible for audit. For a public launch, add abuse controls, customer authentication, retention limits and per-business owner authorization.

Run `node --env-file=.env.local verify-calendar.cjs` with the development server and Chrome to exercise the private calendar, concurrent bookings and cancellations. Run `node verify-services.cjs` and `node verify-voice.cjs` with free Tuesday test slots for the demo conversation checks. These tests create fictional reservations and cancel them on success.
