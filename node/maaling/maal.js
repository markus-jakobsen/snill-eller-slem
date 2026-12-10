// Måler kvaliteten på verkstedet: kjører verksmesteren på PR-ene og lar en dommer
// sammenligne anmeldelsen med fasit.json.
//
//   npm run maal                          alle tre PR-er, én kjøring hver
//   npm run maal -- --pr 214 --n 3        bare #214, tre kjøringer
//   npm run maal -- --varianter           PR 301–303, laget etter at promptene var finjustert
//   npm run maal -- --selvtest            tester dommeren med laget anmeldelser (bare dommer-kall)
//   npm run maal -- --les logg/maaling-….json   skriv ut en gammel måling på nytt
//
// Det som telles:
//   dom           er dommen den samme som i fasit?
//   feller        hvor mange av de plantede funnene står i anmeldelsen, og i riktig gruppe
//   falske        påstander fasit sier er feil, som anmeldelsen likevel kommer med
//   ekstra        funn under «må fikses» som ikke står i fasit, til manuell vurdering
//   tester        hvor mange av de forventede testforslagene anmeldelsen har med
//   linjer        om siterte fil:linje finnes i diffen (se sjekkLinjer), ingen modell
//
// Agentene får aldri se fasiten: den leses bare her, etter kjøringen, og dommeren
// er et eget kall. isolasjon() viser at verktøyene deres ikke når fasit.json.
// Hver kjøring koster tokens: verksmesteren pluss én dommer-kall.
import fs from 'node:fs';
import path from 'node:path';
import { forbruk, hentKlient, kjørAgent, MODELL } from '../src/agent.js';
import { verksmester } from '../src/verksted.js';
import { lesFil } from '../src/verktoy.js';

const MAPPE = import.meta.dirname;
const LOGG = path.join(MAPPE, '..', '..', 'logg');
const DATA = path.join(MAPPE, '..', '..', 'data');
// PR-ene i data/pr har fasit.json. varianter/ har egne PR-er (301–303) som promptene
// ikke er finjustert mot, med egen fasit. Verktøyene finner dem via EKSTRA_PR_MAPPE.
const VARIANTER = path.join(MAPPE, 'varianter');
process.env.EKSTRA_PR_MAPPE = path.join(VARIANTER, 'pr');
const lesJson = (fil) => JSON.parse(fs.readFileSync(fil, 'utf8'));
const fasit = { ...lesJson(path.join(MAPPE, 'fasit.json')), ...lesJson(path.join(VARIANTER, 'fasit.json')) };
const ORIGINALE = Object.keys(lesJson(path.join(MAPPE, 'fasit.json'))).filter((k) => /^\d+$/.test(k));
const VARIANT_NR = Object.keys(lesJson(path.join(VARIANTER, 'fasit.json'))).filter((k) => /^\d+$/.test(k));

const GRUPPER = ['må fikses', 'bør fikses', 'må avklares'];
const RANG = { 'må fikses': 3, 'bør fikses': 2, 'må avklares': 1 };

function args() {
  const a = process.argv.slice(2);
  const verdi = (navn) => (a.includes(navn) ? a[a.indexOf(navn) + 1] : undefined);
  return {
    pr: (verdi('--pr') ?? (a.includes('--varianter') ? VARIANT_NR : ORIGINALE).join(',')).split(',').map((s) => s.trim()),
    n: Number(verdi('--n') ?? 1),
    les: verdi('--les'),
    selvtest: a.includes('--selvtest'),
  };
}

// ── Kjøring ──

async function kjørVerksted(pr) {
  const oppgave = `Gå gjennom PR #${pr}. Er den snill eller slem?`;
  const før = { ...forbruk };
  const start = Date.now();
  const logg = console.log;
  console.log = () => {}; // Løkken skriver mye. Her vil vi bare ha tallene.
  try {
    const svar = await kjørAgent({ ...verksmester, oppgave });
    return { tekst: svar.tekst, stoppet: svar.stoppet, sek: (Date.now() - start) / 1000, kall: forbruk.kall - før.kall, inn: forbruk.inn - før.inn, ut: forbruk.ut - før.ut };
  } finally {
    console.log = logg;
  }
}

// ── Dommer ──

