# Personal Health Manager

A React + Vite patient-care experience with an `/api` serverless proxy for n8n and Smallest.ai. The proxy keeps credentials and webhook URLs out of browser code.

**Product brief:** Empower patients for a better healthcare experience. Designed for anyone who needs quick advice, an appointment, or a way to share feedback. Today, people often rely on phone calls, clinic visits, or paper forms. Smallest.ai subscription cost depends on usage and the selected plan; verify current pricing before deployment.

## What it does

- **AI consultation:** use the embedded Smallest.ai Atoms widget for chat, or request an immediate voice callback by entering a mobile number. The server calls Smallest.ai's outbound-call API; callback requests are not routed through n8n. The text-chat proxy checks common emergency red flags and restricts OTC guidance; the hosted widget and phone call do not pass through those checks.
- **Appointment scheduling:** chat with an assistant and book through the configured Cal.com booking page. The medical office must connect its Google Calendar in Cal.com and configure the appropriate clinician/team event type and staff access.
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
- `N8N_CHAT_WEBHOOK_URL` — optional consultation-chat webhook; when set, consultation messages route to n8n instead of the direct Smallest.ai text-chat API. Keep the URL server-side.
- `SMALLEST_API_KEY` — the Smallest.ai API key. The server defaults to `https://api.smallest.ai/waves/v1/chat/completions`.
- `SMALLEST_API_URL` — optional override for the chat-completions endpoint.
- `SMALLEST_MODEL` — optional model identifier (defaults to `electron`).
- `SMALLEST_AGENT_ID` — Smallest.ai voice agent ID used by the website widget and phone callbacks (defaults to `6b084ec5d63c1e5147ab4d09`). This ID is public in the browser bundle; it is not a secret.
- `SMALLEST_OUTBOUND_FROM_NUMBER` — optional caller ID sent with production callbacks. Set it to a number authorized for outbound calls on your Smallest.ai account; the example uses the dashboard's observed default number.
- `VITE_CALCOM_BOOKING_URL` — optional public Cal.com booking link for the clinic event type. This is intentionally public, not a credential.
- `N8N_APPOINTMENT_WEBHOOK_URL` — optional legacy/manual booking-request workflow, used only when no Cal.com URL is configured.

When `N8N_CHAT_WEBHOOK_URL` is set, consultation messages are POSTed server-side to n8n as JSON `{ action: "sendMessage", message, chatInput, messages, source }`. `message` matches the field name used by the working Postman request; configure the AI Agent prompt to read the Webhook node's `body.message` field (commonly `{{$json.body.message}}`). Configure the workflow to respond with a JSON `output` or `reply` string. If it is unset, the text-chat proxy sends the Smallest.ai Electron API an OpenAI-compatible JSON body with `model` and `messages` (including a server-side system prompt) and reads `choices[0].message.content`. Appointment chat continues to use the Smallest.ai text-chat proxy. The app embeds the Smallest.ai Atoms widget using `SMALLEST_AGENT_ID`, providing the same configured agent in the website for browser chat/voice; patients can start a browser voice session from the widget without entering a phone number. Configure its hosted medical-safety instructions and verify them before use; it does not use this app's server-side red-flag or OTC checks. The callback uses your existing Smallest.ai voice agent via `POST /atoms/v1/conversation/outbound`, configured with `SMALLEST_AGENT_ID` and `SMALLEST_API_KEY`. The telephone callback request sends `agentId` and the patient's `phoneNumber`, plus `fromNumber` when `SMALLEST_OUTBOUND_FROM_NUMBER` is set. The dashboard's test-call default number can be provided this way only if Smallest.ai allows it for production outbound API calls; otherwise, attach an eligible outbound caller ID to the agent. Submitting the form initiates an outbound call immediately, subject to Smallest.ai account, agent, caller-ID, and regional availability. Cal.com booking is shown when `VITE_CALCOM_BOOKING_URL` is configured; configure its event type to collect any required visit reason and connect the medical office Google Calendar in Cal.com with the appropriate staff access. Cal.com performs the booking and calendar sync; this app does not directly access Google Calendar. Keep all API credentials server-only. The agent ID and Cal.com booking URL are public client configuration, not credentials.

Your consultation-chat n8n workflow receives `{ action, message, chatInput, messages, source }` and should return `{ "output": "...assistant response..." }` (or `{ "reply": "..." }`). The emergency red-flag check runs before the chat webhook. Treat conversation contents as sensitive health information and apply appropriate access, retention, and security controls in n8n. The Cloudflare trycloudflare URL is temporary and may change; update `N8N_CHAT_WEBHOOK_URL` when it does. Your feedback n8n workflow should accept `{ name, email, feedback, source }`, classify `feedback` as Complaint, Appreciation or Suggestion, then email the relevant team. Its webhook response is passed through to the UI. If Cal.com is not configured, the optional legacy appointment workflow receives `{ name, reason, preferredDate, preferredTime, source }`. Callback calls are placed directly through Smallest.ai after explicit user consent; a successful API response means the call was accepted to start, not that the recipient answered.

## Run locally

```sh
npm run dev
```

Open the Vite local URL (usually `http://localhost:5173`). The Vite development server mounts the same `/api` proxy locally, loading server-only settings from `.env`. For a Vercel-runtime preview instead, run `vercel dev`. A production deployment uses the serverless function in `api/index.js`.

**Local n8n note:** `localhost:5678` on Vercel's hosted servers refers to the Vercel server, not your laptop. For deployed feedback/booking workflows, host n8n somewhere reachable over HTTPS or use a secure tunnel. Never expose the webhook URL in the browser. The Atoms voice/chat widget and its third-party script are provided by Smallest.ai; conversation data is handled by that service. Review its privacy and data-retention terms before use with real patient information.

## Deploy to Vercel

1. Push this project to GitHub and import it in Vercel, or run `vercel` from this directory.
2. Vercel detects Vite; use `npm run build` and `dist` as the output directory.
3. In **Project → Settings → Environment Variables**, add `N8N_FEEDBACK_WEBHOOK_URL`, `N8N_CHAT_WEBHOOK_URL`, and `SMALLEST_API_KEY`; configure `SMALLEST_AGENT_ID` to your working agent ID if needed, and set `SMALLEST_OUTBOUND_FROM_NUMBER` to an eligible caller ID for phone callbacks. The build uses this same ID for the browser widget and callback API. Add the public `VITE_CALCOM_BOOKING_URL` and `N8N_APPOINTMENT_WEBHOOK_URL` only if applicable. Set them for Preview/Production as appropriate.
4. Ensure configured services are reachable from Vercel and use HTTPS. Redeploy after changing environment variables.
5. Connect the clinic's Google Calendar and staff availability in Cal.com, set its event booking URL, and test bookings. Test outbound callbacks only with a consenting test number and a configured Smallest.ai agent. Also test feedback routing, AI guidance, and red-flag escalation before sharing the app.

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
