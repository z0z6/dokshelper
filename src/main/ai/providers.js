'use strict';
// Sposoby korzystania z AI. Do chmury trafia wyłącznie tekst po pseudonimizacji,
// sprawdzony przez strażnika prywatności w main.js. Obrazy orzeczeń nigdy nie są wysyłane.
//
// Konta (logowanie w przeglądarce, bez kluczy i bez wyciągania tokenów):
//  1) "codex"       – ChatGPT (OpenAI) przez oficjalny program Codex CLI; działa na darmowym koncie ChatGPT.
//  2) "gemini"      – Google Gemini przez oficjalny program Antigravity CLI (następca Gemini CLI);
//                     działa na darmowym koncie Google.
//  3) "claude-code" – Claude (Anthropic) przez oficjalny program Claude Code; wymaga planu Pro/Max.
// Każdy program działa w pustym katalogu tymczasowym, bez narzędzi do plików i poleceń –
// najwyżej z wyszukiwaniem w internecie (wiedza ogólna, bez danych ucznia).
//  4) "api"         – klucz API Claude (rozliczany za zużycie) – opcja zaawansowana.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { findBinary, run } = require('./cli-tools');

const API_WEB_SEARCH_TOOL = { type: 'web_search_20250305', name: 'web_search', max_uses: 6 };
const TIMEOUT = 12 * 60 * 1000;

// Definicje programów: polecenie, oficjalny instalator, typowe miejsca instalacji.
const DEFS = {
  codex: {
    id: 'codex', cmd: 'codex', name: 'ChatGPT', vendor: 'OpenAI', program: 'Codex CLI',
    install: { win: 'irm https://chatgpt.com/codex/install.ps1 | iex', unix: 'curl -fsSL https://chatgpt.com/codex/install.sh | sh' },
    winPaths: ['{HOME}/.local/bin/codex.exe', '{LOCALAPPDATA}/Programs/OpenAI/Codex/bin/codex.exe', '{LOCALAPPDATA}/OpenAI/Codex/bin/codex.exe', '{HOME}/.codex/bin/codex.exe', '{APPDATA}/npm/codex.cmd'],
    unixPaths: ['{HOME}/.local/bin/codex', '{HOME}/.codex/bin/codex', '/usr/local/bin/codex', '/opt/homebrew/bin/codex', '{HOME}/.npm-global/bin/codex'],
    searchRoots: ['{HOME}/.codex/packages', '{LOCALAPPDATA}/Programs/OpenAI', '{LOCALAPPDATA}/OpenAI']
  },
  gemini: {
    id: 'gemini', cmd: 'agy', name: 'Google Gemini', vendor: 'Google', program: 'Antigravity CLI',
    install: { win: 'irm https://antigravity.google/cli/install.ps1 | iex', unix: 'curl -fsSL https://antigravity.google/cli/install.sh | bash' },
    winPaths: ['{LOCALAPPDATA}/agy/bin/agy.exe', '{HOME}/.local/bin/agy.exe'],
    unixPaths: ['{HOME}/.local/bin/agy', '/usr/local/bin/agy', '/opt/homebrew/bin/agy'],
    searchRoots: ['{LOCALAPPDATA}/agy']
  },
  'claude-code': {
    id: 'claude-code', cmd: 'claude', name: 'Claude', vendor: 'Anthropic', program: 'Claude Code',
    install: { win: 'irm https://claude.ai/install.ps1 | iex', unix: '(curl -fsSL https://claude.ai/install.sh || wget -qO- https://claude.ai/install.sh) | bash' },
    winPaths: ['{HOME}/.local/bin/claude.exe', '{APPDATA}/npm/claude.cmd', '{LOCALAPPDATA}/Programs/claude/claude.exe', '{LOCALAPPDATA}/AnthropicClaude/claude.exe'],
    unixPaths: ['{HOME}/.local/bin/claude', '{HOME}/.claude/local/claude', '{HOME}/.npm-global/bin/claude', '{HOME}/.bun/bin/claude', '/usr/local/bin/claude', '/usr/bin/claude', '/opt/homebrew/bin/claude'],
    searchRoots: []
  }
};
const ACCOUNT_IDS = Object.keys(DEFS);

const stripAnsi = (s) => String(s || '').replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, '').replace(/\x1b\][^\x07]*\x07/g, '');

function aiError(message, code) { const e = new Error(message); if (code) e.code = code; return e; }

