# Personal Health Manager

A React + Vite patient-care experience with an `/api` serverless proxy for n8n and Smallest.ai. The proxy keeps credentials and webhook URLs out of browser code.

**Product brief:** Empower patients for a better healthcare experience. Designed for anyone who needs quick advice, an appointment, or a way to share feedback. Today, people often rely on phone calls, clinic visits, or paper forms. Smallest.ai subscription cost depends on usage and the selected plan; verify current pricing before deployment.

## What it does

- **AI consultation:** chat or dictate symptoms, see a conversation summary and general guidance. Emergency red flags trigger immediate emergency-care guidance. OTC options are limited to general guidance for mild symptoms for the first three days; persistent or worsening symptoms should be reviewed by a doctor.
- **Appointment scheduling:** chat with an assistant, collect name, reason, preferred date and time, then submit a request to an optional n8n appointment webhook.
- **Feedback:** submit feedback for n8n classification as Complaint, Appreciation or Suggestion and email routing. Configure those classification and email steps in your n8n workflow.

This is a hackathon demo, not a medical device or clinical service. It does not diagnose, provide individualized treatment, or replace a clinician. The appointment integration submits a request; it only confirms what the configured workflow actually returns.

## Requirements and setup

- Node.js 18 or later
- Vercel CLI (`npm install --global vercel`)
- A reachable n8n instance with a feedback workflow; an appointment workflow is optional
- Smallest.ai API account with access to the Electron chat-completions model

```sh
npm install
cp .env.example .env
```

Set the server-only environment variables in `.env` for local development (do not use `VITE_` prefixes):

- `N8N_FEEDBACK_WEBHOOK_URL` — feedback webhook. The supplied localhost URL is for an n8n running on the same machine.
- `SMALLEST_API_KEY` — the Smallest.ai API key. The server defaults to `https://api.smallest.ai/waves/v1/chat/completions`.
- `SMALLEST_API_URL` — optional override for the chat-completions endpoint.
- `SMALLEST_MODEL` — optional model identifier (defaults to `electron`).
- `N8N_APPOINTMENT_WEBHOOK_URL` — optional booking-request workflow webhook.

The proxy sends the Smallest.ai Electron API an OpenAI-compatible JSON body with `model` and `messages` (including a server-side system prompt) and reads `choices[0].message.content`. Chat voice input/output uses browser speech recognition and speech synthesis; the recognized text and AI conversation are sent to the server proxy. Browser speech support varies by browser. Keep the API key and webhook URLs out of frontend variables.

Your feedback n8n workflow should accept `{ name, email, feedback, source }`, classify `feedback` as Complaint, Appreciation or Suggestion, then email the relevant team. Its webhook response is passed through to the UI. The optional appointment workflow receives `{ name, reason, preferredDate, preferredTime, source }`; return an acknowledgement only after the workflow has handled the request.

## Run locally

```sh
npm run dev
```

Open the Vite local URL (usually `http://localhost:5173`). The Vite development server mounts the same `/api` proxy locally, loading server-only settings from `.env`. For a Vercel-runtime preview instead, run `vercel dev`. A production deployment uses the serverless function in `api/index.js`.

**Local n8n note:** `localhost:5678` on Vercel's hosted servers refers to the Vercel server, not your laptop. For deployed feedback/booking workflows, host n8n somewhere reachable over HTTPS or use a secure tunnel. Never expose the webhook URL in the browser. The browser's speech recognition/synthesis is provided by its platform and may be processed by that provider; use text chat if you do not want voice processing.

## Deploy to Vercel

1. Push this project to GitHub and import it in Vercel, or run `vercel` from this directory.
2. Vercel detects Vite; use `npm run build` and `dist` as the output directory.
3. In **Project → Settings → Environment Variables**, add `N8N_FEEDBACK_WEBHOOK_URL`, `SMALLEST_API_URL`, and `SMALLEST_API_KEY`; add `SMALLEST_MODEL` and `N8N_APPOINTMENT_WEBHOOK_URL` if needed. Set them for Preview/Production as appropriate.
4. Ensure configured services are reachable from Vercel and use HTTPS. Redeploy after changing environment variables.
5. Test feedback classification/email routing, AI conversation, red-flag escalation, and the appointment workflow end-to-end before sharing the app.

## Project structure

```text
api/index.js        Vercel serverless proxy and server-side safety checks
src/App.jsx         App shell, consultation, appointment and feedback views
src/styles.css      Responsive visual system
src/main.jsx        React entry point
.env.example        Server environment variable template
vite.config.js      Vite + React setup
```

## Phased build

1. **UI skeleton:** responsive dashboard and three care journeys.
2. **Feedback + n8n:** feedback form calls only `/api`; n8n classifies and routes email.
3. **Consultation:** text/voice-input conversation through the server proxy, red-flag escalation and OTC time limit.
4. **Appointment scheduling:** assistant-led intake and optional n8n booking-request submission.
