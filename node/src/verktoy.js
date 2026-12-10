// Verktøyene nissene i kodegjennomgangen har. Et verktøy er en definisjon (det
// modellen ser) og en kjør-funksjon (det som faktisk skjer).
// kjør: null betyr stub, og da sendes verktøyet ikke til modellen.
import fs from 'node:fs';
import path from 'node:path';

const DATA = path.join(import.meta.dirname, '..', '..', 'data');
// Kodeprosjektet slik det var før pull requesten. les_fil og finn_bruk leser herfra.
const REPO = path.join(DATA, 'repo');
// git på Windows sjekker ut data/ med CRLF. Alt leses med \n, ellers får
// filnavnene i diffen en \r på slutten og les_diff finner ikke filen.
const lesRå = (sti) => fs.readFileSync(sti, 'utf8').replace(/\r\n/g, '\n');
const lesTekst = (...deler) => lesRå(path.join(DATA, ...deler));

// Hver pull request ligger i data/pr/<nummer>/. Nummeret må alltid oppgis.
const prTekst = (nr, fil) => lesTekst('pr', nr, fil);

export function finnPr(pr) {
  const alle = fs
    .readdirSync(path.join(DATA, 'pr'))
    .filter((n) => /^\d+$/.test(n))
    .sort((a, b) => Number(a) - Number(b));
  const pullRequestene = alle.map((n) => `#${n}`).join(', ');
  if (pr === undefined || pr === null || pr === '') {
    throw new Error(`Oppgi pr, nummeret på pull requesten. Pull requestene er: ${pullRequestene}`);
  }
  const s = String(pr).trim().replace(/^#/, '');
  if (alle.includes(s)) return s;
  throw new Error(`Fant ikke PR «${pr}». Pull requestene er: ${pullRequestene}`);
}

// Deler diffen opp per fil og setter linjenummeret i filen etter endringen foran
// hver linje, så nissene kan oppgi funn med fil og linje uten å regne selv.
//   +  16 | const d = ...     lagt til, linje 16 etter endringen
//   -     | const x = ...     fjernet, finnes ikke etter endringen
//      17 | ...               uendret
export function lesDiffen(nr) {
  let tekst = prTekst(nr, 'endring.diff');
  if (tekst.endsWith('\n')) tekst = tekst.slice(0, -1);
  const filer = [];
  let fil = null;
  let ny = 0;
  const vis = (merke, nr, resten) => `${merke}${nr} |${resten ? ` ${resten}` : ''}`;
  for (const linje of tekst.split('\n')) {
    if (linje.startsWith('diff --git ')) {
      const navn = linje.slice(linje.lastIndexOf(' b/') + 3);
      fil = { fil: navn, status: 'endret', lagt_til: 0, fjernet: 0, linjer: [linje], iHunk: false };
      filer.push(fil);
      continue;
    }
    if (!fil) continue;
    const hode = linje.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
    if (hode) {
      ny = Number(hode[1]);
      fil.iHunk = true;
      fil.linjer.push(linje);
      continue;
    }
    if (!fil.iHunk) {
      if (linje.startsWith('new file mode')) fil.status = 'ny';
      if (linje.startsWith('deleted file mode')) fil.status = 'slettet';
      fil.linjer.push(linje);
      continue;
    }
    const tegn = linje.slice(0, 1);
    const resten = linje.slice(1);
    if (tegn === '+') {
      fil.lagt_til += 1;
      fil.linjer.push(vis('+', String(ny++).padStart(4), resten));
    } else if (tegn === '-') {
      fil.fjernet += 1;
      fil.linjer.push(vis('-', '    ', resten));
    } else if (tegn === ' ' || tegn === '') {
      fil.linjer.push(vis(' ', String(ny++).padStart(4), resten));
    } else {
      fil.linjer.push(linje); // «\ No newline at end of file»
    }
  }
  return filer;
}

// Godtar hele stien (src/ruter/onsker.js) eller slutten av den (onsker.js).
function finnDiffFil(filer, sok) {
  const s = String(sok).trim().replace(/^\.\//, '');
  const eksakt = filer.filter((f) => f.fil === s);
  const treff = eksakt.length ? eksakt : filer.filter((f) => f.fil.endsWith(`/${s}`));
  if (treff.length === 1) return treff[0];
  if (!treff.length) {
    throw new Error(`Filen «${sok}» er ikke endret i pull requesten. Endrede filer: ${filer.map((f) => f.fil).join(', ')}`);
  }
  throw new Error(`«${sok}» matcher flere filer: ${treff.map((f) => f.fil).join(', ')}. Bruk hele stien.`);
}

export const lesPr = {
  definisjon: {
    name: 'les_pr',
    description:
      'Leser en pull request: tittel, forfatter og beskrivelsen av hva den gjør, pluss listen over endrede filer ' +
      '(status ny eller endret, og antall linjer lagt til og fjernet). Beskrivelsen er det forfatteren sier, ikke nødvendigvis det koden gjør. Et nummer som ikke finnes, gir listen over pull requestene.',
    input_schema: {
      type: 'object',
      properties: {
        pr: { type: 'number', description: 'Nummeret på pull requesten, f.eks. 213.' },
      },
      required: ['pr'],
    },
  },
  kjør: async ({ pr } = {}) => {
    const nr = finnPr(pr);
    return {
      beskrivelse: prTekst(nr, 'beskrivelse.md'),
      filer: lesDiffen(nr).map(({ fil, status, lagt_til, fjernet }) => ({ fil, status, lagt_til, fjernet })),
    };
  },
};

export const lesDiff = {
  definisjon: {
    name: 'les_diff',
    description:
      'Leser endringene i en pull request som unified diff. Uten fil: hele diffen. Med fil (hele stien eller filnavnet): bare den filen. ' +
      'Foran hver linje står linjenummeret i filen etter endringen, så funn kan oppgis med fil og linje. ' +
      'Linjer med + er lagt til, linjer med - er fjernet og har ikke nummer. Diffen viser bare de endrede linjene og noen linjer rundt.',
    input_schema: {
      type: 'object',
      properties: {
        fil: { type: 'string', description: 'Filen du vil se, f.eks. src/app.js eller app.js. Utelat for hele diffen.' },
        pr: { type: 'number', description: 'Nummeret på pull requesten, f.eks. 213.' },
      },
      required: ['pr'],
    },
  },
  kjør: async ({ fil, pr } = {}) => {
    const filer = lesDiffen(finnPr(pr));
    if (fil) return finnDiffFil(filer, fil).linjer.join('\n');
    return filer.map((f) => f.linjer.join('\n')).join('\n');
  },
};

function lesSeksjoner() {
  const [innledning, ...deler] = lesTekst('retningslinjer.md').split(/\n(?=## )/);
  return { innledning, seksjoner: deler.map((d) => ({ tittel: d.split('\n')[0].slice(3), tekst: d.trimEnd() })) };
}

export const lesRetningslinjer = {
  definisjon: {
    name: 'les_retningslinjer',
    description:
      'Leser avdelingens retningslinjer for kode. Hver seksjon har en dato for når den sist ble oppdatert. ' +
      'Uten seksjon: hele dokumentet. Med seksjon (nummer eller en del av navnet, f.eks. 1 eller sikkerhet): bare den seksjonen.',
    input_schema: {
      type: 'object',
      properties: {
        seksjon: { type: 'string', description: 'Nummer (1) eller navn (sikkerhet). Utelat for hele dokumentet.' },
      },
    },
  },
  kjør: async ({ seksjon } = {}) => {
    const { innledning, seksjoner } = lesSeksjoner();
    if (!seksjon) return [innledning.trimEnd(), ...seksjoner.map((s) => s.tekst)].join('\n\n');
    const s = String(seksjon).trim().toLowerCase();
    const treff = /^\d+\.?$/.test(s)
      ? seksjoner.filter((x) => x.tittel.startsWith(`${s.replace('.', '')}.`))
      : seksjoner.filter((x) => x.tittel.toLowerCase().includes(s));
    if (treff.length === 1) return treff[0].tekst;
    const titler = (liste) => liste.map((x) => x.tittel).join('; ');
    if (!treff.length) throw new Error(`Fant ingen seksjon som matcher «${seksjon}». Seksjonene er: ${titler(seksjoner)}`);
    throw new Error(`«${seksjon}» matcher flere seksjoner: ${titler(treff)}. Bruk nummeret.`);
  },
};

export const lesFil = {
  definisjon: {
    name: 'les_fil',
    description:
      'Leser en hel fil fra kodeprosjektet slik den var før pull requesten, med linjenummer foran hver linje. ' +
      'Bruk den for å se sammenhengen rundt en endring: det som står over og under, og resten av filen. ' +
      'Linjenumrene gjelder filen før endringen og kan avvike fra diffen. Filer som er nye i pull requesten, finnes ikke her.',
    input_schema: {
      type: 'object',
      properties: { fil: { type: 'string', description: 'Stien i prosjektet, f.eks. src/app.js.' } },
      required: ['fil'],
    },
  },
  kjør: async ({ fil } = {}) => {
    const sti = trygSti(fil);
    let tekst = lesRå(sti);
    if (tekst.endsWith('\n')) tekst = tekst.slice(0, -1);
    return tekst
      .split('\n')
      .map((linje, i) => `${String(i + 1).padStart(4)} |${linje ? ` ${linje}` : ''}`)
      .join('\n');
  },
};

// Alle filene i kodeprosjektet, som stier relativt til data/repo/ med /.
function repoFiler() {
  return fs
    .readdirSync(REPO, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => path.relative(REPO, path.join(d.parentPath ?? d.path, d.name)).split(path.sep).join('/'))
    .sort();
}

// Stien kommer fra modellen. Den må peke på en fil inne i data/repo/: ingen ../,
// ingen absolutt sti og ingen symlenke ut. Ellers, eller om filen ikke finnes,
// kastes en Error som lister filene som finnes.
function trygSti(fil) {
  const s = String(fil ?? '').trim().replace(/\\/g, '/').replace(/^\.\//, '');
  const ikkeFunnet = () =>
    new Error(`Fant ikke filen «${fil ?? ''}» i kodeprosjektet. Filene som finnes: ${repoFiler().join(', ')}`);
  if (!s || s.includes('\0') || path.isAbsolute(s) || /^[a-zA-Z]:/.test(s)) throw ikkeFunnet();
  const innenfor = (p, rot) => {
    const rel = path.relative(rot, p);
    return rel !== '' && rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
  };
  const sti = path.resolve(REPO, s);
  if (!innenfor(sti, REPO)) throw ikkeFunnet();
  let ekte;
  try {
    ekte = fs.realpathSync(sti);
  } catch {
    throw ikkeFunnet();
  }
  if (!innenfor(ekte, fs.realpathSync(REPO)) || !fs.statSync(ekte).isFile()) throw ikkeFunnet();
  return ekte;
}

export const finnBruk = {
  definisjon: {
    name: 'finn_bruk',
    description:
      'Søker etter et navn (funksjon, variabel, tabell, rute) i hele kodeprosjektet slik det var før pull requesten. ' +
      'Gir fil, linje og selve linjen for hvert treff. Nyttig for å se hvordan noe brukes andre steder, eller om det brukes i det hele tatt.',
    input_schema: {
      type: 'object',
      properties: { navn: { type: 'string', description: 'Teksten det søkes etter, f.eks. validerOnske.' } },
      required: ['navn'],
    },
  },
  // Vanlig tekstsøk (skiller store og små bokstaver). Linjenumrene gjelder filen
  // før endringen, som i les_fil. Ingen treff er et svar, ikke en feil.
  kjør: async ({ navn } = {}) => {
    const s = String(navn ?? '').trim();
    if (!s) throw new Error('Oppgi et navn å søke etter, f.eks. validerOnske.');
    const treff = [];
    for (const fil of repoFiler()) {
      const linjer = lesRå(path.join(REPO, fil)).split('\n');
      linjer.forEach((tekst, i) => {
        if (tekst.includes(s)) treff.push({ fil, linje: i + 1, tekst: tekst.trim() });
      });
    }
    return treff;
  },
};
