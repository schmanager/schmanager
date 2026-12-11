// Background function: no 10-second limit (runs up to 15 minutes).
// The browser starts a job here, then polls api.mjs (action "lesson_get") for the result.
const clean = (v, n) => String(v == null ? "" : v).replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, n);

async function save(origin, code, job, body) {
  const r = await fetch(origin + "/.netlify/functions/api", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ a: "lesson_put", code, job, ...body }) });
  return r.ok;
}

function extractJSON(txt) {
  const i = txt.indexOf("{"), k = txt.lastIndexOf("}");
  if (i < 0 || k < i) throw new Error("AI reply was not readable");
  return JSON.parse(txt.slice(i, k + 1));
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let geminiModels = null;

async function listGemini(key) {
  if (geminiModels) return geminiModels;
  let found = [];
  try {
    const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { headers: { "x-goog-api-key": key } });
    const j = await r.json().catch(() => ({}));
    found = (j.models || [])
      .filter((m) => (m.supportedGenerationMethods || []).includes("generateContent") && /^models\/gemini-[\d.]+-flash(-lite)?$/.test(m.name))
      .map((m) => m.name.slice(7))
      .sort((a, c) => parseFloat(c.split("-")[1]) - parseFloat(a.split("-")[1]) || (a.endsWith("lite") ? 1 : 0) - (c.endsWith("lite") ? 1 : 0))
      .slice(0, 4);
  } catch {}
  geminiModels = [...new Set([process.env.GEMINI_MODEL, ...found].filter(Boolean))];
  return geminiModels;
}

async function askGemini(key, prompt, maxTokens) {
  const models = await listGemini(key);
  if (!models.length) throw new Error("No Gemini model is available for this key. Check the key at aistudio.google.com");
  let last = "unknown";
  for (let round = 0; round < 2; round++) {
    for (const m of models) {
      const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 120000);
      try {
        const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + m + ":generateContent", { method: "POST", signal: ctl.signal, headers: { "content-type": "application/json", "x-goog-api-key": key }, body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json", maxOutputTokens: maxTokens, ...(/2\.5-flash/.test(m) ? { thinkingConfig: { thinkingBudget: 0 } } : {}) } }) });
        const j = await r.json().catch(() => ({}));
        if (r.ok) {
          const t = ((((j.candidates || [])[0] || {}).content || {}).parts || []).map((p) => p.text || "").join("");
          if (t) return t;
          last = "empty reply";
          continue;
        }
        last = "(" + r.status + ") " + ((j.error && j.error.message) || "unknown");
        if (![404, 429, 500, 503].includes(r.status)) throw new Error("AI error " + last);
      } catch (e) {
        if (e.name === "AbortError") last = "a model took too long";
        else if (String(e.message).startsWith("AI error")) throw e;
        else last = e.message;
      } finally { clearTimeout(tm); }
    }
    await sleep(3000);
  }
  throw new Error("AI is busy right now, try again in a minute. Last message: " + last);
}

async function askClaude(key, prompt, maxTokens) {
  const models = [...new Set([process.env.LESSON_MODEL, "claude-haiku-5-5", "claude-sonnet-4-6"].filter(Boolean))];
  let r, j;
  for (const model of models) {
    r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" }, body: JSON.stringify({ model, max_tokens: maxTokens, system: "You are an experienced teacher and curriculum adviser who writes practical lesson plans and lesson notes.", messages: [{ role: "user", content: prompt }] }) });
    j = await r.json().catch(() => ({}));
    if (r.status !== 404 && !(j.error && j.error.type === "not_found_error")) break;
  }
  if (!r.ok) throw new Error("AI error (" + r.status + "): " + ((j.error && j.error.message) || "unknown"));
  return ((j.content || []).find((x) => x.type === "text") || {}).text || "";
}

