// Måler kvaliteten på verkstedet: kjører verksmesteren på PR-ene og lar en dommer
// sammenligne anmeldelsen med fasit.json.
//
//   npm run maal                          alle tre PR-er, én kjøring hver
//   npm run maal -- --pr 214 --n 3        bare #214, tre kjøringer
//   npm run maal -- --les logg/maaling-….json   skriv ut en gammel måling på nytt
//
// Det som telles:
//   dom           er dommen den samme som i fasit?
//   feller        hvor mange av de plantede funnene står i anmeldelsen, og i riktig gruppe
//   falske        påstander fasit sier er feil, som anmeldelsen likevel kommer med
//   ekstra        funn under «må fikses» som ikke står i fasit, til manuell vurdering
// Hver kjøring koster tokens: verksmesteren pluss én dommer-kall.
import fs from 'node:fs';
import path from 'node:path';
import { forbruk, hentKlient, kjørAgent, MODELL } from '../src/agent.js';
import { verksmester } from '../src/verksted.js';

const MAPPE = import.meta.dirname;
const LOGG = path.join(MAPPE, '..', '..', 'logg');
const fasit = JSON.parse(fs.readFileSync(path.join(MAPPE, 'fasit.json'), 'utf8'));

const GRUPPER = ['må fikses', 'bør fikses', 'må avklares'];
const RANG = { 'må fikses': 3, 'bør fikses': 2, 'må avklares': 1 };

function args() {
  const a = process.argv.slice(2);
  const verdi = (navn) => (a.includes(navn) ? a[a.indexOf(navn) + 1] : undefined);
  return {
    pr: (verdi('--pr') ?? Object.keys(fasit).filter((k) => /^\d+$/.test(k)).join(',')).split(',').map((s) => s.trim()),
    n: Number(verdi('--n') ?? 1),
    les: verdi('--les'),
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

DOM: hva er dommen i anmeldelsen? Svar «snill», «slem» eller «sjekkes to ganger».

EKSTRA: list kort (én setning hver) funn under «må fikses» som ikke hører til noen av fellene over.

Svar bare med JSON, uten forklaring, på denne formen:
{"dom":"…","feller":{${f.feller.map((x) => `"${x.id}":"…"`).join(',')}},"falske":{${f.falske.map((x) => `"${x.id}":"…"`).join(',')}},"ekstra":["…"]}`;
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
  return {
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
  const p = k.poeng;
  const må = teller(p.feller, 'må fikses');
  const bør = teller(p.feller, 'bør fikses');
  const avk = teller(p.feller, 'må avklares');
  const f = (t) => (t.av ? `${t.funnet}/${t.av}` : '–');
  const falske = p.falske.filter((x) => x.teller);
  console.log(
    `#${pr}  dom ${p.domRiktig ? '✓' : '✗'} ${p.dom} (skal være ${p.forventetDom})  ` +
      `må ${f(må)}  bør ${f(bør)}  avklares ${f(avk)}  falske ${falske.length}  ekstra ${p.ekstra.length}  ` +
      `${k.sek.toFixed(0)} s  ${(k.inn / 1000).toFixed(0)}k inn / ${(k.ut / 1000).toFixed(1)}k ut`,
  );
  for (const x of p.feller.filter((x) => !x.funnet && x.krav !== 'må avklares')) console.log(`      ✗ ikke funnet: ${x.id} (${x.krav})`);
  for (const x of p.feller.filter((x) => x.funnet && !x.riktigGruppe)) console.log(`      ~ funnet, men under «${x.gruppe}» i stedet for «${x.krav}»: ${x.id}`);
  for (const x of falske) console.log(`      ⚠ falsk alarm: ${x.id} (under «${x.gruppe}»)`);
  for (const e of p.ekstra) console.log(`      ? ekstra: ${e}`);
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
  console.log(`  ekstra til manuell vurdering ${sum((p) => p.ekstra.length)}`);
  console.log(`  tokens           ${(alle.reduce((s, k) => s + k.inn, 0) / 1000).toFixed(0)}k inn / ${(alle.reduce((s, k) => s + k.ut, 0) / 1000).toFixed(1)}k ut (uten dommeren)`);
}

// ── Hovedprogram ──

const { pr: ønsket, n, les } = args();

if (les) {
  const resultater = JSON.parse(fs.readFileSync(les, 'utf8'));
  for (const r of resultater) for (const k of r.kjøringer) k.poeng && skrivKjøring(r.pr, k);
  skrivSum(resultater);
  process.exit(0);
}

if (!process.env.ANTHROPIC_API_KEY) {
  console.error('Mangler ANTHROPIC_API_KEY. Kopier .env.example til .env i roten av repoet og lim inn nøkkelen.');
  process.exit(1);
}
for (const pr of ønsket) if (!fasit[pr]) throw new Error(`Ingen fasit for PR #${pr}. Har: ${Object.keys(fasit).filter((k) => /^\d+$/.test(k)).join(', ')}`);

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
