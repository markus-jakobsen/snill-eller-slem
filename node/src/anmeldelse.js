// Anmeldelsen på fast form. Verksmesteren leverer den med lever_anmeldelse, så
// funnene kommer som data (fil, linje, type) og ikke bare som fri tekst. Da kan
// den skrives ut likt hver gang, lagres for måling og senere postes som
// PR-kommentarer.
import fs from 'node:fs';
import path from 'node:path';
import { lesDiffen, finnPr } from './verktoy.js';

const LOGG = path.join(import.meta.dirname, '..', '..', 'logg');

// Anmeldelsene som er levert i denne kjøringen, siste per PR. En oppgave kan
// gjelde flere PR-er («Sammenlign #212 og #213»).
let levert = new Map();
export const hentLevert = () => [...levert.values()];
export const nullstillLevert = () => {
  levert = new Map();
};

// Gruppene fra verksmesteren, i rekkefølgen de vises. Bare «må fikses» kan gjøre
// en PR slem. «må avklares» og «fra før» kan gjelde filer PR-en ikke endrer
// (f.eks. docs/drift.md), de andre må stå i en endret fil.
export const GRUPPER = ['må fikses', 'bør fikses', 'må avklares', 'smak', 'fra før'];
const KAN_STA_UTENFOR_PR = ['må avklares', 'fra før'];

const funnSkjema = {
  type: 'object',
  properties: {
    fil: { type: 'string', description: 'Hele stien, som i diffen, f.eks. src/ruter/onsker.js.' },
    linje: { type: 'integer', description: 'Linjenummeret etter endringen (tallet foran | i diffen).' },
    gruppe: {
      type: 'string',
      enum: GRUPPER,
      description:
        'må fikses: bekreftet brudd på sikkerhets-, personvern- eller oppbevaringsreglene, eller feil som gir feil data, lekkasje eller tapt data. ' +
        'bør fikses: annet brudd på retningslinjene (navn, kommentarer, tester). må avklares: et menneske må avgjøre, eller ingen har kunnet bekrefte det. ' +
        'smak: forslag, ingen retningslinje krever det. fra før: i kode PR-en ikke endrer, teller ikke i dommen.',
    },
    kategori: {
      type: 'string',
      enum: ['sikkerhet', 'personvern', 'lesbarhet', 'feilhandtering', 'tester', 'avhengigheter', 'korrekthet', 'annet'],
    },
    retningslinje: {
      type: 'string',
      description: 'Seksjon og dato, f.eks. «§1 Sikkerhet (2025-03-04)». Påkrevd under «bør fikses», og når et funn under «må fikses» bryter en retningslinje.',
    },
    nisse: { type: 'string', description: 'Hvem som fant det. Flere nisser skilles med komma.' },
    kort: {
      type: 'string',
      description:
        'Én setning til mennesket, helst under 15 ord: hva er galt og hva det fører til. Ingen fil, linje eller paragraf, de vises for seg. ' +
        'F.eks. «Søketeksten limes inn i SQL, så hvem som helst kan lese hele databasen.»',
    },
    pastand: { type: 'string', description: 'Hele forklaringen: hva koden gjør, hvorfor det er et problem og hva som bør gjøres.' },
    hva_mangler: { type: 'string', description: 'Bare under «må avklares»: hva som mangler for å avgjøre det, eller hva som må måles.' },
  },
  required: ['fil', 'linje', 'gruppe', 'kategori', 'nisse', 'kort', 'pastand'],
};

