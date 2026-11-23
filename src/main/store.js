'use strict';
// Trwały magazyn danych w pliku JSON (zapis atomowy). Wszystko zostaje na tym komputerze.
const fs = require('fs');
const path = require('path');

function defaultSchoolYear(d = new Date()) {
  const y = d.getMonth() >= 7 ? d.getFullYear() : d.getFullYear() - 1; // od sierpnia – nowy rok szkolny
  return `${y}/${y + 1}`;
}

const DEFAULT_SETTINGS = {
  school: { nazwa: '', miejscowosc: '', dyrektor: '', rokSzkolny: defaultSchoolYear() },
  team: [], // [{ name, role }] – członkowie zespołu do protokołów i podpisów
  ai: {
    provider: 'codex', // 'codex' (ChatGPT) | 'gemini' (Google) | 'claude-code' (Claude) | 'api' (klucz API Claude)
    order: ['codex', 'gemini', 'claude-code'], // kolejność kont zapasowych
    fallback: true, // po wyczerpaniu limitu – kolejne połączone konto
    connected: { codex: false, gemini: false, 'claude-code': false },
    consent: {}, // id -> data zgody na instalację i logowanie przez aplikację
    paths: { codex: '', gemini: '', 'claude-code': '' }, // ścieżki wskazane ręcznie
    model: 'sonnet', // aliasy Claude Code: sonnet / opus / haiku
    codexModel: '', // puste = domyślny model konta ChatGPT
    geminiModel: '', // puste = automatyczny wybór
    apiModel: 'claude-sonnet-5-5',
    claudePath: '',
    useWebSearch: true
  },
  // runInBackground: false – przycisk zamknięcia (Zakończ) kończy pracę aplikacji
  agent: { autoAnalyze: true, autoResearch: true, autoGenerate: true, runInBackground: false, notifications: true },
  ui: { theme: 'system' }
};

const DATA_VERSION = 2;
const PROVIDERS = ['codex', 'gemini', 'claude-code', 'api'];

const DEFAULT_DATA = {
  version: DATA_VERSION,
  settings: DEFAULT_SETTINGS,
  students: {}, // id -> uczeń (dane osobowe, dokumenty, wyniki agenta)
  outbox: [], // dziennik wysyłek do AI (tylko treść po pseudonimizacji)
  notified: {}
};

// Migracja danych z wcześniejszych wersji aplikacji.
function migrate(d, raw) {
  const from = (raw && raw.version) || 1;
  const ai = d.settings.ai;
  if (from < 2) {
    // usunięto tryby „Lokalny model (Ollama)” i „Bez AI”
    const old = raw && raw.settings && raw.settings.ai && raw.settings.ai.provider;
    if (old === 'claude-code') ai.connected['claude-code'] = true; // zweryfikuje stan konta przy starcie
    if (ai.claudePath && !ai.paths['claude-code']) ai.paths['claude-code'] = ai.claudePath;
    // przycisk zamknięcia ma domyślnie kończyć pracę aplikacji
    d.settings.agent.runInBackground = false;
  }
  if (!PROVIDERS.includes(ai.provider)) ai.provider = 'codex';
  delete ai.ollamaUrl;
  delete ai.ollamaModel;
  d.version = DATA_VERSION;
  return from < DATA_VERSION;
}

function deepMerge(base, extra) {
  if (Array.isArray(base)) return Array.isArray(extra) ? extra : base;
  if (base && typeof base === 'object') {
    const out = { ...base };
    if (extra && typeof extra === 'object' && !Array.isArray(extra)) {
      for (const k of Object.keys(extra)) out[k] = k in base ? deepMerge(base[k], extra[k]) : extra[k];
    }
    return out;
  }
  return extra === undefined ? base : extra;
}

class Store {
  constructor(dir) {
    this.dir = dir;
    fs.mkdirSync(dir, { recursive: true });
    this.file = path.join(dir, 'asystent-ipet-dane.json');
    this.data = this._load();
    if (this.migrated) this.save();
  }

  _load() {
    try {
      const raw = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      const d = deepMerge(JSON.parse(JSON.stringify(DEFAULT_DATA)), raw);
      d.students = raw.students || {};
      this.migrated = migrate(d, raw);
      return d;
    } catch (e) {
      if (fs.existsSync(this.file)) {
        try { fs.copyFileSync(this.file, this.file + '.uszkodzony-' + Date.now()); } catch (_) { /* ignore */ }
      }
      return JSON.parse(JSON.stringify(DEFAULT_DATA));
    }
  }

  save() {
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 1), 'utf8');
    fs.renameSync(tmp, this.file);
  }

  get settings() { return this.data.settings; }

  updateSettings(patch) {
    this.data.settings = deepMerge(this.data.settings, patch);
    if (patch && Array.isArray(patch.team)) this.data.settings.team = patch.team;
    this.save();
    return this.data.settings;
  }

  students() { return Object.values(this.data.students).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')); }

  saveStudent(s) {
    if (!s || !s.id) throw new Error('Brak identyfikatora ucznia.');
    s.updatedAt = new Date().toISOString();
    if (!s.createdAt) s.createdAt = s.updatedAt;
    this.data.students[s.id] = s;
    this.save();
    return s;
  }

  deleteStudent(id) {
    delete this.data.students[id];
    this.save();
  }

  logOutbox(entry) {
    this.data.outbox.unshift({ at: new Date().toISOString(), ...entry });
    this.data.outbox = this.data.outbox.slice(0, 80);
    this.save();
  }
}

module.exports = { Store, DEFAULT_SETTINGS, DATA_VERSION, defaultSchoolYear, deepMerge, migrate };
