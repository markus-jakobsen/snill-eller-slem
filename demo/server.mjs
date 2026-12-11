// Liten lokal server for verkstedvisningen: serverer spillet og lar deg velge hvilke PR-er
// verkstedet skal gjennomgå. Flere PR-er kjøres samtidig med de ekte agentene
// (node src/index.js i node/), hver med sin egen hendelseslogg logg/verksted-<pr>.js,
// og verkstedet-flere.html viser ett verksted per PR side om side.
//
//   node demo/server.mjs                   → http://127.0.0.1:8765/
//   PORT=9000 node demo/server.mjs         (annen port)
//   MAKS_SAMTIDIG=2 node demo/server.mjs   (høyst 2 PR-er samtidig, resten venter i kø; standard 3)
//   DEMO_UTEN_API=1 node demo/server.mjs   (spiller av eksempelloggen i stedet for å kalle agentene)
//
// Lytter bare på 127.0.0.1. Serverer aldri punktfiler (.env), node_modules eller .git.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const ROT = path.resolve(import.meta.dirname, '..');
const NODE_MAPPE = path.join(ROT, 'node');
const PR_MAPPE = path.join(ROT, 'data', 'pr');
const LOGG_MAPPE = path.join(ROT, 'logg');
const PORT = Number(process.env.PORT) || 8765;
const MAKS_SAMTIDIG = Math.max(1, Number(process.env.MAKS_SAMTIDIG) || 3);
const UTEN_API = ['1', 'true', 'ja'].includes(String(process.env.DEMO_UTEN_API || '').toLowerCase());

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

const kjorer = new Map();          // nr → { nr, start, barn }
let ko = [];                       // PR-nummer som venter på en ledig plass
const ferdige = [];                // { nr, kode, tid }
let feil = null;
let generasjon = 0;                // økes ved nullstilling, så gamle kjøringer ikke dukker opp igjen som «ferdige»

const oppgaveFor = (nr) => `PR #${nr} har kommet inn. Gå gjennom den og si om den er snill eller slem.`;
const loggFor = (nr) => path.join(LOGG_MAPPE, `verksted-${nr}.js`);

function startNeste() {
  while (kjorer.size < MAKS_SAMTIDIG && ko.length) {
    if (!UTEN_API && !fs.existsSync(path.join(NODE_MAPPE, 'node_modules'))) { feil = 'Kjør npm install i node/ først.'; return; }
    const nr = ko.shift();
    feil = null;
    console.log(`\n🎄 Starter verkstedet på PR #${nr} (${kjorer.size + 1} av høyst ${MAKS_SAMTIDIG} samtidig)`);
    // Argumentene sendes som liste, uten skall: ingen tekst fra nettleseren blir tolket som kommando.
    // Utdata får PR-nummeret foran hver linje, så det går an å skille kjøringene i terminalen.
    const args = UTEN_API ? [path.join(ROT, 'demo', 'falsk-kjoring.mjs'), nr] : ['src/index.js', oppgaveFor(nr)];
    const barn = spawn(process.execPath, args, {
      cwd: NODE_MAPPE, stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, VERKSTED_LOGG_FIL: loggFor(nr), FORCE_COLOR: '1' },
    });
    const merk = (strøm, ut) => {
      let rest = '';
      strøm.on('data', (d) => {
        const linjer = (rest + d).split('\n'); rest = linjer.pop();
        for (const l of linjer) ut.write(`[#${nr}] ${l}\n`);
      });
      strøm.on('end', () => { if (rest) ut.write(`[#${nr}] ${rest}\n`); });
    };
    merk(barn.stdout, process.stdout); merk(barn.stderr, process.stderr);
    const gen = generasjon;
    kjorer.set(nr, { nr, start: Date.now(), barn });
    barn.on('exit', (kode) => {
      if (gen !== generasjon) return;   // stoppet av nullstilling
      ferdige.push({ nr, kode, tid: Date.now() });
      if (ferdige.length > 20) ferdige.shift();
      if (kode) feil = `PR #${nr} stoppet med kode ${kode}. Se terminalen.`;
      console.log(`🎁 PR #${nr} ferdig (kode ${kode ?? 'stoppet'})`);
      kjorer.delete(nr);
      startNeste();
    });
    barn.on('error', (e) => { feil = e.message; });
  }
}

function leggTil(nr) {
  if (!prListe().some((p) => p.nr === nr)) return `Fant ikke PR #${nr} i data/pr.`;
  if (kjorer.has(nr) || ko.includes(nr)) return null;   // allerede på vei
  ko.push(nr);
  startNeste();
  return null;
}

const status = () => ({
  kjorer: [...kjorer.values()].map(({ nr, start }) => ({ nr, start })),
  ko, feil, maks: MAKS_SAMTIDIG,
  ferdige: ferdige.slice(-10),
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
    const f = leggTil(nr);
    return f ? json(res, 404, { feil: f }) : json(res, 200, status());
  }
  if (url.pathname === '/api/nullstill' && req.method === 'POST') {
    // Alt fra start: stopp kjøringer, tøm kø og ferdigliste, slett loggene serveren har laget.
    generasjon++;
    ko = []; ferdige.length = 0; feil = null;
    const barnene = [...kjorer.values()].map((k) => k.barn);
    kjorer.clear();
    await Promise.all(barnene.map((b) => new Promise((ok) => { if (b.exitCode !== null) return ok(); b.once('exit', ok); b.kill(); setTimeout(ok, 3000); })));
    try { for (const f of fs.readdirSync(LOGG_MAPPE)) if (/^verksted-\d+\.js$/.test(f)) fs.rmSync(path.join(LOGG_MAPPE, f), { force: true }); } catch {}
    console.log('↺ Nullstilt: alle kjøringer stoppet og PR-loggene slettet');
    return json(res, 200, status());
  }
  if (url.pathname === '/api/stopp' && req.method === 'POST') {
    // { pr } stopper én PR (også i kø); uten pr stoppes alt.
    const nr = String((await lesKropp(req)).pr ?? '');
    if (nr) { ko = ko.filter((n) => n !== nr); kjorer.get(nr)?.barn.kill(); }
    else { ko = []; for (const k of kjorer.values()) k.barn.kill(); }
    return json(res, 200, status());
  }
  if (req.method !== 'GET') { res.writeHead(405); return res.end(); }

  // Statiske filer fra repoet, med strenge grenser.
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/') rel = '/verkstedet-flere.html';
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

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.error(`\n⚠ Port ${PORT} er opptatt: verkstedet kjører trolig allerede i et annet vindu.`);
    console.error(`  Åpne http://127.0.0.1:${PORT}/ , eller stopp den andre med Ctrl+C der.`);
    console.error('  Vil du kjøre to samtidig: sett en annen port, f.eks. $env:PORT=8766 i PowerShell.\n');
    process.exit(1);
  }
  throw e;
});
server.listen(PORT, '127.0.0.1', () => {
  console.log(`🎅 Verkstedet: http://127.0.0.1:${PORT}/`);
  console.log('   Stopp serveren med Ctrl+C her (pågående kjøringer stoppes også).');
  console.log(`   PR-er: ${prListe().map((p) => '#' + p.nr).join(', ') || '(ingen funnet i data/pr)'} · høyst ${MAKS_SAMTIDIG} samtidig · velg med ➕`);
  if (UTEN_API) console.log('   DEMO_UTEN_API: spiller av demo/eksempel-logg.js, ingen API-kall');
});
process.on('SIGINT', () => { for (const k of kjorer.values()) k.barn.kill(); process.exit(0); });