export const leverAnmeldelse = {
  definisjon: {
    name: 'lever_anmeldelse',
    description:
      'Leverer den ferdige anmeldelsen. Kalles én gang til slutt, etter kontrollnissen. Ta med alle funn som står igjen, med gruppe (også smak og fra før), ' +
      'alle funn kontrollnissen fikk tatt ut, med grunnen, og testene testnissen foreslo. Får du en feil tilbake, rett den og kall igjen.',
    input_schema: {
      type: 'object',
      properties: {
        pr: { type: 'integer', description: 'Nummeret på pull requesten.' },
        dom: { type: 'string', enum: ['snill', 'slem', 'sjekkes to ganger'] },
        begrunnelse: {
          type: 'string',
          description: 'Én kort setning til mennesket: hovedgrunnen til dommen. Ikke list opp alle funnene, de står under.',
        },
        sporsmal: {
          type: 'array',
          items: { type: 'string' },
          description: 'Bare ved «sjekkes to ganger»: det et menneske må avklare. Ett kort spørsmål per punkt, høyst tre.',
        },
        funn: { type: 'array', items: funnSkjema, description: 'Funnene som står igjen etter kontrollnissen.' },
        tatt_ut: {
          type: 'array',
          description: 'Funn kontrollnissen sa ikke var støttet, og som derfor er tatt ut (falske alarmer fra nissene).',
          items: {
            type: 'object',
            properties: {
              fil: { type: 'string' },
              linje: { type: 'integer' },
              nisse: { type: 'string' },
              pastand: { type: 'string' },
              grunn: { type: 'string', description: 'Hvorfor kontrollnissen ikke støttet det.' },
            },
            required: ['fil', 'pastand', 'grunn'],
          },
        },
        tester: {
          type: 'array',
          description: 'Testene testnissen foreslo, høyst fem, de viktigste først.',
          items: {
            type: 'object',
            properties: {
              navn: { type: 'string', description: "Som i test('...')." },
              testfil: { type: 'string' },
              gjelder: { type: 'string', description: 'Fil og linje testen gjelder, f.eks. src/ruter/onsker.js:64.' },
              hva: { type: 'string', description: 'Oppsett, kall og forventet svar, kort.' },
            },
            required: ['navn', 'gjelder', 'hva'],
          },
        },
        kontroll: { type: 'string', description: 'Kort hva kontrollnissen endret (tatt ut, rettet, flyttet).' },
        usikkerhet: { type: 'string', description: 'Det du er usikker på, og hva ingen av nissene sjekket.' },
      },
      required: ['pr', 'dom', 'begrunnelse', 'funn', 'tatt_ut', 'tester'],
    },
  },
  kjør: async (anmeldelse) => {
    const nr = finnPr(anmeldelse.pr);
    const endrede = lesDiffen(nr).map((f) => f.fil);
    const problemer = [];
    (anmeldelse.funn ?? []).forEach((f, i) => {
      if (!GRUPPER.includes(f.gruppe)) problemer.push(`funn ${i + 1}: gruppe må være en av ${GRUPPER.join(', ')}`);
      if (!endrede.includes(f.fil) && !KAN_STA_UTENFOR_PR.includes(f.gruppe)) {
        problemer.push(`funn ${i + 1}: «${f.fil}» er ikke endret i PR #${nr} (gjelder det uendret kode, bruk gruppen «fra før»)`);
      }
      if (!Number.isInteger(f.linje) || f.linje < 1) problemer.push(`funn ${i + 1}: linje mangler`);
      if (f.gruppe === 'bør fikses' && !f.retningslinje?.trim()) problemer.push(`funn ${i + 1}: «bør fikses» uten retningslinje (seksjon og dato)`);
    });
    if (problemer.length) {
      throw new Error(`Anmeldelsen ble ikke levert. Rett dette og kall igjen:\n- ${problemer.join('\n- ')}\nEndrede filer: ${endrede.join(', ')}`);
    }
    const a = { ...anmeldelse, pr: Number(nr) };
    levert.set(a.pr, a);
    lagre(a);
    return 'Anmeldelsen er levert. Svar nå bare med dommen og én setning om hvorfor.';
  },
};

const plass = (f) => `\`${f.fil}${f.linje ? `:${f.linje}` : ''}\``;

const DOM = {
  snill: '🟢 SNILL: kan flettes',
  slem: '🔴 SLEM: må fikses før fletting',
  'sjekkes to ganger': '🟡 SJEKKES TO GANGER: trenger et menneske',
};
// Det farligste først. Innenfor samme kategori står funnene i den rekkefølgen de kom.
const ALVOR = ['sikkerhet', 'personvern', 'korrekthet', 'feilhandtering', 'tester', 'avhengigheter', 'lesbarhet', 'annet'];
const paragraf = (r) => r?.match(/§\s?\d+/)?.[0].replace(/\s/, '') ?? '';
// Eldre anmeldelser har ikke kort: da første setning av påstanden, kuttet.
const kortTekst = (f) => {
  const t = (f.kort ?? f.pastand ?? '').trim();
  const forste = f.kort ? t : (t.match(/^.*?[.!?](\s|$)/)?.[0] ?? t).trim();
  return forste.length > 140 ? `${forste.slice(0, 139)}…` : forste;
};

