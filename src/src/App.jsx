import { useRef, useState } from 'react';
import SmallestWidget from './SmallestWidget.jsx';

const initialConsultation = [{ role: 'assistant', content: 'Hi, I’m here to help you think through what you’re experiencing. What symptoms are bothering you, and when did they begin?' }];
const initialAppointment = [{ role: 'assistant', content: 'I can help you schedule a visit. Tell me what you would like to be seen for, then choose an available time in the booking calendar.' }];
const calcomBookingUrl = import.meta.env.VITE_CALCOM_BOOKING_URL || '';
const sessionId = sessionStorage.getItem('sid') ?? crypto.randomUUID();
sessionStorage.setItem('sid', sessionId);

async function postApi(payload) {
  const response = await fetch('/api', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Session-Id': sessionId },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status}).`);
  return data;
}

function Icon({ name, size = 20 }) {
  const paths = {
    heart: <><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" /><path d="M3.5 12h5l2-3 3.2 6 2-3h4.8" /></>,
    chat: <><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8A8.5 8.5 0 0 1 8.7 3.9a8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 11h18" /></>,
    message: <><path d="M21 15a4 4 0 0 1-4 4H7l-4 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z" /><path d="M8 10h8M8 14h5" /></>,
    send: <><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></>,
    arrow: <><path d="M5 12h14M12 5l7 7-7 7" /></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
    clock: <><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    alert: <><path d="m10.3 3.9-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3l-8-14a2 2 0 0 0-3.4 0Z" /><path d="M12 9v4m0 4h.01" /></>,
    spark: <><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" /><path d="m19 14 1.2 2.8L23 18l-2.8 1.2L19 22l-1.2-2.8L15 18l2.8-1.2L19 14Z" /></>,
    arrowLeft: <><path d="M19 12H5m7 7-7-7 7-7" /></>,
    upload: <><path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5" /><path d="M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" /></>,
    file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><path d="M14 2v6h6M8 13h8M8 17h6" /></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function ChatPanel({ title, subtitle, messages, setMessages, mode, onRedFlag }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lastMessageRef = useRef(null);

  async function submit(event) {
    event.preventDefault();
    const content = text.trim();
    if (!content || busy) return;
    const nextMessages = [...messages, { role: 'user', content }].slice(-30);
    setMessages(nextMessages);
    setText('');
    setError('');
    setBusy(true);
    try {
      const data = await postApi({ action: mode, messages: nextMessages });
      setMessages((current) => [...current, { role: 'assistant', content: data.reply }]);
      if (data.redFlag) onRedFlag?.();
      lastMessageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="chat-card">
      <div className="chat-heading">
        <div className="assistant-avatar"><Icon name={mode === 'consultation' ? 'heart' : 'calendar'} size={19} /></div>
        <div><h2>{title}</h2><p>{subtitle}</p></div>
        <span className="online"><i /> AI assistant</span>
      </div>
      <div className="message-list" aria-live="polite">
        {messages.map((message, index) => <div key={`${index}-${message.role}`} className={`message-row ${message.role}`} ref={index === messages.length - 1 ? lastMessageRef : undefined}>
          {message.role === 'assistant' && <div className="tiny-avatar"><Icon name="spark" size={14} /></div>}
          <div className="bubble">{message.content}</div>
        </div>)}
        {busy && <div className="message-row assistant"><div className="tiny-avatar"><Icon name="spark" size={14} /></div><div className="bubble typing">Thinking<span>.</span><span>.</span><span>.</span></div></div>}
      </div>
      {error && <p className="inline-error" role="alert">{error}</p>}
      <form className="chat-composer" onSubmit={submit}>
        <label className="sr-only" htmlFor={`${mode}-input`}>Your message</label>
        <input id={`${mode}-input`} value={text} onChange={(event) => setText(event.target.value)} placeholder="Type your message..." maxLength={6000} disabled={busy} />
        <button className="send-button" type="submit" disabled={!text.trim() || busy} aria-label="Send message"><Icon name="send" size={18} /></button>
      </form>
    </section>
  );
}

const MAX_PDF_BYTES = 4 * 1024 * 1024;
const PDF_LIMIT_LABEL = '4 MB';

function DietAdvisor() {
  const [file, setFile] = useState(null);
  const [consent, setConsent] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const fileInputRef = useRef(null);

  function validateFile(candidate) {
    if (!candidate) return 'Choose a PDF to continue.';
    if (candidate.type !== 'application/pdf') return 'Only PDF files are supported.';
    if (candidate.size > MAX_PDF_BYTES) return `The PDF exceeds the ${PDF_LIMIT_LABEL} limit.`;
    return '';
  }

  function selectFile(candidate) {
    const validationError = validateFile(candidate);
    setError(validationError);
    setResult(null);
    setFile(validationError ? null : candidate);
  }

  async function submitReport(candidate = file) {
    if (!candidate) {
      setError('Choose a PDF to continue.');
      return;
    }
    if (!consent) {
      setError('Consent is required before analysis.');
      return;
    }
    const validationError = validateFile(candidate);
    if (validationError) {
      setError(validationError);
      return;
    }

    setBusy(true);
    setError('');
    setResult(null);
    try {
      const formData = new FormData();
      formData.append('report', candidate);
      formData.append('consent', 'true');
      const response = await fetch('/api/diet-advisor', {
        method: 'POST',
        headers: { 'X-Session-Id': sessionId },
        body: formData,
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'The report could not be analysed. Please retry.');
      setResult(data);
    } catch (requestError) {
      setError(requestError.message || 'The report could not be analysed. Please retry.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="section-title"><span className="section-icon mint"><Icon name="file" size={18} /></span><div><h2>Report-Based Diet Advisor</h2><p>Upload a readable medical report for general dietary guidance.</p></div></div>
      <div className="diet-layout">
        <section className="diet-upload-card" aria-labelledby="diet-upload-heading">
          <h3 id="diet-upload-heading">Upload a medical report</h3>
          <p className="consent-notice"><Icon name="shield" size={16} /> The report is sent to Google Gemini for analysis and is not stored by Wellnest.</p>
          <div
            className={`drop-zone ${dragging ? 'dragging' : ''}`}
            role="button"
            tabIndex={0}
            aria-label="Choose a PDF medical report"
            onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); fileInputRef.current?.click(); } }}
            onClick={() => fileInputRef.current?.click()}
            onDragEnter={(event) => { event.preventDefault(); setDragging(true); }}
            onDragOver={(event) => event.preventDefault()}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => { event.preventDefault(); setDragging(false); selectFile(event.dataTransfer.files?.[0]); }}
          >
            <input ref={fileInputRef} className="sr-only" type="file" accept="application/pdf,.pdf" onChange={(event) => selectFile(event.target.files?.[0])} />
            <span className="upload-icon"><Icon name="upload" size={23} /></span>
            <strong>{file ? file.name : 'Drop your PDF here'}</strong>
            <span>{file ? `${(file.size / 1024 / 1024).toFixed(2)} MB` : `or choose a PDF — maximum ${PDF_LIMIT_LABEL}`}</span>
            <button type="button" className="secondary-button" onClick={(event) => { event.stopPropagation(); fileInputRef.current?.click(); }}>Choose PDF</button>
          </div>
          <label className="diet-consent"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} /> I consent to sending this report to Google Gemini for analysis. I understand it will not be stored by Wellnest.</label>
          {busy && <p className="diet-status" role="status" aria-live="polite">Analysing your report… Please keep this page open.</p>}
          {error && <div className="diet-error" role="alert"><p>{error}</p>{file && <button type="button" className="text-button" onClick={() => submitReport(file)}>Retry analysis</button>}</div>}
          <button type="button" className="primary-button diet-submit" disabled={busy || !file || !consent} onClick={() => submitReport()}>{busy ? 'Analysing…' : <>Analyse report <Icon name="arrow" size={16} /></>}</button>
        </section>

        {result && (
          <section className="diet-result" aria-live="polite">
            <div className="diet-result-head"><div><span className="eyebrow">DIET GUIDANCE</span><h3>{result.reportType}</h3></div><span className="time-chip">Report analysed</span></div>
            <aside className="urgent-note"><Icon name="alert" size={18} /><p>{result.confidenceNotes}</p></aside>

            <section className="diet-panel"><h3>Key findings</h3><div className="finding-grid">{result.keyFindings.map((finding, index) => <article className="finding-card" key={`${finding.name}-${index}`}><div><strong>{finding.name}</strong><span className={`finding-status ${finding.status}`}>{finding.status}</span></div><p><b>{finding.value}</b></p><small>Reference: {finding.referenceRange}</small></article>)}</div></section>

            <div className="food-columns">
              <section className="diet-panel include-panel"><h3><span>Good for you</span></h3>{result.foodsToInclude.map((item, index) => <article className="food-item" key={index}><strong>{item.food}</strong><p>{item.reason}</p><small>Related finding: {item.relatedFinding}</small></article>)}</section>
              <section className="diet-panel limit-panel"><h3><span>Limit / Avoid</span></h3>{result.foodsToLimit.map((item, index) => <article className="food-item" key={index}><strong>{item.food}</strong><p>{item.reason}</p><small>Related finding: {item.relatedFinding}</small></article>)}</section>
            </div>

            <section className="diet-panel"><h3>Sample 1-day meal plan</h3><div className="meal-grid"><article><strong>Breakfast</strong><p>{result.sampleMealPlan.breakfast}</p></article><article><strong>Lunch</strong><p>{result.sampleMealPlan.lunch}</p></article><article><strong>Snack</strong><p>{result.sampleMealPlan.snack}</p></article><article><strong>Dinner</strong><p>{result.sampleMealPlan.dinner}</p></article></div></section>

            <div className="tips-grid"><section className="diet-panel"><h3>Lifestyle tips</h3><ul>{result.lifestyleTips.map((tip, index) => <li key={index}>{tip}</li>)}</ul></section><section className="diet-panel"><h3>Questions to ask your doctor</h3><ul>{result.questionsForDoctor.map((question, index) => <li key={index}>{question}</li>)}</ul></section></div>
            <div className="diet-disclaimer" role="note"><Icon name="shield" size={17} /><p>{result.disclaimer || 'General information only, not medical advice. Consult your doctor or a registered dietitian.'}</p></div>
          </section>
        )}
      </div>
    </>
  );
}

function App() {
  const [active, setActive] = useState('consultation');
  const [consultationMessages, setConsultationMessages] = useState(initialConsultation);
  const [appointmentMessages, setAppointmentMessages] = useState(initialAppointment);
  const [emergency, setEmergency] = useState(false);
  const [feedback, setFeedback] = useState({ name: '', email: '', message: '' });
  const [feedbackState, setFeedbackState] = useState({ busy: false, error: '', result: null });
  const [booking, setBooking] = useState({ name: '', reason: '', preferredDate: '', preferredTime: '' });
  const [bookingState, setBookingState] = useState({ busy: false, error: '', success: false });
  const [callbackPhone, setCallbackPhone] = useState('');
  const [callbackConsent, setCallbackConsent] = useState(false);
  const [callbackState, setCallbackState] = useState({ busy: false, error: '', success: false });
  async function submitCallback(event) {
    event.preventDefault();
    setCallbackState({ busy: true, error: '', success: false });
    try {
      await postApi({ action: 'callback-request', phone: callbackPhone, consent: callbackConsent });
      setCallbackState({ busy: false, error: '', success: true });
    } catch (error) {
      setCallbackState({ busy: false, error: error.message, success: false });
    }
  }

  async function submitFeedback(event) {
    event.preventDefault();
    setFeedbackState({ busy: true, error: '', result: null });
    try {
      const data = await postApi({ action: 'feedback', ...feedback });
      setFeedbackState({ busy: false, error: '', result: data.result });
      setFeedback((current) => ({ ...current, message: '' }));
    } catch (error) {
      setFeedbackState({ busy: false, error: error.message, result: null });
    }
  }

  async function submitBooking(event) {
    event.preventDefault();
    setBookingState({ busy: true, error: '', success: false });
    try {
      await postApi({ action: 'appointment-book', ...booking });
      setBookingState({ busy: false, error: '', success: true });
    } catch (error) {
      setBookingState({ busy: false, error: error.message, success: false });
    }
  }

  const navItems = [
    { id: 'consultation', label: 'AI Consultation', icon: 'heart' },
    { id: 'appointment', label: 'Appointments', icon: 'calendar' },
    { id: 'diet', label: 'Diet Advisor', icon: 'file' },
  ];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#home" onClick={() => setActive('consultation')}>
          <span className="brand-mark"><Icon name="heart" size={23} /></span>
          <span><strong>wellnest</strong><small>PERSONAL HEALTH MANAGER</small></span>
        </a>
        <div className="nav-caption">YOUR CARE</div>
        <nav aria-label="Main navigation">
          {navItems.map((item) => <button key={item.id} className={`nav-item ${active === item.id ? 'selected' : ''}`} onClick={() => setActive(item.id)}>
            <Icon name={item.icon} size={19} /><span>{item.label}</span>{active === item.id && <span className="nav-dot" />}
          </button>)}
        </nav>
        <div className="sidebar-spacer" />
        <div className="side-help"><div className="help-icon"><Icon name="shield" size={19} /></div><strong>Your wellbeing comes first</strong><p>Private, supportive care — whenever you need it.</p><button onClick={() => setActive('feedback')}>Get in touch <Icon name="arrow" size={14} /></button></div>
        <div className="profile"><div className="profile-avatar">Y</div><div><strong>Your health space</strong><span>Personal dashboard</span></div><span className="profile-menu">···</span></div>
      </aside>

      <main className="main-area">
        <div className="content-wrap">
          <div className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line" /> YOUR HEALTH, YOUR WAY</div><h1>{active === 'consultation' ? <>A little care goes<br /><em>a long way.</em></> : active === 'appointment' ? <>Let’s find a time<br /><em>for your care.</em></> : active === 'diet' ? <>Understand your report,<br /><em>care for your plate.</em></> : <>Your voice helps us<br /><em>care better.</em></>}</h1><p className="welcome-copy">{active === 'consultation' ? 'Not sure what you need? Start with a conversation. We’re here to help you feel heard.' : active === 'appointment' ? 'Chat through your needs, then choose an available time in the booking calendar.' : active === 'diet' ? 'Turn key findings from a medical report into simple, linked dietary information.' : 'Tell us about your experience. We’re listening, and your feedback helps us improve.'}</p></div><div className="welcome-art" aria-hidden="true"><div className="art-circle circle-back" /><div className="art-circle circle-front"><Icon name="heart" size={43} /></div><div className="art-spark">✳</div><div className="art-dot" /></div></div>

          {emergency && <div className="emergency-banner" role="alert"><div className="emergency-icon"><Icon name="alert" size={21} /></div><div><strong>Get urgent medical help now</strong><p>Your symptoms may need immediate attention. Call your local emergency number or go to the nearest emergency department. Do not wait for an online response.</p></div><button onClick={() => setEmergency(false)} aria-label="Dismiss alert">×</button></div>}

          {active === 'consultation' && <>
            <div className="section-title"><span className="section-icon mint"><Icon name="chat" size={18} /></span><div><h2>Online consultation</h2><p>A calm place to talk through what’s on your mind.</p></div><span className="time-chip"><Icon name="clock" size={14} /> Usually 2–3 min</span></div>
            <div className="consultation-layout">
              <ChatPanel title="Wellnest text chat" subtitle="Text chat through the app’s consultation proxy" messages={consultationMessages} setMessages={setConsultationMessages} mode="consultation" onRedFlag={() => setEmergency(true)} />
              <aside className="care-aside"><SmallestWidget /><section className="callback-card" aria-labelledby="callback-heading"><div className="callback-heading"><span className="section-icon lavender"><Icon name="clock" size={17} /></span><div><h3 id="callback-heading">Request a phone callback</h3><p>We’ll ask the configured AI agent to call you.</p></div></div>{callbackState.success ? <div className="callback-success" role="status"><Icon name="check" size={18} /><div><strong>Callback requested</strong><p>The call request was accepted. The agent will try the number you provided.</p><button type="button" className="text-button" onClick={() => setCallbackState({ busy: false, error: '', success: false })}>Request another callback</button></div></div> : <form className="callback-form" onSubmit={submitCallback}><label htmlFor="callback-phone">Phone number</label><input id="callback-phone" type="tel" autoComplete="tel" required maxLength={32} value={callbackPhone} onChange={(event) => setCallbackPhone(event.target.value)} placeholder="+1 555 123 4567" aria-describedby="callback-consent-text" /><label className="callback-consent" id="callback-consent-text"><input type="checkbox" required checked={callbackConsent} onChange={(event) => setCallbackConsent(event.target.checked)} /><span>I agree to receive an automated AI phone call at this number.</span></label>{callbackState.error && <p className="inline-error" role="alert">{callbackState.error}</p>}<button type="submit" className="primary-button callback-submit" disabled={callbackState.busy || !callbackConsent}>{callbackState.busy ? 'Requesting…' : 'Request callback'}</button><p className="form-note">Submitting starts an outbound call; it does not book an appointment.</p></form>}</section><div className="aside-card reassuring"><div className="aside-icon"><Icon name="shield" size={19} /></div><h3>A gentle reminder</h3><p>This assistant shares general health information and is <strong>not a substitute for medical advice.</strong> A healthcare professional can give you care tailored to you.</p><div className="aside-rule" /><p className="aside-foot">If you think this is an emergency, call your local emergency number now.</p></div><div className="aside-card duration-card"><div className="duration-icon"><Icon name="clock" size={18} /></div><div><strong>Feeling unwell for a while?</strong><p>For symptoms lasting more than 3 days, getting worse, or worrying you, please see a doctor.</p></div></div><div className="privacy-note"><Icon name="shield" size={15} /> Your conversation is sent to the configured AI service.</div></aside>
            </div>
          </>}

          {active === 'diet' && <DietAdvisor />}

          {active === 'appointment' && <>
            <div className="section-title"><span className="section-icon lavender"><Icon name="calendar" size={18} /></span><div><h2>Appointment scheduling</h2><p>Chat through your needs, then book an available time.</p></div></div>
            <div className="consultation-layout appointment-layout">
              <ChatPanel title="Appointment assistant" subtitle="Let’s find a time that works for you" messages={appointmentMessages} setMessages={setAppointmentMessages} mode="appointment-chat" />
              <aside className="booking-card"><div className="booking-card-head"><span className="section-icon lavender"><Icon name="calendar" size={17} /></span><div><h3>Schedule an appointment</h3><p>Choose an available time for your visit.</p></div></div>
                {calcomBookingUrl ? <div className="calcom-booking"><iframe title="Book an appointment with the medical office" src={calcomBookingUrl} loading="lazy" /><a className="text-button" href={calcomBookingUrl} target="_blank" rel="noreferrer">Open booking calendar in a new tab</a><p className="form-note">Availability is managed by the medical office through Cal.com.</p></div> : bookingState.success ? <div className="success-card"><span><Icon name="check" size={20} /></span><strong>Request sent to the care team</strong><p>Your appointment request was received. The care team will follow up to confirm availability.</p><button className="text-button" onClick={() => setBookingState({ busy: false, error: '', success: false })}>Send another request</button></div> : <form className="stacked-form" onSubmit={submitBooking}>
                  <label>Your name<input required maxLength={120} value={booking.name} onChange={(event) => setBooking({ ...booking, name: event.target.value })} placeholder="Full name" /></label>
                  <label>Reason for visit<input required maxLength={500} value={booking.reason} onChange={(event) => setBooking({ ...booking, reason: event.target.value })} placeholder="A brief reason" /></label>
                  <div className="form-two"><label>Preferred date<input type="date" required value={booking.preferredDate} onChange={(event) => setBooking({ ...booking, preferredDate: event.target.value })} /></label><label>Preferred time<input type="time" required value={booking.preferredTime} onChange={(event) => setBooking({ ...booking, preferredTime: event.target.value })} /></label></div>
                  {bookingState.error && <p className="inline-error" role="alert">{bookingState.error}</p>}
                  <button className="primary-button" disabled={bookingState.busy}>{bookingState.busy ? 'Sending request…' : <>Send booking request <Icon name="arrow" size={16} /></>}</button><p className="form-note">Your request is not confirmed until the care team responds.</p>
                </form>}
              </aside>
            </div>
          </>}

          {active === 'feedback' && <>
            <div className="section-title"><span className="section-icon peach"><Icon name="message" size={18} /></span><div><h2>Share your feedback</h2><p>Compliments, ideas, or concerns — we’d love to hear from you.</p></div></div>
            <div className="feedback-layout"><form className="feedback-card" onSubmit={submitFeedback}><div className="form-intro"><div className="feedback-mark"><Icon name="message" size={21} /></div><div><h3>How can we do better?</h3><p>Your message is reviewed and routed to the right team.</p></div></div>
              <div className="form-two"><label>Your name <span className="optional">Optional</span><input maxLength={120} value={feedback.name} onChange={(event) => setFeedback({ ...feedback, name: event.target.value })} placeholder="Name" /></label><label>Email <span className="optional">Optional</span><input type="email" maxLength={254} value={feedback.email} onChange={(event) => setFeedback({ ...feedback, email: event.target.value })} placeholder="you@example.com" /></label></div>
              <label className="feedback-message-label">Your message<textarea required maxLength={6000} rows={6} value={feedback.message} onChange={(event) => setFeedback({ ...feedback, message: event.target.value })} placeholder="Tell us about your experience..." /></label>
              {feedbackState.error && <p className="inline-error" role="alert">{feedbackState.error}</p>}
              {feedbackState.result !== null && <div className="success-inline" role="status"><Icon name="check" size={18} /><div><strong>Thanks for sharing.</strong><p>Your feedback was received for routing to the right team.</p></div></div>}
              <div className="form-bottom"><span><Icon name="shield" size={15} /> Only share what you’d like our team to know.</span><button type="submit" className="primary-button" disabled={feedbackState.busy || !feedback.message.trim()}>{feedbackState.busy ? 'Sending…' : <>Send feedback <Icon name="arrow" size={16} /></>}</button></div>
            </form><aside className="feedback-aside"><div className="feedback-quote"><span className="quote-mark">“</span><p>Every message helps us make care a little more human.</p><span className="quote-flower">✳</span></div><div className="classification-note"><span className="section-icon mint"><Icon name="spark" size={17} /></span><div><strong>Thoughtfully routed</strong><p>Our team sorts each message into a complaint, appreciation, or suggestion so it reaches the right people.</p></div></div></aside></div>
          </>}

          <footer className="footer"><span>Made with care, for your wellbeing.</span><span>Always here when you need us <span className="footer-heart">♥</span></span></footer>
        </div>
      </main>
    </div>
  );
}

export default App;
