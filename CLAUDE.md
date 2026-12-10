# Snill eller slem — team context

Hackathon fork (julehackathon 2026). We build a multi-agent PR-review "verksted" in **Node.js**.

## Scope: `node/` only

- All implementation work happens in `node/`. **Ignore `python/`, `java/`, `kotlin/` and `go/`**: don't read, edit, sync or port to them.
- Input data lives in the root `data/` folder (shared by all languages). Treat it as read-only fixture data:
  - `data/pr/<nr>/beskrivelse.md` + `endring.diff` — PRs #212 (main example), #213, #214. Not all are "slem".
  - `data/repo/` — the Ønskelisten codebase *before* the PRs. Read, never executed.
  - `data/retningslinjer.md` — department code guidelines, dated per section.
- Root `README.md` describes the starter kit; node is the reference for it.

## Running

From `node/` (Node >= 20.12, ESM):

- `npm install`
- `npm run sjekk` — sanity check of setup/API key
- `npm start` — reviews PR #212; `npm start -- "Gå gjennom PR #213"` for another task
- `.env` lives in the repo root (copy `.env.example`), never committed. Vars: `ANTHROPIC_API_KEY`, `MODELL` (default `claude-sonnet-5-5`), `MAX_ITERASJONER` (default 10, per agent), `VERKSTED_LOGG=0` disables the event log.
- Each run writes `logg/verksted.js` (one event per line: `start`, `tenker`, `verktoy`, `oppdrag`, `svar`, `ferdig`). Read the specialists' full answers there before blaming the verksmester.

## Code map (`node/src/`)

- `verksted.js` — agent setup: `verksmester` (orchestrator) and the nisser (system prompt + tools). New nisser go here.
- `verktoy.js` — tools over `data/`. `kjør: null` = stub, not sent to the model. `les_diff` prefixes lines with post-change line numbers (`+  16 | ...`) so findings can cite file+line.
- `nisse.js` — wraps an agent config as a tool (`spor_<navn>`, input `oppdrag`). A nisse with `system: null` is a stub. A nisse sees **only** its `oppdrag`.
- `agent.js` — the agent loop (Anthropic SDK), depth limit 2, token accounting. **Tool calls in one turn currently run sequentially** (`for … await`) — must become `Promise.all` for parallel specialists.
- `hendelser.js` — event log writer. `sjekk.js` — setup check. `index.js` — entry point.

Starter state: verksmesteren + sikkerhetsnissen done; lesbarhetsnissen is a stub; `les_fil` and `finn_bruk` are stubs (`les_fil` must block path traversal out of `data/repo/`).

## Goal: a solid submission at the **Mesterverksted** level

The levels are cumulative; we aim for all of them.

1. **Grunnmuren** — input is the 3 PRs (description + diff), pre-change code, and guidelines. Two specialists, **sikkerhetsnissen** and **lesbarhetsnissen**, with `les_diff`, `les_fil`, `les_retningslinjer`; each looks only at its own concern and reports findings with file and line. **Verksmesteren** merges them into one review with a verdict: **snill** (approved), **slem** (must fix) or **sjekkes to ganger** (uncertain, needs a human).
2. **Verkstedet** — verksmesteren de-duplicates findings and resolves disagreements between specialists *with reasoning*; separates **guideline violations** (cite section + date) from **taste/preference**; says when it is unsure. A **kontrollnisse** checks the review against the diff and sends back claims without support.
3. **Mesterverkstedet** — specialists run **concurrently**; a **testnisse** proposes tests for what changed (using `finn_bruk` to see where names are used); the review is posted as **real PR comments via the GitHub API**; and we **measure quality**: how many of the planted traps in each diff were found, and how many false alarms.

Value pitch: faster, more consistent code review; seniors stop writing the same comment for the tenth time.

## Working principles

- Different jobs, not different hats: each nisse has a narrow mandate and says so in its prompt.
- A finding without file + line is opinion — require both in every `oppdrag` and every nisse prompt.
- Verify on all three PRs before trusting a change; a review that finds equal fault in all three isn't reading the code.
- Line numbers: diff numbers are post-change; `les_fil` numbers are pre-change. Keep that distinction explicit in prompts and in GitHub comment placement.
- Prompts, agent names and review output are in Norwegian (matches the data and starter code); code comments follow the existing Norwegian style.
- Keep the starter's conventions (tool shape `{ definisjon, kjør }`, `nisse(...)` helper, event types) so the event log and verkstedvisning keep working.
