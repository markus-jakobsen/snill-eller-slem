// Fyller et tomt GitHub-repo med Ønskelisten og PR-ene fra data/pr, så verkstedet
// har ekte pull requests å kommentere på.
//
//   npm run gh-oppsett -- --repo eier/repo            lager alt lokalt og sjekker at diffene passer, skriver ikke til GitHub
//   npm run gh-oppsett -- --repo eier/repo --gjor     pusher og åpner PR-ene
//   --pr 212,213,214                                   hvilke PR-er (standard: 212,213,214)
//   --uten-pr                                          bare push grenene og hopp over å opprette pull requests (for tokens uten tilgang til pull requests)
//   --fortsett                                         fortsett i et repo som alt har main og noen grener (for eksempel etter en feil). Pusher bare det som mangler og åpner PR-er som mangler. Skriver aldri over noe.
//
// Hva som skjer med --gjor:
//   1. main får innholdet i data/repo (Ønskelisten slik den var før PR-ene)
//   2. hver PR får en gren (pr-212 …) med diffen anvendt, og en pull request mot main
// GitHub nummererer PR-ene selv (#1, #2 …). Tittelen sier hvilket nummer de har i data/pr.
// Avbryter hvis repoet ikke er tomt. Tokenet sendes til git via GIT_ASKPASS og står aldri i en kommandolinje.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROT = path.join(import.meta.dirname, '..', '..');
try {
  process.loadEnvFile(path.join(ROT, '.env'));
} catch {
  // Ingen .env. Da må GITHUB_TOKEN være satt i miljøet.
}

const a = process.argv.slice(2);
const verdi = (navn) => (a.includes(navn) ? a[a.indexOf(navn) + 1] : undefined);
const repo = verdi('--repo');
const gjor = a.includes('--gjor');
const fortsett = a.includes('--fortsett');
const utenPr = a.includes('--uten-pr');
const prer = (verdi('--pr') ?? '212,213,214').split(',').map((s) => s.trim());
const token = process.env.GITHUB_TOKEN;

if (!repo || !/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('Oppgi --repo eier/repo.');
if (!token) throw new Error('Mangler GITHUB_TOKEN. Legg den i .env i roten av repoet.');

const gh = async (sti, init = {}) => {
  const svar = await fetch(`https://api.github.com${sti}`, {
    ...init,
    headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'slem-verksted', ...(init.body ? { 'content-type': 'application/json' } : {}) },
  });
  const tekst = await svar.text();
  if (!svar.ok) throw new Error(`GitHub ${svar.status} på ${sti}: ${tekst.slice(0, 300)}`);
  return tekst ? JSON.parse(tekst) : {};
};

// Generisk forfatter, så ikke noens navn eller e-post havner i historikken.
const IDENTITET = ['-c', 'user.name=slem-verksted', '-c', 'user.email=slem-verksted@users.noreply.github.com'];
// Tom credential.helper: ellers svarer macOS-nøkkelringen med en lagret innlogging før tokenet blir brukt.
const BARE_TOKEN = ['-c', 'credential.helper='];

// Sikkerhet: ikke skriv til et repo som allerede har innhold.
const grener = await gh(`/repos/${repo}/branches?per_page=100`);
const påGitHub = new Set(grener.map((g) => g.name));
if (!fortsett && grener.length) throw new Error(`${repo} har allerede grener (${[...påGitHub].join(', ')}). Avbryter, så ingenting overskrives. Bruk --fortsett for å fylle på.`);
if (fortsett && !påGitHub.has('main')) throw new Error(`${repo} har ingen main å fortsette fra. Kjør uten --fortsett.`);