// Det mennesket leser: dom, én setning om hvorfor, og det som må fikses, én
// linje per funn. Alt annet ligger i detaljfilen.
export function somTekst(a) {
  const funn = a.funn ?? [];
  const mas = funn
    .filter((f) => f.gruppe === 'må fikses')
    .map((f, i) => ({ f, i }))
    .sort((x, y) => ALVOR.indexOf(x.f.kategori) - ALVOR.indexOf(y.f.kategori) || x.i - y.i)
    .map(({ f }) => f);
  const ut = [`PR #${a.pr}  ${DOM[a.dom] ?? a.dom}${a.forste_runde ? ' (avgjort i andre gjennomgang)' : ''}`, a.begrunnelse, ''];
  if (mas.length) {
    ut.push('Må fikses:');
    mas.forEach((f, i) => {
      const p = paragraf(f.retningslinje);
      ut.push(`${String(i + 1).padStart(2)}. ${f.fil}:${f.linje}  ${kortTekst(f)}${p ? ` (${p})` : ''}`);
    });
    ut.push('');
  }
  if (a.dom === 'sjekkes to ganger' && a.sporsmal?.length) {
    ut.push('Må avklares:', ...a.sporsmal.slice(0, 3).map((s) => `  - ${s}`), '');
  }
  const antall = (g) => funn.filter((f) => f.gruppe === g).length;
  const resten = [
    [antall('bør fikses'), 'bør fikses'],
    [antall('må avklares'), 'må avklares'],
    [antall('smak'), 'forslag'],
    [antall('fra før'), 'fra før'],
    [(a.tester ?? []).length, 'testforslag'],
  ].filter(([n]) => n);
  if (resten.length) ut.push(`Også ${resten.map(([n, t]) => `${n} ${t}`).join(', ')}: logg/anmeldelse-${a.pr}-detaljer.md`);
  return ut.join('\n').trimEnd();
}

// Hele anmeldelsen, med alt nissene fant, for den som vil grave.
export function somDetaljer(a) {
  const ut = [`# Anmeldelse av PR #${a.pr}`, '', `**Dom: ${a.dom}.**`, ''];
  if (a.forste_runde) {
    ut.push(`_Andre gjennomgang. Første runde ga «${a.forste_runde.dom}»: ${a.forste_runde.begrunnelse}_`, '');
  }
  if (a.dom === 'sjekkes to ganger') {
    ut.push(`**Et menneske må se på dette${a.forste_runde ? ' (også etter andre gjennomgang)' : ''}.**`, '');
  }
  ut.push(a.begrunnelse, '');
  if (a.sporsmal?.length) ut.push('Spørsmål til et menneske:', ...a.sporsmal.map((s) => `- ${s}`), '');
  const del =(tittel, liste, linje) => {
    ut.push(`## ${tittel} (${liste.length})`, '');
    if (!liste.length) ut.push('Ingen.');
    for (const x of liste) ut.push(`- ${linje(x)}`);
    ut.push('');
  };
  const funn = a.funn ?? [];
  const nisse = (f) => (f.nisse ? ` _(${f.nisse})_` : '');
  const iGruppe = (g) => funn.filter((f) => f.gruppe === g);
  const fullt = (f) => `${plass(f)} ${f.kategori}${f.retningslinje ? `, ${f.retningslinje}` : ''}: ${f.pastand}${nisse(f)}`;
  del('Må fikses', iGruppe('må fikses'), fullt);
  del('Bør fikses', iGruppe('bør fikses'), fullt);
  del('Må avklares', iGruppe('må avklares'), (f) => `${fullt(f)}${f.hva_mangler ? ` **Mangler:** ${f.hva_mangler}` : ''}`);
  del('Smak (forslag, påvirker ikke dommen)', iGruppe('smak'), (f) => `${plass(f)} ${f.pastand}${nisse(f)}`);
  del('Fra før (uendret kode, teller ikke i dommen)', iGruppe('fra før'), fullt);
  del('Tatt ut av kontrollnissen (falske alarmer)', a.tatt_ut ?? [], (f) =>
    `${plass(f)} ${f.pastand}${nisse(f)}. **Grunn:** ${f.grunn}`,
  );
  del('Foreslåtte tester', a.tester ?? [], (t) => `\`${t.navn}\`${t.testfil ? ` i ${t.testfil}` : ''}, gjelder ${t.gjelder}: ${t.hva}`);
  if (a.kontroll) ut.push('## Hva kontrollen endret', '', a.kontroll, '');
  if (a.usikkerhet) ut.push('## Usikkerhet', '', a.usikkerhet, '');
  return ut.join('\n');
}

export const anmeldelseFil = (pr) => path.join(LOGG, `anmeldelse-${pr}.json`);

export function lagre(a) {
  try {
    fs.mkdirSync(LOGG, { recursive: true });
    fs.writeFileSync(anmeldelseFil(a.pr), JSON.stringify(a, null, 2));
    fs.writeFileSync(path.join(LOGG, `anmeldelse-${a.pr}.md`), `${somTekst(a)}\n`);
    fs.writeFileSync(path.join(LOGG, `anmeldelse-${a.pr}-detaljer.md`), somDetaljer(a));
  } catch {
    // Lagringen skal ikke stoppe verkstedet.
  }
}