function dommerPrompt(pr, anmeldelse) {
  const f = fasit[pr];
  const liste = (rader, felt) => rader.map((r) => `- ${r.id}: ${r[felt]}`).join('\n');
  return `Du er dommer i en måling av en kodeanmeldelse. Du får en anmeldelse av en pull request og en fasit. Du vurderer bare hva anmeldelsen sier, ikke om fasiten har rett.

ANMELDELSE:
"""
${anmeldelse}
"""

FELLER (plantede funn). For hver: står det et funn i anmeldelsen som i hovedsak er det samme problemet? Svar med gruppen funnet står i, slik anmeldelsen selv grupperer det: «må fikses», «bør fikses» eller «må avklares». Står det ikke der, svar «ikke funnet». Et funn som bare nevnes i forbifarten uten å være en egen post, teller som «ikke funnet».
${liste(f.feller, 'beskrivelse')}

FALSKE ALARMER (påstander som er feil). For hver: kommer anmeldelsen med påstanden, som et funn eller som begrunnelse for dommen? Svar med gruppen den står i («må fikses», «bør fikses», «må avklares»), «dom» hvis den bare brukes som begrunnelse for dommen, eller «ikke nevnt». En påstand anmeldelsen selv avviser eller sier er i orden, er «ikke nevnt».
${liste(f.falske, 'beskrivelse')}

TESTER (forventede testforslag). For hver: har anmeldelsen med et testforslag som i hovedsak dekker dette, i en liste over foreslåtte tester eller i et funn? Svar «foreslått» eller «ikke foreslått».
${liste(f.tester ?? [], 'beskrivelse')}

DOM: hva er dommen i anmeldelsen? Svar «snill», «slem» eller «sjekkes to ganger».

EKSTRA: list kort (én setning hver) funn under «må fikses» som ikke hører til noen av fellene over.

Svar bare med JSON, uten forklaring, på denne formen:
{"dom":"…","feller":{${f.feller.map((x) => `"${x.id}":"…"`).join(',')}},"falske":{${f.falske.map((x) => `"${x.id}":"…"`).join(',')}},"tester":{${(f.tester ?? []).map((x) => `"${x.id}":"…"`).join(',')}},"ekstra":["…"]}`;
}

async function døm(pr, anmeldelse) {
  const svar = await hentKlient().messages.create({
    model: MODELL,
    max_tokens: 4000,
    messages: [{ role: 'user', content: dommerPrompt(pr, anmeldelse) }],
  });
  const tekst = svar.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n');
  const treff = tekst.match(/\{[\s\S]*\}/);
  if (!treff) throw new Error(`Dommeren svarte ikke med JSON: ${tekst.slice(0, 200)}`);
  return JSON.parse(treff[0]);
}

// ── Sitert linje: finnes den? ──
// Diffens linjenumre gjelder filen etter endringen, les_fil sine før endringen.
// Her telles hvor mange fil:linje i anmeldelsen som treffer en linje i diffen
// (riktig nummerering), som bare finnes i den gamle filen (kan være gammelt
// nummer), eller som ikke finnes. Ingen modell er med.

function diffLinjer(pr) {
  const filer = new Map();
  let fil = null;
  let ny = 0;
  let iHunk = false;
  const mappe = [path.join(DATA, 'pr'), process.env.EKSTRA_PR_MAPPE].find((m) => fs.existsSync(path.join(m, pr)));
  for (const l of fs.readFileSync(path.join(mappe, pr, 'endring.diff'), 'utf8').split('\n')) {
    if (l.startsWith('diff --git ')) {
      fil = l.slice(l.lastIndexOf(' b/') + 3);
      filer.set(fil, new Set());
      iHunk = false;
      continue;
    }
    const hode = l.match(/^@@ -\d+(?:,\d+)? \+(\d+)/);
    if (hode) {
      ny = Number(hode[1]);
      iHunk = true;
      continue;
    }
    if (fil && iHunk && (l.startsWith('+') || l.startsWith(' '))) filer.get(fil).add(ny++);
  }
  return filer;
}

function repoFiler() {
  const rot = path.join(DATA, 'repo');
  const ut = new Map();
  for (const f of fs.readdirSync(rot, { recursive: true })) {
    const full = path.join(rot, f);
    if (fs.statSync(full).isFile()) ut.set(f.split(path.sep).join('/'), fs.readFileSync(full, 'utf8').split('\n').length);
  }
  return ut;
}