async function askGroq(key, prompt, maxTokens) {
  const models = [...new Set([process.env.GROQ_MODEL, "llama-3.3-70b-versatile", "llama-3.1-8b-instant"].filter(Boolean))];
  let last = "unknown";
  for (const model of models) {
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 90000);
    try {
      const r = await fetch("https://api.groq.com/openai/v1/chat/completions", { method: "POST", signal: ctl.signal, headers: { "content-type": "application/json", authorization: "Bearer " + key }, body: JSON.stringify({ model, max_tokens: Math.min(maxTokens, 4000), temperature: 0.5, response_format: { type: "json_object" }, messages: [{ role: "system", content: "You are an experienced Nigerian teacher and curriculum adviser who writes practical lesson plans and lesson notes. Reply with JSON only." }, { role: "user", content: prompt }] }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) {
        const t = (((j.choices || [])[0] || {}).message || {}).content || "";
        if (t) return t;
        last = "empty reply";
        continue;
      }
      last = "(" + r.status + ") " + ((j.error && j.error.message) || "unknown");
      if (![400, 404, 413, 429, 500, 503].includes(r.status)) throw new Error("AI error " + last);
    } catch (e) {
      if (e.name === "AbortError") last = "a model took too long";
      else if (String(e.message).startsWith("AI error")) throw e;
      else last = e.message;
    } finally { clearTimeout(tm); }
  }
  throw new Error("AI is busy right now, try again in a minute. Last message: " + last);
}

// Providers are tried in this order, using whichever keys are set: Claude, Groq (free and fast), Gemini.
// Set AI_PROVIDER to claude, groq or gemini in Netlify to try that one first.
const ask = async (prompt, maxTokens) => {
  const K = { claude: process.env.ANTHROPIC_API_KEY, groq: process.env.GROQ_API_KEY, gemini: process.env.GEMINI_API_KEY };
  const F = { claude: askClaude, groq: askGroq, gemini: askGemini };
  const first = String(process.env.AI_PROVIDER || "").toLowerCase();
  const order = [...new Set([first, "claude", "groq", "gemini"])].filter((k) => K[k]);
  let last;
  for (const k of order) {
    try { return await F[k](K[k], prompt, maxTokens); } catch (e) { last = e; }
  }
  throw last || new Error("AI is not set up: add GROQ_API_KEY (free) in Netlify and redeploy");
};

export default async (req) => {
  let b;
  try { b = await req.json(); } catch { return new Response("bad request", { status: 400 }); }
  const origin = new URL(req.url).origin, code = String(b.code || ""), job = String(b.job || ""), sid = String(b.s || "");
  if (!/^[a-z0-9]{8,40}$/.test(job)) return new Response("bad job", { status: 400 });
  // Check the access code before spending any AI quota.
  if (!(await save(origin, code, job, { s: sid, status: "pending" }))) return new Response("denied", { status: 401 });
  try {
    if (!process.env.GEMINI_API_KEY && !process.env.ANTHROPIC_API_KEY && !process.env.GROQ_API_KEY) throw new Error("AI is not set up: add GROQ_API_KEY (free) in Netlify and redeploy");
    const cls = clean(b.cls, 60), subject = clean(b.subject, 80), topic = clean(b.topic, 200), dur = Math.min(180, Math.max(10, Number(b.dur) || 40));
    if (!topic) throw new Error("Enter a topic");
    const term = clean(b.term, 20), week = clean(b.week, 4);
    const ctx = `Class: ${cls || "not given"}\nSubject: ${subject || "not given"}\nTopic: ${topic}${term ? "\nTerm: " + term : ""}${week ? "\nWeek: " + week + " of the term" : ""}`;
    const planPrompt = `Write a complete lesson plan for a Nigerian school. Follow the NERDC (Nigerian Educational Research and Development Council) national curriculum for this class and subject, and fit the topic to the stated term and week of a typical Nigerian scheme of work.\n${ctx}\nDuration: ${dur} minutes\n\nReturn ONLY a JSON object (no markdown fences) with exactly these keys:\n"prior": string, what pupils already know,\n"objectives": array of 3-5 strings that complete the sentence "By the end of the lesson, the students should be able to" (give only the part after it, starting with a measurable verb),\n"materials": string, instructional materials,\n"refs": string, reference materials,\n"intro": string, introduction/set induction,\n"steps": array of 3-5 objects {"title": string, "teacher": string (teacher's activities), "pupils": string (students' activities), "board": string (2 to 5 short points the teacher writes on the board for this step, one per line), "min": number} whose min values add up to about ${dur},\n"evaluation": array of 4-6 questions with a mix of recall and application,\n"summary": string, conclusion,\n"assignment": string.\nUse British English, simple clear wording suited to the class level, Nigerian examples and context where natural. Be accurate.`;
    const notePrompt = `Write a comprehensive lesson note for a Nigerian school lesson. The teacher will write it on the board and pupils will copy and study it, so it must be complete enough to learn the whole topic from.\n${ctx}\n\nReturn ONLY a JSON object (no markdown fences) with one key "note": a string of 700 to 1000 words, using \\n for line breaks. Structure it with headings, each on its own line and starting with "## ". Use these headings where they fit the topic and add more where needed: ## Introduction, ## Meaning, ## (several sections that explain the topic in detail, such as types, parts, stages, causes, steps, rules or properties, each explained clearly), ## Examples (at least four, each explained), ## Importance and uses, ## Key terms (at least six, written as "Term - meaning"), ## Summary (five to seven points). For topics with calculations or procedures, include worked examples with every step shown. Use numbered points (1. 2. 3.) for lists. No tables. Use British English, wording suited to the class level, and Nigerian examples where natural. Be accurate.`;
    const [p, n] = await Promise.allSettled([ask(planPrompt, 6000).then(extractJSON), ask(notePrompt, 8000).then(extractJSON)]);
    if (p.status !== "fulfilled") throw p.reason;
    const plan = p.value;
    if (n.status === "fulfilled" && n.value && String(n.value.note || "").trim()) plan.note = String(n.value.note);
    else plan.noteError = n.status === "rejected" ? String(n.reason && n.reason.message || n.reason) : "empty note";
    await save(origin, code, job, { s: sid, status: "done", plan });
  } catch (e) {
    await save(origin, code, job, { s: sid, status: "error", error: String((e && e.message) || e).slice(0, 300) });
  }
  return new Response("ok");
};
