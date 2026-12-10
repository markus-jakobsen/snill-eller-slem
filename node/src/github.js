// Fra anmeldelse til GitHub-kommentarer.
//
// Verksmesteren skriver anmeldelsen som tekst. Her trekkes funnene ut som data,
// legges på riktig fil og linje i PR-ens diff, og postes som én gjennomgang
// (en «review» med kommentarer på linjene).
//
// Linjenumre: GitHub vil ha linjen i filen ETTER endringen, og den må ligge i
// diffen. Det er samme nummerering som les_diff bruker. Funn på linjer som ikke
// er i diffen, kan ikke bli linjekommentarer. De havner i teksten øverst i stedet.
//
// Ingenting postes uten at postAnmeldelse kalles. gh.js gjør det bare med --post.
import fs from 'node:fs';
import path from 'node:path';
import { hentKlient, MODELL } from './agent.js';

const DATA = path.join(import.meta.dirname, '..', '..', 'data');

const GRUPPER = ['må fikses', 'bør fikses', 'må avklares'];
const IKON = { 'må fikses': '🛑', 'bør fikses': '⚠️', 'må avklares': '❓' };
const BUNNTEKST = '_Laget maskinelt av verkstedet. Et menneske må vurdere funnene før de brukes. Linjene gjelder filen etter endringen._';

// ── Diffen: hvilke linjer i hver fil kan få en kommentar? ──

// Filene i diffen, med linjenumrene (etter endringen) som ligger i en hunk.
export function diffLinjer(pr) {
  const mappe = [path.join(DATA, 'pr'), process.env.EKSTRA_PR_MAPPE].find((m) => m && fs.existsSync(path.join(m, pr)));
  const filer = new Map();
  let fil = null;
  let ny = 0;
  let iHunk = false;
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

// ── Funn ut av anmeldelsen ──

export async function trekkUtFunn(anmeldelse) {
  const svar = await hentKlient().messages.create({
    model: MODELL,
    max_tokens: 8000,
    messages: [
      {
        role: 'user',
        content: `Trekk ut funnene fra anmeldelsen under som JSON. Finn ikke på noe nytt: bruk bare det anmeldelsen sier, og behold ordlyden så langt det går.

For hvert funn som peker på en bestemt fil og linje i endringen, og som står under «må fikses», «bør fikses» eller «må avklares»:
- fil: stien slik anmeldelsen oppgir den
- linje: tallet (første linje hvis det er et område)
- gruppe: «må fikses», «bør fikses» eller «må avklares»
- tittel: høyst ti ord
- tekst: én til tre setninger fra anmeldelsen om hva som er galt og hva som bør gjøres
- retningslinje: seksjon og dato hvis anmeldelsen oppgir det, ellers null

Funn uten fil og linje legger du i «uten_linje» med gruppe, tittel og tekst. Ta ikke med «fra før», «sjekket uten funn» eller forslag til tester. Ta med dommen («snill», «slem» eller «sjekkes to ganger») og én setning begrunnelse.

Svar bare med JSON: {"dom":"…","begrunnelse":"…","funn":[{"fil":"…","linje":0,"gruppe":"…","tittel":"…","tekst":"…","retningslinje":null}],"uten_linje":[{"gruppe":"…","tittel":"…","tekst":"…"}]}

ANMELDELSE:
"""
${anmeldelse}
"""`,
      },
    ],
  });
  const tekst = svar.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n');
  const treff = tekst.match(/\{[\s\S]*\}/);
  if (!treff) throw new Error(`Fikk ikke JSON ut av anmeldelsen: ${tekst.slice(0, 200)}`);
  const ut = JSON.parse(treff[0]);
  return { dom: ut.dom ?? 'ukjent', begrunnelse: ut.begrunnelse ?? '', funn: ut.funn ?? [], uten_linje: ut.uten_linje ?? [] };
}

// ── Plan: hva skal postes, og hvor? ──

const rang = (g) => GRUPPER.indexOf(g);
const kommentarTekst = (f) =>
  `${IKON[f.gruppe] ?? '•'} **${f.gruppe}: ${f.tittel}**\n\n${f.tekst}${f.retningslinje ? `\n\n_Retningslinje: ${f.retningslinje}_` : ''}`;

export function planlegg(pr, utdrag) {
  const diff = diffLinjer(pr);
  const finnFil = (navn) => {
    const treff = [...diff.keys()].filter((k) => k === navn || k.endsWith(`/${navn}`));
    return treff.length === 1 ? treff[0] : null;
  };
  const kommentarer = [];
  const utenfor = [];
  for (const f of [...utdrag.funn].sort((a, b) => rang(a.gruppe) - rang(b.gruppe))) {
    const fil = finnFil(String(f.fil ?? ''));
    const linje = Number(f.linje);
    if (fil && diff.get(fil).has(linje)) kommentarer.push({ path: fil, line: linje, side: 'RIGHT', body: kommentarTekst(f) });
    else utenfor.push({ ...f, grunn: fil ? `linje ${linje} er ikke i diffen` : `filen «${f.fil}» er ikke i diffen` });
  }
  const uten = [...utenfor, ...utdrag.uten_linje].sort((a, b) => rang(a.gruppe) - rang(b.gruppe));
  const sted = (f) => (f.fil ? ` (\`${f.fil}${f.linje ? `:${f.linje}` : ''}\`)` : '');
  const body = [
    `**Dom: ${utdrag.dom}.** ${utdrag.begrunnelse}`.trim(),
    uten.length ? `**Funn som ikke kan festes til en linje i diffen:**\n${uten.map((f) => `- ${IKON[f.gruppe] ?? '•'} ${f.gruppe}: **${f.tittel}**${sted(f)}. ${f.tekst}`).join('\n')}` : '',
    BUNNTEKST,
  ]
    .filter(Boolean)
    .join('\n\n');
  return { body, kommentarer, utenfor: uten };
}

// ── GitHub ──

const hode = () => {
  if (!process.env.GITHUB_TOKEN) throw new Error('Mangler GITHUB_TOKEN. Legg den i .env i roten av repoet.');
  return { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'slem-verksted' };
};

async function gh(sti, init = {}) {
  const svar = await fetch(`https://api.github.com${sti}`, { ...init, headers: { ...hode(), ...(init.body ? { 'content-type': 'application/json' } : {}) } });
  const tekst = await svar.text();
  if (!svar.ok) throw new Error(`GitHub ${svar.status} på ${sti}: ${tekst.slice(0, 400)}`);
  return tekst ? JSON.parse(tekst) : {};
}

// Poster planen som én gjennomgang med event COMMENT: den godkjenner eller blokkerer ikke,
// et menneske bestemmer det. Linjene må ligge i PR-ens diff på GitHub.
export async function postAnmeldelse({ repo, ghPr, plan }) {
  const pr = await gh(`/repos/${repo}/pulls/${ghPr}`);
  return gh(`/repos/${repo}/pulls/${ghPr}/reviews`, {
    method: 'POST',
    body: JSON.stringify({ commit_id: pr.head.sha, body: plan.body, event: 'COMMENT', comments: plan.kommentarer }),
  });
}