const arbeid = fs.mkdtempSync(path.join(os.tmpdir(), 'slem-oppsett-'));
const kopi = path.join(arbeid, 'repo');
const askpass = path.join(arbeid, 'askpass.sh');
fs.writeFileSync(askpass, '#!/bin/sh\ncase "$1" in *Username*) echo x-access-token;; *) echo "$GH_TOKEN";; esac\n', { mode: 0o755 });
const gitI = (cwd, ...args) =>
  execFileSync('git', [...IDENTITET, ...BARE_TOKEN, ...args], {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, GIT_ASKPASS: askpass, GH_TOKEN: token, GIT_TERMINAL_PROMPT: '0' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
const git = (...args) => gitI(kopi, ...args);

console.log(`Mål: ${repo} (tomt). Arbeidsmappe: ${arbeid}\n`);
if (fortsett) {
  // Utgangspunktet er main slik den ligger på GitHub, så nye grener bygger på det som er pushet.
  gitI(arbeid, 'clone', '-q', `https://github.com/${repo}.git`, kopi);
  console.log(`Fortsetter fra main på GitHub (${git('ls-files').trim().split('\n').length} filer). Finnes fra før: ${[...påGitHub].join(', ')}`);
} else {
  fs.cpSync(path.join(ROT, 'data', 'repo'), kopi, { recursive: true });
  git('init', '-q', '-b', 'main');
  git('add', '-A');
  git('commit', '-q', '-m', 'Ønskelisten slik den var før pull requestene');
  console.log(`main: ${git('ls-files').trim().split('\n').length} filer fra data/repo`);
}

const prInfo = [];
for (const nr of prer) {
  const mappe = path.join(ROT, 'data', 'pr', nr);
  if (!fs.existsSync(mappe)) throw new Error(`Fant ikke data/pr/${nr}.`);
  const beskrivelse = fs.readFileSync(path.join(mappe, 'beskrivelse.md'), 'utf8');
  const tittel = beskrivelse.match(/^#\s+(.+)$/m)?.[1] ?? `PR ${nr}`;
  const alleredePushet = påGitHub.has(`pr-${nr}`);
  if (alleredePushet) {
    console.log(`pr-${nr}: ligger allerede på GitHub, røres ikke.`);
  } else {
    git('checkout', '-q', '-b', `pr-${nr}`, 'main');
    git('apply', '--index', path.join(mappe, 'endring.diff')); // feiler hvis diffen ikke passer
    git('commit', '-q', '-m', `${tittel} (#${nr})`);
    const filer = git('diff', '--name-status', 'main', `pr-${nr}`).trim().split('\n');
    console.log(`pr-${nr}: diffen passer. ${filer.join(', ')}`);
    git('checkout', '-q', 'main');
  }
  prInfo.push({ nr, alleredePushet, tittel: `${tittel} (#${nr} i data/pr)`, beskrivelse });
}

if (!gjor) {
  console.log('\nTørrkjøring: alt passer lokalt, ingenting er sendt til GitHub. Legg til --gjor for å pushe og åpne PR-ene.');
  process.exit(0);
}

if (!fortsett) {
  git('remote', 'add', 'origin', `https://github.com/${repo}.git`);
  git('push', '-q', 'origin', 'main');
  console.log('\nPushet main.');
}
const eier = repo.split('/')[0];
for (const p of prInfo) {
  if (!p.alleredePushet) git('push', '-q', 'origin', `pr-${p.nr}`);
  if (utenPr) {
    console.log(`pr-${p.nr}: pushet. Åpne PR-en selv: https://github.com/${repo}/compare/main...pr-${p.nr}`);
    continue;
  }
  const finnes = await gh(`/repos/${repo}/pulls?head=${eier}:pr-${p.nr}&state=all`);
  if (finnes.length) {
    console.log(`PR #${finnes[0].number} (data/pr/${p.nr}) finnes allerede: ${finnes[0].html_url}`);
    continue;
  }
  const pr = await gh(`/repos/${repo}/pulls`, {
    method: 'POST',
    body: JSON.stringify({ title: p.tittel, head: `pr-${p.nr}`, base: 'main', body: `${p.beskrivelse}\n\n---\n_Testdata fra data/pr/${p.nr}. Oppdiktet._` }),
  });
  console.log(`PR #${pr.number} (data/pr/${p.nr}): ${pr.html_url}`);
}
fs.rmSync(arbeid, { recursive: true, force: true });