// Rozpoznanie typowych błędów programów (limit darmowego planu, brak logowania).
const RX_LIMIT = /usage limit|rate.?limit|limit reached|quota|too many requests|\b429\b|resource.?exhausted|hit your .*limit|upgrade your (plan|subscription)/i;
const RX_AUTH = /not logged in|please log ?in|log ?in required|authenticat|unauthori[sz]ed|\b401\b|invalid.*(token|credential)|sign.?in (required|again)|expired.*(token|session)/i;

function classify(def, msg) {
  const m = stripAnsi(msg).trim().slice(-600);
  if (RX_LIMIT.test(m)) return aiError(`Wyczerpano limit konta ${def.name}. Spróbuj później albo połącz kolejne konto w Ustawieniach → AI – aplikacja przełączy się na nie automatycznie.`, 'AI_LIMIT');
  if (RX_AUTH.test(m)) return aiError(`Konto ${def.name} nie jest zalogowane (lub sesja wygasła). Otwórz Ustawienia → AI i kliknij „Połącz” przy ${def.name}.`, 'AI_AUTH');
  return aiError(`${def.program}: ${m || 'nieoczekiwana odpowiedź'}`);
}

const NO_FILES = 'Nie twórz ani nie modyfikuj żadnych plików i nie uruchamiaj poleceń. Odpowiedz wyłącznie wynikiem w żądanym formacie JSON.';

function fullPrompt(system, prompt, webSearch) {
  const web = webSearch ? 'Możesz korzystać z wyszukiwania w internecie (tylko wiedza ogólna).' : 'Nie korzystaj z internetu.';
  return `${system}\n\n---\n\n${prompt}\n\n${web} ${NO_FILES}`;
}

function workDir() { return fs.mkdtempSync(path.join(os.tmpdir(), 'asystent-ipet-')); }
function cleanup(dir) { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) { /* ignore */ } }

class CliProvider {
  constructor(id, settings) { this.def = DEFS[id]; this.settings = settings; }
  get id() { return this.def.id; }
  get label() { return `${this.def.name} (${this.def.program})`; }
  get isLocal() { return false; }
  locate() { return findBinary(this.def, (this.settings.ai.paths || {})[this.def.id] || (this.def.id === 'claude-code' ? this.settings.ai.claudePath : '')); }
  requireBin() {
    const bin = this.locate();
    if (!bin) throw aiError(`Nie znaleziono programu ${this.def.program}. Otwórz Ustawienia → AI i kliknij „Połącz” przy ${this.def.name}.`, 'AI_AUTH');
    return bin;
  }
  async version() {
    const bin = this.locate();
    if (!bin) return null;
    const r = await run(bin, ['--version'], { timeoutMs: 20000 });
    return stripAnsi(r.out || r.err).trim().split('\n')[0] || null;
  }
  async test() {
    const v = await this.version();
    if (!v) throw aiError(`Nie znaleziono programu ${this.def.program} na tym komputerze.`);
    const r = await this.run({ system: 'Jesteś testem połączenia.', prompt: 'Odpowiedz dokładnie tekstem: {"ok":true}', test: true });
    return `${this.def.name}: połączenie działa (${v}) – ${r.text.trim().slice(0, 40)}`;
  }
}

// ─────────── ChatGPT – Codex CLI (`codex exec`) ───────────
class CodexProvider extends CliProvider {
  constructor(settings) { super('codex', settings); }

  args({ outFile, webSearch, model }) {
    // read-only + wyłączone narzędzie powłoki: model nie czyta plików i nie uruchamia poleceń
    const a = ['exec', '--skip-git-repo-check', '--ephemeral', '--color', 'never', '--sandbox', 'read-only',
      '-c', 'features.shell_tool=false', '-c', `web_search=${webSearch ? 'live' : 'disabled'}`, '-o', outFile];
    const m = model || this.settings.ai.codexModel;
    if (m) a.push('-m', m);
    a.push('-'); // treść zapytania ze standardowego wejścia (bez limitu długości wiersza poleceń)
    return a;
  }

  async run({ system, prompt, images = [], webSearch = false, model }) {
    if (images.length) throw aiError('Zdjęcia nie są wysyłane do chmury – analiza obrazu odbywa się lokalnie.');
    const bin = this.requireBin();
    const work = workDir();
    const outFile = path.join(work, 'odpowiedz.txt');
    try {
      const r = await run(bin, this.args({ outFile, webSearch, model }), { input: fullPrompt(system, prompt, webSearch), cwd: work, timeoutMs: TIMEOUT });
      let text = '';
      try { text = fs.readFileSync(outFile, 'utf8'); } catch (_) { /* brak */ }
      if (text.trim()) return { text };
      if (r.timedOut) throw aiError('ChatGPT nie odpowiedział w wyznaczonym czasie.');
      throw classify(this.def, r.err || r.out || `kod ${r.code}`);
    } finally { cleanup(work); }
  }
}

