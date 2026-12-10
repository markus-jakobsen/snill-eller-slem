// Spiller av demo/eksempel-logg.js som om det var en ekte kjøring, uten API-kall.
// Brukes av demo/server.mjs når DEMO_UTEN_API=1, for å teste visningen eller vise den frem offline.
//
//   node demo/falsk-kjoring.mjs 213     (skriver til VERKSTED_LOGG_FIL, ellers logg/verksted.js)
//
// PR-nummeret byttes inn i teksten, og #213/#214 får en annen dom enn #212 så tavla får litt variasjon.
import fs from 'node:fs';
import path from 'node:path';

const nr = String(process.argv[2] || '212').replace(/\D/g, '') || '212';
const fil = process.env.VERKSTED_LOGG_FIL || path.resolve(import.meta.dirname, '..', 'logg', 'verksted.js');
const fart = Number(process.env.FART) || 1;
const DOM = { 213: 'snill', 214: 'sjekkes to ganger' };

const linjer = fs.readFileSync(path.join(import.meta.dirname, 'eksempel-logg.js'), 'utf8')
  .split(/\r?\n/).filter((l) => l.startsWith('verksted('));

fs.mkdirSync(path.dirname(fil), { recursive: true });
fs.writeFileSync(fil, '');
const t0 = Date.now();
for (const linje of linjer) {
  const h = JSON.parse(linje.slice('verksted('.length, linje.lastIndexOf(')')));
  const vent = h.ms / fart - (Date.now() - t0);
  if (vent > 0) await new Promise((ok) => setTimeout(ok, vent));
  let ut = linje.replaceAll('212', nr);
  if (DOM[nr]) ut = ut.replace('**Dom: slem.**', `**Dom: ${DOM[nr]}.**`);
  fs.appendFileSync(fil, `${ut}\n`);
}
console.log(`(uten API) PR #${nr} ferdig`);
