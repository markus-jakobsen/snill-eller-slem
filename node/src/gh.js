// Poster anmeldelsen som kommentarer på en pull request på GitHub.
//
//   npm run gh -- --pr 212 --fra ../logg/maaling-….json    tørrkjøring fra en lagret anmeldelse
//   npm run gh -- --pr 212                                  kjører verkstedet, så tørrkjøring
//   npm run gh -- --pr 212 --repo eier/repo --gh-pr 1 --post   poster på ekte, som gjennomgang på en pull request
//   npm run gh -- --pr 212 --repo eier/repo --gren pr-212 --post   poster som kommentarer på commit-en i grenen (uten pull request)
//
// Uten --post skrives bare ut hva som ville blitt postet. --post krever --repo og enten --gh-pr eller --gren,
// så ingenting havner på et repo ved et uhell. --pr er nummeret i data/pr, --gh-pr er nummeret på GitHub.
import fs from 'node:fs';
import path from 'node:path';
import { kjørAgent } from './agent.js';
import { festTilCommit, hentCommit, planlegg, postAnmeldelse, postCommitKommentarer, trekkUtFunn } from './github.js';
import { verksmester } from './verksted.js';

const a = process.argv.slice(2);
const verdi = (navn) => (a.includes(navn) ? a[a.indexOf(navn) + 1] : undefined);
const pr = verdi('--pr');
const fra = verdi('--fra');
const repo = verdi('--repo');
const ghPr = verdi('--gh-pr');
const gren = verdi('--gren');
const post = a.includes('--post');

if (!pr) throw new Error('Oppgi --pr, nummeret i data/pr. For eksempel: npm run gh -- --pr 212');
if (post && (!repo || (!ghPr && !gren))) throw new Error('--post krever --repo (eier/repo) og enten --gh-pr (nummeret på GitHub) eller --gren (grenen å kommentere på).');
if (ghPr && gren) throw new Error('Bruk enten --gh-pr eller --gren, ikke begge.');
if (!process.env.ANTHROPIC_API_KEY) throw new Error('Mangler ANTHROPIC_API_KEY. Kopier .env.example til .env i roten av repoet.');

// Varianter (301–303) ligger utenfor data/. Samme mappe som målingen bruker.
process.env.EKSTRA_PR_MAPPE = path.join(import.meta.dirname, '..', 'maaling', 'varianter', 'pr');

let anmeldelse;
if (fra) {
  const lagret = JSON.parse(fs.readFileSync(fra, 'utf8')).find((r) => r.pr === pr)?.kjøringer.find((k) => k.anmeldelse);
  if (!lagret) throw new Error(`Fant ingen lagret anmeldelse av PR #${pr} i ${fra}.`);
  anmeldelse = lagret.anmeldelse;
  console.log(`Bruker lagret anmeldelse av #${pr} fra ${fra}.\n`);
} else {
  const logg = console.log;
  console.log = () => {};
  try {
    anmeldelse = (await kjørAgent({ ...verksmester, oppgave: `Gå gjennom PR #${pr}. Er den snill eller slem?` })).tekst;
  } finally {
    console.log = logg;
  }
}

const utdrag = await trekkUtFunn(anmeldelse);
const plan = planlegg(pr, utdrag);

console.log(`Dom: ${utdrag.dom}`);
console.log(`\n── Linjekommentarer (${plan.kommentarer.length}) ──`);
for (const k of plan.kommentarer) console.log(`\n${k.path}:${k.line}\n${k.body.replace(/^/gm, '  ')}`);
console.log(`\n── Gjennomgangens tekst (der alt som ikke kan festes til en linje havner) ──\n\n${plan.body}`);
console.log(`\n${plan.utenfor.length} funn kunne ikke festes til en linje i diffen.`);

const commit = repo && gren ? await hentCommit(repo, gren) : null; // bare lesing
if (commit) {
  const { poster, ikkeFestet } = festTilCommit(plan, commit);
  console.log(`\nPå ${repo}@${gren} (${commit.sha.slice(0, 7)}) kan ${poster.length} av ${plan.kommentarer.length} linjekommentarer festes; ${ikkeFestet.length} går i sammendraget.`);
}

if (!post) {
  console.log('\nTørrkjøring: ingenting er postet. Legg til --repo, --gh-pr eller --gren, og --post for å poste.');
} else if (commit) {
  const svar = await postCommitKommentarer({ repo, commit, plan });
  console.log(`\nPostet ${svar.linjekommentarer} linjekommentarer og ett sammendrag på ${repo}@${gren}: ${svar.url}`);
} else {
  const svar = await postAnmeldelse({ repo, ghPr, plan });
  console.log(`\nPostet: ${svar.html_url}`);
}