// ─────────── Google Gemini – Antigravity CLI (`agy`, tryb bez okna) ───────────
function parseAgyOutput(out) {
  const lines = String(out || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let env = null;
  let deltas = '';
  for (const l of lines) {
    let j;
    try { j = JSON.parse(l); } catch (_) { continue; }
    if (j && j.event === 'result' && j.result) env = j.result;
    else if (j && j.event === 'step_update' && j.step_update && j.step_update.step_type === 'agent_response' && j.step_update.text_delta) deltas += j.step_update.text_delta;
    else if (j && (j.response !== undefined || j.status)) env = j;
  }
  if (!env) {
    // całe wyjście jako jeden obiekt JSON (sformatowany w wielu wierszach)
    try { const j = JSON.parse(String(out || '').trim()); if (j && typeof j === 'object') env = j.result || j; } catch (_) { /* nie JSON */ }
  }
  return { response: (env && env.response) || deltas || '', status: env && env.status, error: env && env.error };
}

class GeminiProvider extends CliProvider {
  constructor(settings) { super('gemini', settings); }

  // Krótsze zapytania: `-p` (tryb podstawowy). Dłuższe niż limit wiersza poleceń (Windows ~32 tys. znaków):
  // udokumentowany tryb strumieniowy – zapytanie jako zdarzenie JSON na standardowym wejściu.
  args({ model, full, stream }) {
    const a = ['--output-format', stream ? 'stream-json' : 'json', '--print-timeout', '12m', '--disable-slash-commands', '--sandbox'];
    if (stream) a.push('--input-format', 'stream-json');
    const m = model || this.settings.ai.geminiModel;
    if (m) a.push('--model', m);
    if (!stream) a.push('-p', full); // -p na końcu: agy traktuje dalsze argumenty jako treść
    return a;
  }

  async run({ system, prompt, images = [], webSearch = false, model }) {
    if (images.length) throw aiError('Zdjęcia nie są wysyłane do chmury – analiza obrazu odbywa się lokalnie.');
    const bin = this.requireBin();
    const work = workDir();
    const full = fullPrompt(system, prompt, webSearch);
    const stream = full.length > (process.platform === 'win32' ? 24000 : 100000);
    try {
      const input = stream ? JSON.stringify({ event: 'user', message: { content: full } }) + '\n' : null;
      const r = await run(bin, this.args({ model, full, stream }), { input, cwd: work, timeoutMs: TIMEOUT });
      const p = parseAgyOutput(r.out);
      if (p.response && String(p.response).trim() && p.status !== 'ERROR') return { text: String(p.response) };
      if (r.timedOut) throw aiError('Gemini nie odpowiedział w wyznaczonym czasie.');
      throw classify(this.def, [p.error, r.err, r.out].filter(Boolean).join('\n') || `kod ${r.code}`);
    } finally { cleanup(work); }
  }
}

// ─────────── Claude – Claude Code (`claude -p`) ───────────
class ClaudeCodeProvider extends CliProvider {
  constructor(settings) { super('claude-code', settings); }

  args({ webSearch, model, bin }) {
    const tools = webSearch ? ['WebSearch', 'WebFetch'] : [];
    const a = ['-p', '--output-format', 'json', '--no-session-persistence', '--model', model || this.settings.ai.model || 'sonnet'];
    if (tools.length) a.push('--tools', tools.join(','), '--allowedTools', tools.join(','));
    else a.push('--tools', process.platform === 'win32' && /\.(cmd|bat)$/i.test(bin || '') ? '""' : '');
    return a;
  }

  async run({ system, prompt, images = [], webSearch = false, model, test }) {
    if (images.length) throw aiError('Zdjęcia nie są wysyłane do chmury – analiza obrazu odbywa się lokalnie.');
    const bin = this.requireBin();
    const work = workDir();
    try {
      const r = await run(bin, this.args({ webSearch, model: model || (test ? 'haiku' : null), bin }), { input: fullPrompt(system, prompt, webSearch), cwd: work, timeoutMs: TIMEOUT });
      let parsed = null;
      try {
        parsed = JSON.parse(r.out);
        if (Array.isArray(parsed)) parsed = parsed.find((x) => x.type === 'result') || parsed[parsed.length - 1];
      } catch (_) { /* nie JSON */ }
      if (!parsed) {
        if (r.timedOut) throw aiError('Claude nie odpowiedział w wyznaczonym czasie.');
        throw classify(this.def, r.err || r.out || `kod ${r.code}`);
      }
      if (parsed.is_error) throw classify(this.def, String(parsed.result || parsed.subtype || 'błąd'));
      return { text: String(parsed.result || ''), usage: { costUsd: parsed.total_cost_usd || null } };
    } finally { cleanup(work); }
  }
}

// ─────────── klucz API Claude (zaawansowane) ───────────
class ApiProvider {
  constructor(settings, getKey) { this.settings = settings; this.getKey = getKey; }
  get id() { return 'api'; }
  get label() { return 'Klucz API Claude'; }
  get isLocal() { return false; }

  client() {
    const key = this.getKey();
    if (!key) throw aiError('Brak klucza API. Wklej klucz w Ustawieniach → AI → Zaawansowane.', 'AI_AUTH');
    const Anthropic = require('@anthropic-ai/sdk');
    const Ctor = Anthropic.default || Anthropic.Anthropic || Anthropic;
    return new Ctor({ apiKey: key, maxRetries: 2, timeout: 5 * 60 * 1000 });
  }

  async run({ system, prompt, images = [], webSearch = false, model, maxTokens = 16000 }) {
    if (images.length) throw aiError('Zdjęcia nie są wysyłane do chmury – analiza obrazu odbywa się lokalnie.');
    const client = this.client();
    const messages = [{ role: 'user', content: [{ type: 'text', text: prompt }] }];
    const params = { model: model || this.settings.ai.apiModel || 'claude-sonnet-5-5', max_tokens: maxTokens, system, messages };
    if (webSearch) params.tools = [API_WEB_SEARCH_TOOL];
    let texts = [];
    try {
      for (let i = 0; i < 5; i++) {
        const res = await client.messages.create(params);
        texts = res.content.filter((b) => b.type === 'text').map((b) => b.text);
        if (res.stop_reason === 'pause_turn') { messages.push({ role: 'assistant', content: res.content }); continue; }
        return { text: texts.join('\n'), usage: res.usage };
      }
    } catch (e) {
      if (e && (e.status === 429 || RX_LIMIT.test(e.message || ''))) throw aiError('Osiągnięto limit klucza API Claude. Spróbuj później.', 'AI_LIMIT');
      throw e;
    }
    return { text: texts.join('\n') };
  }

  async test() {
    const r = await this.run({ system: 'Jesteś testem połączenia.', prompt: 'Odpowiedz dokładnie tekstem: {"ok":true}', maxTokens: 50 });
    return `Połączenie działa (model ${this.settings.ai.apiModel}): ${r.text.trim().slice(0, 40)}`;
  }
}

function createProvider(id, settings, getKey) {
  if (id === 'api') return new ApiProvider(settings, getKey);
  if (id === 'gemini') return new GeminiProvider(settings);
  if (id === 'claude-code') return new ClaudeCodeProvider(settings);
  return new CodexProvider(settings);
}

// Kolejność prób: wybrane konto, a przy wyczerpanym limicie – kolejne połączone konta.
function providerChain(ai) {
  const first = ai.provider;
  if (!ai.fallback || first === 'api') return [first];
  const order = (ai.order && ai.order.length ? ai.order : ACCOUNT_IDS).filter((id) => ACCOUNT_IDS.includes(id));
  return [first, ...order.filter((id) => id !== first && ai.connected && ai.connected[id])];
}

function extractJson(text) {
  if (!text) throw new Error('Pusta odpowiedź modelu.');
  const blocks = [...text.matchAll(/```(?:json)?\s*([\s\S]*?)```/g)].map((m) => m[1]);
  const tries = [...blocks.reverse(), text];
  for (const t of tries) {
    try { return JSON.parse(t.trim()); } catch (_) { /* dalej */ }
    const starts = [t.indexOf('{'), t.indexOf('[')].filter((x) => x >= 0);
    if (!starts.length) continue;
    const s = Math.min(...starts);
    const closer = t[s] === '{' ? '}' : ']';
    const e = t.lastIndexOf(closer);
    if (e > s) {
      try { return JSON.parse(t.slice(s, e + 1)); } catch (_) { /* dalej */ }
    }
  }
  throw new Error('Nie udało się odczytać odpowiedzi modelu jako JSON.');
}

const findClaude = (customPath) => findBinary(DEFS['claude-code'], customPath);

module.exports = { DEFS, ACCOUNT_IDS, CodexProvider, GeminiProvider, ClaudeCodeProvider, ApiProvider, createProvider, providerChain, parseAgyOutput, classify, stripAnsi, extractJson, findClaude };
