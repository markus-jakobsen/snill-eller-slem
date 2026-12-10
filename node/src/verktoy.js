// Verktøyene nissene i kodegjennomgangen har. Et verktøy er en definisjon (det
// modellen ser) og en kjør-funksjon (det som faktisk skjer).
// kjør: null betyr stub, og da sendes verktøyet ikke til modellen.
import fs from 'node:fs';
import path from 'node:path';

const DATA = path.join(import.meta.dirname, '..', '..', 'data');
// Kodeprosjektet slik det var før pull requesten. les_fil og finn_bruk leser herfra.
const REPO = path.join(DATA, 'repo');
const lesTekst = (...deler) => fs.readFileSync(path.join(DATA, ...deler), 'utf8');

// Hver pull request ligger i data/pr/<nummer>/. Uten nummer gjelder det #212.
const STANDARD_PR = '212';

function finnPr(pr) {
  if (pr === undefined || pr === null || pr === '') return STANDARD_PR;
  const alle = fs
    .readdirSync(path.join(DATA, 'pr'))
    .filter((n) => /^\d+$/.test(n))
    .sort((a, b) => Number(a) - Number(b));
  const s = String(pr).trim().replace(/^#/, '');
  if (alle.includes(s)) return s;
  throw new Error(`Fant ikke PR «${pr}». Pull requestene er: ${alle.map((n) => `#${n}`).join(', ')}`);
}

// Deler diffen opp per fil og setter linjenummeret i filen etter endringen foran
// hver linje, så nissene kan oppgi funn med fil og linje uten å regne selv.
//   +  16 | const d = ...     lagt til, linje 16 etter endringen
//   -     | const x = ...     fjernet, finnes ikke etter endringen
//      17 | ...               uendret
function lesDiffen(nr) {
  let tekst = lesTekst('pr', nr, 'endring.diff');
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
      '(status ny eller endret, og antall linjer lagt til og fjernet). Beskrivelsen er det forfatteren sier, ikke nødvendigvis det koden gjør. Uten pr: #212. Et nummer som ikke finnes, gir listen over pull requestene.',
    input_schema: {
      type: 'object',
      properties: {
        pr: { type: 'number', description: 'Nummeret på pull requesten, f.eks. 213. Utelat for #212.' },
      },
    },
  },
  kjør: async ({ pr } = {}) => ({
    beskrivelse: lesTekst('pr', finnPr(pr), 'beskrivelse.md'),
    filer: lesDiffen(finnPr(pr)).map(({ fil, status, lagt_til, fjernet }) => ({ fil, status, lagt_til, fjernet })),
  }),
};

export const lesDiff = {
  definisjon: {
    name: 'les_diff',
    description:
      'Leser endringene i en pull request som unified diff. Uten fil: hele diffen. Med fil (hele stien eller filnavnet): bare den filen. ' +
      'Foran hver linje står linjenummeret i filen etter endringen, så funn kan oppgis med fil og linje. ' +
      'Linjer med + er lagt til, linjer med - er fjernet og har ikke nummer. Diffen viser bare de endrede linjene og noen linjer rundt. Uten pr: #212.',
    input_schema: {
      type: 'object',
      properties: {
        fil: { type: 'string', description: 'Filen du vil se, f.eks. src/app.js eller app.js. Utelat for hele diffen.' },
        pr: { type: 'number', description: 'Nummeret på pull requesten, f.eks. 213. Utelat for #212.' },
      },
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

// Alle filene under data/repo/ (også undermapper), som stier relativt til data/repo/
// med / som skilletegn, sortert.
function repoFiler(mappe = '') {
  return fs
    .readdirSync(path.join(REPO, mappe), { withFileTypes: true })
    .flatMap((e) => {
      const rel = mappe ? `${mappe}/${e.name}` : e.name;
      return e.isDirectory() ? repoFiler(rel) : [rel];
    })
    .sort();
}

// Samme form som les_diff: «  12 | kode».
function medLinjenummer(tekst) {
  const linjer = tekst.replace(/\n$/, '').split('\n');
  return linjer.map((l, i) => `${String(i + 1).padStart(4)} |${l ? ` ${l}` : ''}`).join('\n');
}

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
    const filer = repoFiler();
    const onsket = String(fil ?? '').trim();
    const finnes = () => `Filer i prosjektet: ${filer.join(', ')}`;
    if (!onsket) throw new Error(`Oppgi hvilken fil du vil lese. ${finnes()}`);
    // Stien kommer fra modellen. Løs den opp og sjekk at den havner inni REPO,
    // så verken ../ eller en absolutt sti slipper ut av data/repo/.
    const rotSti = fs.realpathSync(REPO);
    const sti = path.resolve(rotSti, onsket);
    const relativ = path.relative(rotSti, sti);
    if (relativ.startsWith('..') || path.isAbsolute(relativ)) {
      throw new Error(`Stien «${fil}» ligger utenfor kodeprosjektet. ${finnes()}`);
    }
    // Normaliserer til / så navnet kan sammenlignes med listen over filer.
    const navn = relativ.split(path.sep).join('/');
    if (!filer.includes(navn)) throw new Error(`Fant ikke filen «${fil}». ${finnes()}`);
    // Følger symbolske lenker og sjekker på nytt at målet fortsatt er inni REPO.
    const ekte = path.relative(rotSti, fs.realpathSync(sti));
    if (ekte.startsWith('..') || path.isAbsolute(ekte)) {
      throw new Error(`Stien «${fil}» ligger utenfor kodeprosjektet. ${finnes()}`);
    }
    return medLinjenummer(fs.readFileSync(sti, 'utf8'));
  },
};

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
  kjør: async ({ navn } = {}) => {
    const sok = String(navn ?? '');
    if (!sok.trim()) throw new Error('Oppgi navnet du vil søke etter.');
    const treff = [];
    for (const fil of repoFiler()) {
      fs.readFileSync(path.join(REPO, fil), 'utf8')
        .split('\n')
        .forEach((tekst, i) => {
          if (tekst.includes(sok)) treff.push({ fil, linje: i + 1, tekst });
        });
    }
    return treff; // Ingen treff er et svar (tom liste), ikke en feil.
  },
};
