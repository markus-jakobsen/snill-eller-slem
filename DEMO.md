# Demo plan · Snill eller slem (max 5:00, delivered by 20:00)

**In short:** one live run of PR #212 in the workshop view (`verkstedet.html`), narrated, ending on the SLEM stamp. Then a 10-second contrast with PR #213 (SNILL) to prove the workshop actually reads the code. Voters score working demo ⭐⭐⭐ and agent collaboration ⭐⭐⭐ highest, so most of the time goes to the handoffs.

> Draft script. Review the wording and numbers against your final build before recording.

---

## Screen setup (do this at 19:15, not 19:44)

| Window | What | Notes |
|---|---|---|
| Browser, full screen (F11) | `verkstedet.html`, double-clicked from the repo root | Zoom 110–125 % so the text is readable in the video. If the page stays on "Ingen kjøring ennå" after a run, tell Claude (fallback: serve the folder locally). |
| Terminal (small, or a second monitor) | `cd node` ready to run `npm start` | Large font. **Never open `.env` on screen.** |
| Terminal tab 2 | A finished run of PR #213 (SNILL), scrolled to the verdict | Used for the contrast at 3:00. Run it before recording. |

Recording: Windows Snipping Tool → Record (Win+Shift+R), select the screen, microphone on. One person talks the whole way through.

Close beforehand: Teams, Outlook, private tabs, notifications (Focus assist on).

---

## Script

| Time | Section | What is on screen | What we say (draft) |
|---|---|---|---|
| **0:00–0:30** | Problem and who has it | Title slide or the empty workshop view | "A pull request comes in on a Friday afternoon. One reviewer is supposed to spot SQL injection, leaked keys, bad names and missing tests at the same time, and seniors write the same comment for the tenth time. That's every development team we have." |
| **0:30–1:00** | Solution in one sentence | Empty workshop view | "Our workshop gives the PR to a panel of specialist elves, each looking for one thing only, and a master elf, *verksmesteren*, who assigns the work, merges the findings and gives a verdict: *snill*, *slem* or *sjekkes to ganger*." Name the elves you actually have (🔐 security, 🔍 readability, plus control/test elf if built). |
| **1:00–3:00** | **Live demo, PR #212** | Type `npm start` in the terminal, switch to the view | Narrate as it happens: ① "The master elf reads the PR…" ② When the ✉️ envelope flies: "Here it hands out the job. The elf has heard nothing of what the master knows, so everything is in this envelope." Point at the speech bubble. ③ "The security elf now opens the diff, the guidelines, and the files around the change." Point at the tool chips. ④ Second envelope: "Readability elf: names, comments, structure, and explicitly *not* security." ⑤ 📜 answers come back. ⑥ Stamp: **SLEM**. |
| **3:00–3:30** | Read the verdict + contrast | Review panel on the right, then terminal tab 2 | Read 2–3 findings out loud: SQL injection `onsker.js:91`, live API key `eksport.js:8`, comment says "max 10" but the code says 25. Note *who* found what. Then: "And it isn't just negative: PR #213, the cleanup job, gets **snill**. Only suggestions, no must-fix." |
| **3:30–4:15** | How it's built | The view after the run (it *is* the architecture diagram) | "Each elf is its own agent: own system prompt, own loop, own tools. To the master elf, an elf is just a tool called `spor_<navn>` with one argument: the job. One design choice: every finding must have file + line, and the readability elf must separate a guideline **violation** (section + date) from **taste**." |
| **4:15–4:45** | Value and lessons, be honest | Counters in the header (nisser / oppdrag / verktøykall / tokens) | **Better:** focused elves don't drown each other; the master merges duplicates. **Just more complicated:** ~60k tokens per PR instead of ~20k with one agent, and wording matters: in Norwegian *sikker* means both "certain" and "secure", so our master elf read "Sikkerhet: høy" as a security rating. We had to name it *visshet*. If you measured quality (level 3), give the number here: "found X of Y traps, Z false alarms". |
| **4:45–5:00** | Close | View with the SLEM stamp | "Next step: post the review as real comments on the PR, on every PR, automatically. Any team with a pull request can use it." |

**Timing risk:** a run with two elves takes about 80 s. With more elves it can exceed the 2 minutes in the live slot. Time a full run first. If it's too long, keep narrating over the waiting, or cut a visibly marked jump (⏩) in the edit. Don't swap in a replay and present it as live.

---

## Checklist before upload (from the info page, plus ours)

- [ ] Someone is talking all the way through.
- [ ] The run is live, not a replay of a recording.
- [ ] Handoffs are visible (envelopes, bubbles, colored feed).
- [ ] No private tabs, e-mail, Teams names or chat visible.
- [ ] No client names or competitors (the PR data is fictional, fine).
- [ ] `.env` never visible, not even in an editor tab.
- [ ] Delivered as a **video file** (MP4), not a zip.
- [ ] Watched the uploaded file to the end (several were cut off last time).
- [ ] Under 5:00 (anything longer is cut).

## Workshop view cheat sheet

- `verkstedet.html` (repo root) reads `logg/verksted.js` every second. Just keep it open and start a run.
- New elves (kontrollnissen, testnissen …) show up automatically as new cards. Add their role text in `ROLLER` at the top of the script.
- `R` replays the last run (for rehearsal only). `?replay&fart=4` replays at 4× speed.
- The verdict stamp is read from the master elf's text: `Dom: snill | slem | sjekkes to ganger`. Keep that wording in its prompt.
