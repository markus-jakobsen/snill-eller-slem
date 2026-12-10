// Liten lokal server for verkstedvisningen: serverer spillet og lar deg velge hvilken PR
// verkstedet skal gjennomgå. PR-ene legges i kø og kjøres én om gangen med de ekte agentene
// (node src/index.js i node/), som skriver logg/verksted.js mens spillet viser det live.
//
//   node demo/server.mjs            → http://127.0.0.1:8765/verkstedet-spill.html
//   PORT=9000 node demo/server.mjs  (annen port)
//
// Lytter bare på 127.0.0.1. Serverer aldri punktfiler (.env), node_modules eller .git.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const ROT = path.resolve(import.meta.dirname, '..');
const NODE_MAPPE = path.join(ROT, 'node');
const PR_MAPPE = path.join(ROT, 'data', 'pr');
const PORT = Number(process.env.PORT) || 8765;
const PAUSE_MELLOM_KJORINGER_MS = 25_000;   // så resultatsidene rekker å vises før neste PR starter

const TYPER = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml',
};

// ---------------------------------------------------------------- PR-er og kø
function prListe() {
  try {
    return fs.readdirSync(PR_MAPPE).filter((n) => /^\d+$/.test(n)).sort((a, b) => a - b).map((nr) => {
      let tittel = '', gren = '';
      try {
        const md = fs.readFileSync(path.join(PR_MAPPE, nr, 'beskrivelse.md'), 'utf8');
        tittel = (/^#\s+(.+)$/m.exec(md) || [])[1]?.trim() || '';
        gren = (/`([^`]+)`\s*→/.exec(md) || [])[1] || '';
      } catch {}
      return { nr, tittel, gren };
    });
  } catch { return []; }
}

const tilstand = { kjorer: null, ko: [], ferdige: [], nesteStart: 0, feil: null };
let barn = null, timer = null;

function oppgaveFor(nr) { return `PR #${nr} har kommet inn. Gå gjennom den og si om den er snill eller slem.`; }

function startNeste() {
  if (tilstand.kjorer || !tilstand.ko.length) return;
  const vent = tilstand.nesteStart - Date.now();
  if (vent > 0) { clearTimeout(timer); timer = setTimeout(startNeste, vent); return; }
  if (!fs.existsSync(path.join(NODE_MAPPE, 'node_modules'))) { tilstand.feil = 'Kjør npm install i node/ først.'; return; }
  const nr = tilstand.ko.shift();
  tilstand.kjorer = { nr, start: Date.now() }; tilstand.feil = null;
  console.log(`\n🎄 Starter verkstedet på PR #${nr}`);
  // Argumentene sendes som liste, uten skall: ingen tekst fra nettleseren blir tolket som kommando.
  barn = spawn(process.execPath, ['src/index.js', oppgaveFor(nr)], { cwd: NODE_MAPPE, stdio: ['ignore', 'inherit', 'inherit'] });
  barn.on('exit', (kode) => {
    tilstand.ferdige.push({ nr, kode, tid: Date.now() });
    if (kode) tilstand.feil = `PR #${nr} stoppet med kode ${kode}. Se terminalen.`;
    console.log(`🎁 PR #${nr} ferdig (kode ${kode ?? 'stoppet'})`);
    tilstand.kjorer = null; barn = null;
    tilstand.nesteStart = Date.now() + PAUSE_MELLOM_KJORINGER_MS;
    startNeste();
  });
  barn.on('error', (e) => { tilstand.feil = e.message; });
}

function leggTil(nr) {
  if (!prListe().some((p) => p.nr === nr)) return `Fant ikke PR #${nr} i data/pr.`;
  if (tilstand.kjorer?.nr === nr || tilstand.ko.includes(nr)) return null;   // allerede på vei
  tilstand.ko.push(nr);
  if (!tilstand.kjorer && tilstand.nesteStart < Date.now()) tilstand.nesteStart = 0;
  startNeste();
  return null;
}

const status = () => ({
  kjorer: tilstand.kjorer, ko: tilstand.ko, feil: tilstand.feil,
  nesteOm: tilstand.ko.length && !tilstand.kjorer ? Math.max(0, tilstand.nesteStart - Date.now()) : 0,
  ferdige: tilstand.ferdige.slice(-10),
});

// ---------------------------------------------------------------- HTTP
const json = (res, kode, data) => { res.writeHead(kode, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(data)); };

function lesKropp(req) {
  return new Promise((ok) => { let s = ''; req.on('data', (d) => { s += d; if (s.length > 1e4) req.destroy(); }); req.on('end', () => { try { ok(JSON.parse(s || '{}')); } catch { ok({}); } }); });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://lokal');
  if (url.pathname === '/api/prer' && req.method === 'GET') return json(res, 200, prListe());
  if (url.pathname === '/api/status' && req.method === 'GET') return json(res, 200, status());
  if (url.pathname === '/api/kjor' && req.method === 'POST') {
    const nr = String((await lesKropp(req)).pr ?? '').replace(/^#/, '');
    if (!/^\d{1,6}$/.test(nr)) return json(res, 400, { feil: 'Ugyldig PR-nummer.' });
    const feil = leggTil(nr);
    return feil ? json(res, 404, { feil }) : json(res, 200, status());
  }
  if (url.pathname === '/api/stopp' && req.method === 'POST') {
    tilstand.ko = [];
    if (barn) barn.kill();
    return json(res, 200, status());
  }
  if (req.method !== 'GET') { res.writeHead(405); return res.end(); }

  // Statiske filer fra repoet, med strenge grenser.
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/') rel = '/verkstedet-spill.html';
  const fil = path.resolve(ROT, '.' + rel);
  const deler = path.relative(ROT, fil).split(path.sep);
  if (!fil.startsWith(ROT + path.sep) || deler.some((d) => d.startsWith('.') || d === 'node_modules') || !TYPER[path.extname(fil)]) {
    res.writeHead(404); return res.end();
  }
  fs.readFile(fil, (e, data) => {
    if (e) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': TYPER[path.extname(fil)], 'cache-control': 'no-store' });
    res.end(data);
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`🎅 Verkstedet: http://127.0.0.1:${PORT}/verkstedet-spill.html`);
  console.log(`   PR-er: ${prListe().map((p) => '#' + p.nr).join(', ') || '(ingen funnet i data/pr)'} · velg med ➕ i spillet`);
});
process.on('SIGINT', () => { if (barn) barn.kill(); process.exit(0); });