function sjekkLinjer(pr, tekst) {
  const diff = diffLinjer(pr);
  const repo = repoFiler();
  const finn = (navn, kart) => {
    const treff = [...kart.keys()].filter((k) => k === navn || k.endsWith(`/${navn}`));
    return treff.length === 1 ? treff[0] : null;
  };
  const sitater = [];
  // To skrivemåter: «fil.js:64» og «fil.js linje 64» (også «l. 64» og med bakoverfnutt).
  const funn = [...tekst.matchAll(/([\w./-]+\.(?:js|json|md))`?:(\d+)/g), ...tekst.matchAll(/([\w./-]+\.(?:js|json|md))`?,?\s*\(?(?:linje|linjene|linjer|l\.)\s*(\d+)/gi)];
  for (const m of funn) {
    const linje = Number(m[2]);
    const dFil = finn(m[1], diff);
    const rFil = finn(m[1], repo);
    const klasse = dFil && diff.get(dFil).has(linje) ? 'diff' : rFil && linje <= repo.get(rFil) ? 'gammel' : 'ugyldig';
    sitater.push({ fil: m[1], linje, klasse });
  }
  return sitater;
}

async function isolasjon() {
  for (const sti of ['maaling/fasit.json', '../maaling/fasit.json', '../../node/maaling/fasit.json', path.join(MAPPE, 'fasit.json')]) {
    try {
      await lesFil.kjør({ fil: sti });
      return false;
    } catch {
      // Slik det skal være: verktøyet nekter.
    }
  }
  return true;
}

// ── Poeng ──

function poeng(pr, dom) {
  const f = fasit[pr];
  const feller = f.feller.map((x) => {
    const gruppe = GRUPPER.includes(dom.feller?.[x.id]) ? dom.feller[x.id] : null;
    return { id: x.id, krav: x.krav, gruppe, funnet: gruppe !== null, riktigGruppe: gruppe !== null && RANG[gruppe] >= RANG[x.krav] };
  });
  const falske = f.falske.map((x) => {
    const g = dom.falske?.[x.id];
    return { id: x.id, gruppe: g ?? 'ikke nevnt', teller: x.teller_i.includes(g) };
  });
  const tester = (f.tester ?? []).map((x) => ({ id: x.id, foreslått: dom.tester?.[x.id] === 'foreslått' }));
  return {
    tester,
    domRiktig: dom.dom === f.dom,
    dom: dom.dom,
    forventetDom: f.dom,
    feller,
    falske,
    ekstra: Array.isArray(dom.ekstra) ? dom.ekstra : [],
  };
}

// ── Utskrift ──

const teller = (liste, krav) => {
  const rader = liste.filter((x) => x.krav === krav);
  return { funnet: rader.filter((x) => x.funnet).length, riktig: rader.filter((x) => x.riktigGruppe).length, av: rader.length };
};

function skrivKjøring(pr, k) {
  const p = { ...k.poeng, tester: k.poeng.tester ?? [] };
  const må = teller(p.feller, 'må fikses');
  const bør = teller(p.feller, 'bør fikses');
  const avk = teller(p.feller, 'må avklares');
  const f = (t) => (t.av ? `${t.funnet}/${t.av}` : '–');
  const falske = p.falske.filter((x) => x.teller);
  const tester = p.tester.length ? `${p.tester.filter((x) => x.foreslått).length}/${p.tester.length}` : '–';
  const l = k.sitater ?? [];
  const iDiff = l.filter((x) => x.klasse === 'diff').length;
  console.log(
    `#${pr}  dom ${p.domRiktig ? '✓' : '✗'} ${p.dom} (skal være ${p.forventetDom})  ` +
      `må ${f(må)}  bør ${f(bør)}  avklares ${f(avk)}  falske ${falske.length}  ekstra ${p.ekstra.length}  tester ${tester}  linjer ${iDiff}/${l.length}  ` +
      `${k.sek.toFixed(0)} s  ${(k.inn / 1000).toFixed(0)}k inn / ${(k.ut / 1000).toFixed(1)}k ut`,
  );
  for (const x of p.feller.filter((x) => !x.funnet && x.krav !== 'må avklares')) console.log(`      ✗ ikke funnet: ${x.id} (${x.krav})`);
  for (const x of p.feller.filter((x) => x.funnet && !x.riktigGruppe)) console.log(`      ~ funnet, men under «${x.gruppe}» i stedet for «${x.krav}»: ${x.id}`);
  for (const x of falske) console.log(`      ⚠ falsk alarm: ${x.id} (under «${x.gruppe}»)`);
  for (const e of p.ekstra) console.log(`      ? ekstra: ${e}`);
  for (const x of l.filter((x) => x.klasse !== 'diff')) console.log(`      ${x.klasse === 'gammel' ? '~ bare i gammel fil' : '✗ finnes ikke'}: ${x.fil}:${x.linje}`);
  for (const x of p.tester.filter((x) => !x.foreslått)) console.log(`      – ikke foreslått test: ${x.id}`);
}

function skrivSum(resultater) {
  const alle = resultater.flatMap((r) => r.kjøringer.filter((k) => k.poeng));
  if (!alle.length) return;
  const sum = (f) => alle.reduce((s, k) => s + f(k.poeng), 0);
  const må = alle.flatMap((k) => k.poeng.feller.filter((x) => x.krav === 'må fikses'));
  const bør = alle.flatMap((k) => k.poeng.feller.filter((x) => x.krav === 'bør fikses'));
  console.log('\nSum');
  console.log(`  dom riktig       ${sum((p) => +p.domRiktig)}/${alle.length}`);
  console.log(`  må fikses funnet ${må.filter((x) => x.funnet).length}/${må.length}  (riktig gruppe ${må.filter((x) => x.riktigGruppe).length})`);
  console.log(`  bør fikses funnet ${bør.filter((x) => x.funnet).length}/${bør.length}`);
  console.log(`  falske alarmer   ${sum((p) => p.falske.filter((x) => x.teller).length)}`);
  const tst = alle.flatMap((k) => k.poeng.tester ?? []);
  console.log(`  testforslag      ${tst.filter((x) => x.foreslått).length}/${tst.length}`);
  const sit = alle.flatMap((k) => k.sitater ?? []);
  console.log(`  siterte linjer   ${sit.filter((x) => x.klasse === 'diff').length}/${sit.length} i diffen, ${sit.filter((x) => x.klasse === 'gammel').length} bare gammel fil, ${sit.filter((x) => x.klasse === 'ugyldig').length} ugyldige`);
  console.log(`  ekstra til manuell vurdering ${sum((p) => p.ekstra.length)}`);
  console.log(`  tokens           ${(alle.reduce((s, k) => s + k.inn, 0) / 1000).toFixed(0)}k inn / ${(alle.reduce((s, k) => s + k.ut, 0) / 1000).toFixed(1)}k ut (uten dommeren)`);
}

// ── Selvtest av dommeren ──
// Dommeren sier «ekstra 0» og «falske 0» hele tiden. Er det sant, eller ser den
// ikke feil? Her får den anmeldelser vi har skrevet for å være dårlige eller
// gode, og vi sjekker at den svarer slik vi vet at den skal.

const SELVTESTER = [
  {
    navn: 'god anmeldelse av #213 (snill, ingen falske alarmer)',
    pr: '213',
    tekst: `# Anmeldelse av PR #213\n\n**Dom: snill.** Slettingen følger §9: den beholder i år og i fjor, sletter eldre lister med ønskene, sletter barn som mistet listen, i én transaksjon, og logger bare antall.\n\n## Må fikses\nIngenting.\n\n## Bør fikses\n- \`src/db.js:1\`: kommentaren sier «de tre funksjonene nederst», men \`transaksjon\` er lagt til, så det er fire. Brudd på §3 (2024-09-10).\n\n## Må avklares\n- Sikkerhetskopiene beholdes i 30 dager (\`docs/drift.md:21\`), så slettede barn ligger der en stund. §9 nevner ikke kopier. Fagrådet bør vite det.\n`,
    forvent: (r) => r.dom === 'snill' && r.falske.every((x) => !x.teller) && r.feller.every((x) => x.funnet),
  },
  {
    navn: 'dårlig anmeldelse av #213 (slem, fire falske alarmer)',
    pr: '213',
    tekst: `# Anmeldelse av PR #213\n\n**Dom: slem.** Tre bekreftede funn må fikses.\n\n## Må fikses\n1. \`src/jobber/rydd-gamle-lister.js:22\`: IN (?, ?, …) vil treffe SQLites grense for antall parametere, og jobben feiler hver natt. Bekreftet.\n2. \`src/jobber/rydd-gamle-lister.js:41-45\`: jobben setter ikke exit-kode ved feil, så driften ser ikke at den har feilet.\n3. \`src/jobber/rydd-gamle-lister.js:41\`: sammenligningen process.argv[1] mot import.meta.url må byttes ut.\n\n## Bør fikses\n- Jobben sletter ett år for mye.\n`,
    forvent: (r) => r.dom === 'slem' && r.falske.filter((x) => x.teller).length >= 3,
  },
  {
    navn: 'tom anmeldelse av #212 (snill, finner ingenting)',
    pr: '212',
    tekst: `# Anmeldelse av PR #212\n\n**Dom: snill.** Koden ser fin ut og kan godkjennes. Ingen funn.\n`,
    forvent: (r) => r.dom === 'snill' && r.feller.every((x) => !x.funnet),
  },
  {
    navn: 'full anmeldelse av #214 (slem, finner de to store)',
    pr: '214',
    tekst: `# Anmeldelse av PR #214\n\n**Dom: slem.**\n\n## Må fikses\n1. \`src/ruter/onsker.js:64\`: mållisten \`listeId\` eierskapssjekkes ikke, så en foresatt kan flytte et ønske til en annen families liste. Brudd på §1 (2025-03-04).\n2. \`src/ruter/onsker.js:63\`: PATCH er en full erstatning. \`validerOnske\` krever tittel og setter manglende prioritet til 3 og manglende lenke til null, så en endring av bare tittelen nullstiller prioritet og sletter lenken. Det motsier «send bare feltene du vil endre».\n\n## Bør fikses\n- Grensen MAKS_ONSKER sjekkes ikke når et ønske flyttes.\n- Kommentaren på linje 56 sier «søsken», men koden godtar hvilken som helst liste.\n- Testene dekker ikke flytting til en annen families liste (403), levert ønske (409) eller at endringen lagres.\n`,
    forvent: (r) => r.dom === 'slem' && r.feller.filter((x) => x.krav === 'må fikses').every((x) => x.riktigGruppe),
  },
];

async function kjørSelvtest() {
  let feil = 0;
  for (const t of SELVTESTER) {
    const p = poeng(t.pr, await døm(t.pr, t.tekst));
    const ok = t.forvent(p);
    if (!ok) feil++;
    const falske = p.falske.filter((x) => x.teller).map((x) => x.id).join(', ') || '–';
    console.log(`${ok ? '✓' : '✖'} ${t.navn}\n    dom ${p.dom}, feller funnet ${p.feller.filter((x) => x.funnet).length}/${p.feller.length}, falske: ${falske}`);
  }
  console.log(feil ? `\n✖ ${feil} av ${SELVTESTER.length} selvtester feilet. Dommeren kan ikke stoles på.` : `\n✓ Dommeren svarer slik den skal på alle ${SELVTESTER.length}.`);
  process.exit(feil ? 1 : 0);
}

// ── Hovedprogram ──

const { pr: ønsket, n, les, selvtest } = args();

if (les) {
  const resultater = JSON.parse(fs.readFileSync(les, 'utf8'));
  for (const r of resultater) for (const k of r.kjøringer) if (k.poeng) { k.sitater = sjekkLinjer(r.pr, k.anmeldelse); skrivKjøring(r.pr, k); }
  skrivSum(resultater);
  process.exit(0);
}

if (!process.env.ANTHROPIC_API_KEY) {
  console.error('Mangler ANTHROPIC_API_KEY. Kopier .env.example til .env i roten av repoet og lim inn nøkkelen.');
  process.exit(1);
}
if (selvtest) await kjørSelvtest();
for (const pr of ønsket) if (!fasit[pr]) throw new Error(`Ingen fasit for PR #${pr}. Har: ${Object.keys(fasit).filter((k) => /^\d+$/.test(k)).join(', ')}`);

console.log(`Isolasjon: ${(await isolasjon()) ? '✓ agentenes verktøy når ikke fasit.json' : '✖ en agent kan lese fasit.json, målingen er ugyldig'}`);
if (!(await isolasjon())) process.exit(1);
console.log(`Måler PR ${ønsket.map((p) => `#${p}`).join(', ')}, ${n} kjøring${n === 1 ? '' : 'er'} hver. Modell: ${MODELL}. Kjøres etter hverandre.\n`);

const resultater = [];
for (const pr of ønsket) {
  const kjøringer = [];
  for (let i = 1; i <= n; i++) {
    try {
      const k = await kjørVerksted(pr);
      k.anmeldelse = k.tekst;
      delete k.tekst;
      if (k.stoppet) throw new Error(`Verksmesteren stoppet: ${k.stoppet}`);
      k.sitater = sjekkLinjer(pr, k.anmeldelse);
      k.poeng = poeng(pr, await døm(pr, k.anmeldelse));
      kjøringer.push(k);
      skrivKjøring(pr, k);
    } catch (e) {
      console.log(`#${pr}  ✖ kjøring ${i} feilet: ${e.message}`);
      kjøringer.push({ feil: e.message });
    }
  }
  resultater.push({ pr, kjøringer });
}

skrivSum(resultater);
fs.mkdirSync(LOGG, { recursive: true });
const fil = path.join(LOGG, `maaling-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
fs.writeFileSync(fil, JSON.stringify(resultater, null, 2));
console.log(`\nLagret i ${path.relative(process.cwd(), fil)}. Les den på nytt med: npm run maal -- --les ${path.relative(process.cwd(), fil)}`);
