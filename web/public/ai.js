// Optional in-app Gemini analysis via Firebase AI Logic (Gemini Developer API).
// Nothing is loaded or sent until you press "Analyze with Gemini".
const AI_MODEL = 'gemini-3.8-flash';
const AI_RECAPTCHA = '6LeXPFIuAAAAADO28yXDgi5ataXr8-ZmbdHF8aH8';
const AI = { busy: false, text: '', err: '', span: 0, mindBusy: false, mindText: '', mindErr: '' };
let aiModel = null, aiAppChecked = false;

async function getGeminiModel() {
  if (aiModel) return aiModel;
  const cfg = Store.config();
  if (!cfg?.apiKey || !cfg?.projectId) throw new Error('setup');
  const [appMod, acMod, aiMod] = await Promise.all([
    import('/lib/firebase-app.js'),
    import('/lib/firebase-app-check.js'),
    import('/lib/firebase-ai.js'),
  ]);
  const app = appMod.getApps().find((a) => a.name === 'orbit-ai') || appMod.initializeApp(cfg, 'orbit-ai');
  if (AI_RECAPTCHA && !aiAppChecked) {
    acMod.initializeAppCheck(app, {
      provider: new acMod.ReCaptchaEnterpriseProvider(AI_RECAPTCHA),
      isTokenAutoRefreshEnabled: true,
    });
    aiAppChecked = true;
  }
  const ai = aiMod.getAI(app, { backend: new aiMod.GoogleAIBackend(), useLimitedUseAppCheckTokens: true });
  aiModel = aiMod.getGenerativeModel(ai, {
    model: AI_MODEL,
    generationConfig: { temperature: 0.6, maxOutputTokens: 2048 },
  });
  return aiModel;
}

function aiErrorMessage(err) {
  console.error('[Orbit AI]', err);
  if (!navigator.onLine) return 'You seem to be offline. Connect to the internet and try again.';
  const msg = String(err?.message || err || '');
  if (msg === 'setup') return 'Orbit could not read the Firebase setup file. Reload and try again.';
  if (/App Check|401\b|UNAUTHENTICATED/i.test(msg)) {
    return 'Firebase App Check blocked this request. Unenforce App Check for Firebase AI Logic in the Firebase Console, or configure a reCAPTCHA site key.';
  }
  if (/403\b|PERMISSION_DENIED|not enabled|API_KEY_SERVICE_BLOCKED|app-not-found/i.test(msg)) {
    return 'Gemini is not enabled for this Firebase project yet. Enable Firebase AI Logic (Gemini Developer API) in the Firebase Console, then try again.';
  }
  if (/429\b|RESOURCE_EXHAUSTED|quota/i.test(msg)) return 'Gemini hit its free rate limit. Wait a minute and try again.';
  const detail = [err?.code, msg.replace(/https?:\/\/\S+/g, '').trim()].filter(Boolean).join(': ').slice(0, 140);
  return `Could not reach Gemini right now${detail ? ` (${detail})` : ''}. Try again in a moment, or use Copy for Claude.`;
}

async function askGemini(prompt, onChunk) {
  const model = await getGeminiModel();
  const result = await model.generateContentStream(prompt);
  let full = '';
  for await (const chunk of result.stream) {
    const part = chunk.text();
    if (part) { full += part; onChunk?.(full); }
  }
  if (!full.trim()) throw new Error('empty');
  return full.trim();
}

async function runLookBackAI(span) {
  if (AI.busy) return;
  const prompt = logPrompt(span, { journal: S.withJr, ses: S.copySes });
  if (!prompt) { Object.assign(AI, { err: 'There is nothing logged in this period yet.', text: '', span }); return draw(); }
  Object.assign(AI, { busy: true, err: '', text: '', span }); draw();
  try {
    const text = await askGemini(prompt, (partial) => { AI.text = partial; draw(); });
    Object.assign(AI, { busy: false, text, err: '' });
  } catch (e) {
    Object.assign(AI, { busy: false, err: aiErrorMessage(e) });
  }
  draw();
}

// From Google's terms for the free Gemini API, 2026-03-23: what is sent can be read by people and used for their products.
const AINOTE = () => html`<small>This is Google's free plan, so Google can keep what you send and people there may read it, without your name on it. If you'd rather not, copy it into Claude instead.</small>`;
function GeminiLookBack({ span }) {
  const shown = AI.span === span ? AI.text : '';
  return html`<div class="stack" id="gemini-lookback"><${Name} i="chat">AI reflection<//>
    <p>Ask Gemini to look over this period and highlight patterns in plain language. Nothing is sent until you tap the button.</p>${AINOTE()}
    ${outBox('ai-lb-journal', 'withJr', 'Include what I wrote')}
    <div class=${shown ? 'two' : 'stack'}>
      <button class="main" disabled=${AI.busy} onClick=${() => runLookBackAI(span)}>${AI.busy ? 'Analyzing…' : shown ? 'Analyze again' : 'Analyze with Gemini'}</button>
      ${shown && !AI.busy && html`<button class="line" onClick=${() => { Object.assign(AI, { text: '', err: '' }); draw(); }}>Clear</button>`}
    </div>
    ${AI.err && html`<p role="alert">${AI.err}</p>`}
    ${shown && html`<div class="richbox"><${Rich} text=${shown}/></div><small>Written by Gemini from what you logged, so it can be wrong. It doesn't diagnose or replace your care team.</small>`}
  </div>`;
}
