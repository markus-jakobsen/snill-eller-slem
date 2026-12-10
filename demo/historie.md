# Snill eller slem: story, cutscenes and video prompts (demo video, max 5:00)

> Working document for the julehackaton demo video. All characters, PRs, services and partners are fictional.
> The cutscenes are AI-generated. Review the wording, numbers and every clip yourselves before you upload.
> This is a team demo, not an official company statement.

---

## 1. Executive summary

It's Friday afternoon in an old Norwegian elf workshop and a big pull request drops through the mail slot. That's the joke, and nobody needs to read code to get it. The master elf, **verksmesteren**, rings the bell and calls in four specialist elves (security, readability, test, control). The video then switches to the **real, live agent run**, shown as an auto-playing top-down "co-op workshop" game. The elves are the players and the event log is the controller. The run ends on a big **SLEM** stamp, and a photorealistic lump of coal lands in the crate. We read the evidence out loud, show that PR #213 gets a present (**SNILL**), explain how it's built and what we learned, and close on the sleigh leaving the workshop. The cutscenes add up to **35 s** across four short scenes. The other **~4:20** is real screen footage, and the live run alone takes up to **2:00**.

---

## 2. Story arc

### 2.1 The arc in one line per slot

| Slot | Story beat | What the viewer sees | What the viewer should feel | Cutscene? |
|---|---|---|---|---|
| 0:00–0:30 Problem | "Friday, 16:00, and then *this* arrives." | CS1 cold open (10 s), then the real PR #212 diff scrolling | "Oh no, I know that feeling." | **CS1** (10 s) |
| 0:30–1:00 Solution | "The master elf doesn't review alone. He rings the bell." | CS2 bell + four quick elf intros (8 s), then the real workshop view at rest, all elf cards visible | "Ah, a team of specialists. Cute *and* clever." | **CS2** (8 s) |
| 1:00–3:00 Live demo | "Game start. No one holds a controller." | The **real** run of PR #212 as auto-playing gameplay: envelopes fly, elves run between stations, answers come back, kontrollnissen sends something back, the stamp lands | "Wait, this is actually running? And they're *talking to each other*." (scores working demo and collaboration) | None. The live run stays uncut except for a visibly marked ⏩ if it's too long |
| 3:00–3:30 Verdict + contrast | "Coal for #212. Here's why. And #213 gets a present." | CS3a coal (6 s) → real review panel, 3 findings and who found them → real SNILL result for #213 → CS3b present onto the sleigh (4 s) | "It's fair. It isn't just saying no to everything." (usefulness) | **CS3** (6 + 4 s) |
| 3:30–4:15 How it's built | "Under the hood, every elf is its own agent." | The workshop view after the run; it doubles as the architecture diagram. Optionally 3–4 s of the real GitHub PR comments | "That's a real design, not a toy." | None |
| 4:15–4:45 Value & lessons | "Here's what got better, and what just got more complicated." | Header counters (nisser / oppdrag / verktøykall / tokens) in close-up | "They're being honest. I trust this." | None |
| 4:45–5:00 Close | "Every PR, before Friday's over." | CS4 sleigh leaves the workshop (7 s) + end card (3 s) | Warm, Christmas-y, smiling | **CS4** (7 s) |

**Cutscene budget:** CS1 10 s + CS2 8 s + CS3 10 s + CS4 7 s = **35 s** (within the 30–40 s limit). Planned final length: **4:55**. The last 5 s are a safety buffer that the export must not use.

### 2.2 How the gameplay section fits

- The gameplay **is** the demo, not a cutscene. It's the real `verkstedet` view reading the real event log (`logg/verksted.js`) while `npm start` runs. Record it in real time.
- Make the split between real and cinematic easy to see:
  - Cutscenes carry a small corner tag: `CUTSCENE · AI-generated`.
  - Gameplay carries a small corner tag: `LIVE · real agent run` and a running clock (mm:ss since `npm start`), so voters can see it isn't a replay.
- HUD gags (added in the editor, over the real footage, never covering the action):
  - At 1:00: `GAME START`, then `PLAYERS: 5 AI agents · CONTROLLERS: 0`.
  - Speech bubbles and tool chips are already in the view. Don't add fake ones.
- **Flex window:** a run takes about 80–120 s, so the live slot has 0–40 s of slack.
  - **Run under ~105 s:** use the remaining time at the end of the slot for the real GitHub PR comments (level 3). That's more proof the demo works, not padding.
  - **Run over ~115 s:** cut the quietest waiting stretch with a visible `⏩ 20 s skipped` marker. Never swap in a replay and call it live.

### 2.3 Second-by-second table (target cut 4:55)

`CS` = AI cutscene · `REAL` = screen recording · `CARD` = title card/overlay made in the editor.

| Start | End | Dur | Type | On screen | Audio (VO = voice-over) | Transition out |
|---|---|---|---|---|---|---|
| 0:00 | 0:04 | 4 s | CS1 shot A | Snowy timber workshop at dusk; a wax-sealed envelope drifts through the snow into a brass mail slot | Wind, a distant bell, soft music starts. VO from 0:01 | Cut on the "clunk" |
| 0:04 | 0:10 | 6 s | CS1 shot B (**key shot**) | Master elf is tidying up for the weekend; the envelope lands; he opens it; the scroll unrolls across the floor toward the camera. Overlay at 0:06: `FRIDAY · 16:02` | VO line 1 continues | **Match cut:** the scroll rolling down becomes the diff scrolling down |
| 0:10 | 0:14 | 4 s | CARD over REAL | Title `SNILL ELLER SLEM` over the blurred diff | Music hit | Unblur |
| 0:14 | 0:30 | 16 s | REAL | PR #212 description, then `endring.diff` scrolling (nearly 300 lines). Overlay chips pop in one by one: `security?` `leaked keys?` `names?` `tests?` | VO problem | Snow wipe |
| 0:30 | 0:33 | 3 s | CS2 shot A | Close-up: master elf rings a brass hand bell | Bell "ding" (SFX), VO | Hard cut on the ring |
| 0:33 | 0:38 | 5 s | CS2 shots B–E | Four quick inserts of 1.25 s each: blue, pink, green and purple elf each turn to camera. Name super in the matching colour: `🔐 sikkerhetsnissen`, `🔍 lesbarhetsnissen`, `🧪 testnissen`, `✅ kontrollnissen` | VO names each elf on the cut | Whip pan / snow wipe to the game view |
| 0:38 | 1:00 | 22 s | REAL | Workshop view at rest (empty game map: stations and elf cards). Highlight each station briefly as it's mentioned (editor zoom) | VO solution + verdict types | Overlay `GAME START` |
| 1:00 | 1:04 | 4 s | REAL + CARD | Terminal: `npm start` typed and Enter pressed (small inset) → full-screen game view. `GAME START`, then `PLAYERS: 5 AI agents · CONTROLLERS: 0` | VO L0 | none (continuous) |
| 1:04 | ~1:15 | ~11 s | REAL | Master elf runs to the **mailbox**, then the **diff conveyor belt** (reads the PR) | VO L1 | continuous |
| ~1:15 | ~1:30 | ~15 s | REAL | ✉️ envelopes fly to the four elves **at the same time**; zoom on one speech bubble (the brief) | VO L2, L3 | continuous |
| ~1:30 | ~2:05 | ~35 s | REAL | Elves run between stations: diff belt, **archive shelf** (`les_fil`), **rulebook lectern** (`les_retningslinjer`), **search cupboard** (`finn_bruk`), back to their **workbenches**. Tool chips visible | VO L4, L5, L6 (+ filler F1/F2 if it gets quiet) | continuous |
| ~2:05 | ~2:25 | ~20 s | REAL | 📜 answers come back to the **packing table**; master merges; draft goes to kontrollnissen; *if it happens in this run*, a claim gets sent back | VO L7, L8*, L9* | continuous |
| ~2:25 | ~2:40 | ~15 s | REAL | Master finalises → big **SLEM** stamp; in-game lump of coal | VO L10, then a beat of silence for the stamp SFX | — |
| ~2:40 | 3:00 | 0–20 s | REAL (flex) | **If time allows:** the real GitHub PR #212 with the review posted as line comments. **If the run was long:** this window disappears | VO L11 (optional) | **Cut on impact:** in-game stamp/coal becomes photoreal coal |
| 3:00 | 3:06 | 6 s | CS3 shot A | Slow motion: a lump of coal drops into an empty wooden crate, soot puff; the elves in the background nod grimly. Overlay `PR #212 · SLEM` | Thud SFX, VO | Soot dissolves into the review panel |
| 3:06 | 3:22 | 16 s | REAL | Review panel: zoom on the 3 findings, each tagged with the elf that found it. Show the API key truncated as `slp_live_…` | VO findings | Cut |
| 3:22 | 3:26 | 4 s | REAL | Terminal tab 2 / view: PR #213 result, verdict **SNILL**, suggestions only | VO contrast | Cut |
| 3:26 | 3:30 | 4 s | CS3 shot B | A wrapped present with a gold ribbon is set on the sleigh; master elf nods. Overlay `PR #213 · SNILL` | Sleigh-bell SFX, VO ends | Cut back to the view |
| 3:30 | 4:15 | 45 s | REAL | View after the run as the architecture: master card → envelopes → elf cards → tool chips → kontrollnissen loop. Editor zooms follow the VO. Optional 3–4 s inset of the GitHub comments (if not shown in the flex window) | VO how it's built | Push in on the header |
| 4:15 | 4:45 | 30 s | REAL + CARD | Header counters close-up (tokens). Overlay cards: `~60k tokens / PR (vs ~20k, one agent)` and `sikker = certain AND secure → renamed "visshet"` | VO value & lessons | **Match cut:** the in-game sleigh station becomes the photoreal sleigh |
| 4:45 | 4:52 | 7 s | CS4 | Night exterior: loaded sleigh glides off into the snow; the five elves wave from the lit doorway; camera cranes up to the northern lights | VO close, music swells | Fade to the end card |
| 4:52 | 4:55 | 3 s | CARD | `Snill eller slem · God jul!` + team name + small print `All data fictional · cutscenes AI-generated` | Music tail | Export ends at 4:55 |
| 4:55 | 5:00 | 5 s | — | **Safety buffer. Do not fill.** | — | — |

`*` = say it only if it actually happens in the recorded run.

---

## 3. Cutscene list

| # | Name | Purpose | Duration | Shots |
|---|---|---|---|---|
| CS1 | **Friday Delivery** (cold open) | Hook; sets up the problem with one visual joke (the endless scroll = a huge PR) | 10 s | A 4 s + B 6 s |
| CS2 | **The Bell** (team assembles / "player select") | Introduces the master elf and the four specialists with their game colours, so viewers can follow them in the gameplay | 8 s | A 3 s + B–E 4 × 1.25 s |
| CS3 | **Coal or Present** (verdict reveal) | Cinematic payoff for the SLEM verdict, then the SNILL contrast | 10 s (split around the real findings) | A 6 s + B 4 s |
| CS4 | **The Sleigh Leaves** (outro) | Warm close; "every PR reviewed before the weekend" | 7 s | A 7 s |

### CS1 · Friday Delivery (0:00–0:10)

- **Purpose:** hook the whole company in 10 seconds. A big pull request at the end of the week is something every developer recognises, and everyone else gets "a very long letter" without any code.
- **On screen:**
  - Shot A (4 s): blue-hour exterior of a snowy timber workshop in a pine forest; a red-wax-sealed envelope floats down and slides into a brass mail slot.
  - Shot B (6 s): inside, the master elf is sweeping his bench for the weekend. The envelope clunks into the mailbox. He opens it and a scroll unrolls off the bench and across the floor toward the camera. He lowers his spectacles and sighs.
- **Narration (13 words, ~5 s):** "Friday afternoon at the workshop. Everyone's packing up. Then a pull request lands."
- **Transition in:** from black, with wind and a soft bell.
- **Transition out:** match cut. The scroll rolling down the frame becomes PR #212's diff scrolling down the screen.

### CS2 · The Bell (0:30–0:38)

- **Purpose:** introduce the cast and fix each colour in the viewer's mind (gold, blue, pink, green, purple) so the gameplay is easy to follow.
- **On screen:** Shot A (3 s): close-up of the master elf ringing a brass hand bell. Shots B–E (1.25 s each): each specialist turns to camera at their own corner of the workshop, with their name super in their colour.
- **Narration (12 words, ~6 s, one name per cut):** "So the master elf rings the bell. Security. Readability. Tests. Control."
- **Transition in:** snow wipe from the scrolling diff.
- **Transition out:** whip pan / snow wipe into the real workshop view (game map at rest).

### CS3 · Coal or Present (3:00–3:06 and 3:26–3:30)

- **Purpose:** turn the verdict into a moment people remember, then prove the workshop is fair (not everything gets coal).
- **On screen:**
  - Shot A (6 s): slow motion, a single lump of coal drops into an empty wooden crate on the packing table, with a puff of soot. The four specialists look on in the soft-focus background and nod grimly. Overlay `PR #212 · SLEM`.
  - Shot B (4 s): the master elf places a wrapped present with a gold ribbon on top of a loaded sleigh and gives a small satisfied nod. Overlay `PR #213 · SNILL`.
- **Narration:** A: "Lump of coal for two-twelve. Here's why." (7 words). B: after the real SNILL footage, no line. The VO line "It's actually reading the code" runs over the end of the real footage and into this shot.
- **Transition in:** A cuts on the impact of the in-game stamp. B cuts from the real SNILL result.
- **Transition out:** A: the soot dissolves into the review panel. B: hard cut back to the workshop view (how it's built).
- **Cut first if over time:** shot B (4 s), then shot A (6 s). The real SLEM stamp already carries the verdict.

### CS4 · The Sleigh Leaves (4:45–4:52)

- **Purpose:** end on a warm feeling and a clear call to action.
- **On screen:** night exterior. The loaded sleigh, pulled by two reindeer, glides away down a snowy forest track. The five elves stand in the glowing doorway, and the master elf raises his bell in a small salute. The camera cranes up into a sky with faint green northern lights.
- **Narration (9 words, ~4 s):** "Every pull request, every team, reviewed before Friday's over."
- **Transition in:** match cut from the in-game sleigh station.
- **Transition out:** fade to the end card.

---

## 4. Text-to-video prompts for happywan

### 4.1 How to use these prompts

- **Model assumptions:** Wan-style text-to-video. Clips are typically ~5 s (often 81 frames at 16 fps), sometimes up to ~10 s. Generate at **1280×720, 16:9**, then upscale/interpolate to 1920×1080 at 25 fps in the editor.
- **Clip length:** every shot below is ≤ 8 s of *used* footage. Generate 5 s by default and 8 s only where marked. For the 1.25 s inserts, generate 5 s and use the best moment.
- **Takes:** make 3–4 takes per shot. Write down the seed of the best take and reuse it for related shots.
- **No text in the prompts:** the model garbles letters. Add every label (`PR #212`, `FRIDAY · 16:02`, names, SLEM/SNILL) as overlays in the editor.
- **Prompt structure (keep it identical for every shot):** `STYLE` block → `SETTING` block → character block(s) → action → camera → lighting/mood. Paste the blocks **verbatim**. Changing even a word can change the character.

### 4.2 Fixed blocks (reuse verbatim)

**STYLE**
```
Photorealistic cinematic live-action footage, shot on a full-frame digital cinema camera, natural film grain, shallow depth of field, realistic skin texture, real wool and wood textures, practical-effects look, subtle Scandinavian winter colour grade with warm amber highlights and cool blue shadows.
```

**SETTING (interior)**
```
Setting: a cosy old Norwegian timber workshop at night, hand-hewn pine beams, small frosted windows with falling snow outside, warm amber oil-lantern light, long wooden workbenches with wood shavings, rolls of plain brown wrapping paper and twine, shelves of hand-carved wooden toys, a brass mailbox with a mail slot on the wall, a long wooden packing table, garlands of real spruce branches.
```

**Character blocks.** These are the only descriptions of the characters. Each colour accent matches the game.

| Character | Accent | Block (paste verbatim) |
|---|---|---|
| Verksmesteren (master elf, 🎅) | **gold** | `an elderly workshop elf about one metre tall with pointed ears, a ruddy weathered face, a neat short silver beard and round brass-rimmed spectacles, wearing a long forest-green wool coat with gold embroidered trim, a thick gold knitted scarf and a gold knitted pointed cap, a small brass hand bell hanging from his leather belt` |
| Sikkerhetsnissen (security, 🔐) | **blue** | `a young woman workshop elf about one metre tall with pointed ears, freckles and a short dark braid, alert watchful eyes, wearing a charcoal-grey wool tunic, a bright royal-blue knitted pointed cap and a royal-blue scarf, a ring of old iron keys and a small brass padlock on her belt` |
| Lesbarhetsnissen (readability, 🔍) | **pink** | `a middle-aged man workshop elf about one metre tall with pointed ears, curly ginger hair and sideburns and half-moon reading glasses, wearing a charcoal-grey wool tunic, a bright pink knitted pointed cap and a bright pink scarf, holding a large brass magnifying glass and a feather quill` |
| Testnissen (test, 🧪) | **green** | `a cheerful young man workshop elf about one metre tall with pointed ears, dark brown skin and short black curly hair, wearing a charcoal-grey wool tunic with a worn leather apron, a bright green knitted pointed cap and a bright green scarf, holding a small wooden toy and a brass stopwatch` |
| Kontrollnissen (control, ✅) | **purple** | `a slender older woman workshop elf about one metre tall with pointed ears, silver hair in a tight bun and a stern but kind face, wearing a charcoal-grey wool tunic, a deep purple knitted pointed cap and a deep purple scarf, carrying a thick leather-bound ledger and a large wooden rubber stamp` |

**NEGATIVE (shared; add the shot-specific extras listed with each shot)**
```
cartoon, animation, 3D render, CGI look, video game graphics, anime, Pixar style, Disney style, plastic skin, doll face, uncanny eyes, Santa Claus, red suit with white fur trim, green furry creature, logos, brand names, readable text, letters, numbers, subtitles, captions, watermark, signature, computer, laptop, phone, screens, extra fingers, deformed hands, distorted face, melting features, morphing, flickering, jitter, duplicated characters, low resolution, blurry, overexposed, oversaturated colours
```

### 4.3 Character consistency tips

1. **Same block, every time.** Copy and paste. Don't paraphrase, shorten or reorder.
2. **One hero per shot.** Each clip has at most one character in sharp focus. Others stay in soft background focus, small in frame, or out of shot. Multi-face close-ups are where Wan-style models drift.
3. **Colour is the identity.** The caps and scarves (gold, blue, pink, green, purple) do most of the work, so viewers forgive small face changes. Grade every clip with the **same LUT** so the accents read the same.
4. **Image-to-video if available.** If happywan supports image-to-video, first generate a still per character (same prompt, no action), pick the best one, and drive every later clip from that still. This is the biggest win for consistency.
5. **Seed discipline.** Reuse the seed of the best take for the same character across shots, and record seeds in a small table.
6. **Same lens, same light.** Stay with 35–50 mm and the same lantern/window lighting so faces don't shift with the optics.
7. **Short beats.** Use 1–4 s of each clip. The longer a clip runs, the more the face drifts.

### 4.4 Prompts per shot

#### CS1 · Shot A: Workshop exterior (use 4 s · generate 5 s · 16:9)

**Prompt**
```
Photorealistic cinematic live-action footage, shot on a full-frame digital cinema camera, natural film grain, shallow depth of field, realistic skin texture, real wool and wood textures, practical-effects look, subtle Scandinavian winter colour grade with warm amber highlights and cool blue shadows. A small old Norwegian timber workshop with a turf-and-snow roof stands alone in a snowy pine forest at blue-hour dusk, warm amber light glowing from its small frosted windows, smoke curling from the chimney. Big soft snowflakes fall. A single cream-coloured paper envelope sealed with red wax drifts down through the snow like a falling leaf and slides neatly into a brass mail slot in the wooden front door. Camera: slow push-in from a wide establishing shot toward the door, 35mm lens, slightly low angle. Lighting: deep blue twilight ambience, warm window glow. Mood: quiet, cosy, a hint of impending trouble.
```
**Negative:** shared negative + `people, characters, daylight, city, cars, modern buildings`

#### CS1 · Shot B: The endless scroll (KEY SHOT · use 6 s · generate 8 s if possible, otherwise 5 s · 16:9)

**Prompt**
```
Photorealistic cinematic live-action footage, shot on a full-frame digital cinema camera, natural film grain, shallow depth of field, realistic skin texture, real wool and wood textures, practical-effects look, subtle Scandinavian winter colour grade with warm amber highlights and cool blue shadows. Setting: a cosy old Norwegian timber workshop at night, hand-hewn pine beams, small frosted windows with falling snow outside, warm amber oil-lantern light, long wooden workbenches with wood shavings, rolls of plain brown wrapping paper and twine, shelves of hand-carved wooden toys, a brass mailbox with a mail slot on the wall, a long wooden packing table, garlands of real spruce branches. Character: an elderly workshop elf about one metre tall with pointed ears, a ruddy weathered face, a neat short silver beard and round brass-rimmed spectacles, wearing a long forest-green wool coat with gold embroidered trim, a thick gold knitted scarf and a gold knitted pointed cap, a small brass hand bell hanging from his leather belt. Action: the elf is cheerfully sweeping wood shavings off his workbench, ready to go home for the weekend, when a cream paper envelope sealed with red wax drops through the brass mail slot into the mailbox with a soft clunk. He freezes, peers at it over his spectacles, breaks the wax seal and pulls out a paper scroll. The scroll keeps unrolling, longer and longer, spilling off the workbench and rolling across the wooden floor toward the camera. He slowly lowers his spectacles with a weary, comic sigh. Camera: slow dolly-in from a medium-wide shot to a medium close-up, 35mm lens, camera at the elf's eye level. Lighting: warm amber lantern key light, cool blue moonlight from the windows, dust motes floating in the light. Mood: cosy, gently comic, end-of-the-week dread.
```
**Negative:** shared negative + `multiple elves, crowd, Christmas tree lights in sharp focus, writing on the scroll`

> If one 8 s generation drifts, split it: **B1** (3 s) envelope drops in and the elf freezes; **B2** (3 s) the scroll unrolls across the floor and he sighs. Reuse the same seed and the full prompt for both, changing only the action sentence.

#### CS2 · Shot A: The bell (use 3 s · generate 5 s · 16:9)

**Prompt**
```
Photorealistic cinematic live-action footage, shot on a full-frame digital cinema camera, natural film grain, shallow depth of field, realistic skin texture, real wool and wood textures, practical-effects look, subtle Scandinavian winter colour grade with warm amber highlights and cool blue shadows. Setting: a cosy old Norwegian timber workshop at night, hand-hewn pine beams, small frosted windows with falling snow outside, warm amber oil-lantern light, long wooden workbenches with wood shavings, rolls of plain brown wrapping paper and twine, shelves of hand-carved wooden toys, a brass mailbox with a mail slot on the wall, a long wooden packing table, garlands of real spruce branches. Character: an elderly workshop elf about one metre tall with pointed ears, a ruddy weathered face, a neat short silver beard and round brass-rimmed spectacles, wearing a long forest-green wool coat with gold embroidered trim, a thick gold knitted scarf and a gold knitted pointed cap, a small brass hand bell hanging from his leather belt. Action: with a determined little smile, the elf unhooks the brass hand bell from his belt, lifts it high and rings it firmly twice; wood dust shakes loose from the beam above him. Camera: static medium close-up, slight low angle, 50mm lens, quick subtle push-in on the ring. Lighting: warm lantern key light from the side, golden rim light on the bell. Mood: rallying, decisive, playful.
```
**Negative:** shared negative + `multiple elves, crowd`

#### CS2 · Shots B–E: Team inserts (use 1.25 s each · generate 5 s each · 16:9)

Use the same template four times. Only the character block and the corner prop change.

**Template**
```
Photorealistic cinematic live-action footage, shot on a full-frame digital cinema camera, natural film grain, shallow depth of field, realistic skin texture, real wool and wood textures, practical-effects look, subtle Scandinavian winter colour grade with warm amber highlights and cool blue shadows. Setting: a cosy old Norwegian timber workshop at night, hand-hewn pine beams, small frosted windows with falling snow outside, warm amber oil-lantern light, long wooden workbenches with wood shavings, rolls of plain brown wrapping paper and twine, shelves of hand-carved wooden toys, a brass mailbox with a mail slot on the wall, a long wooden packing table, garlands of real spruce branches. Character: [CHARACTER BLOCK]. Action: hearing a bell ring off-screen, the elf looks up from [CORNER PROP], turns sharply toward the camera with a confident, ready expression and gives one short determined nod. Camera: static medium shot, 50mm lens, eye level, background softly out of focus. Lighting: warm lantern key light, a soft [ACCENT] coloured rim light matching the elf's cap. Mood: "ready, player one", energetic and charming.
```

| Shot | [CHARACTER BLOCK] | [CORNER PROP] | [ACCENT] |
|---|---|---|---|
| B (security) | blue block from 4.2 | `a heavy iron-banded strongbox she is inspecting by lantern light` | `blue` |
| C (readability) | pink block from 4.2 | `a large open handwritten ledger he is studying through his magnifying glass` | `pink` |
| D (test) | green block from 4.2 | `a wooden toy he is winding up and timing on his workbench` | `green` |
| E (control) | purple block from 4.2 | `a tall stack of papers she is checking against her ledger` | `purple` |

**Negative:** shared negative + `multiple elves, crowd, coloured light spill across the whole frame`

#### CS3 · Shot A: Coal (use 6 s · generate 8 s if possible, otherwise 5 s and slow to 0.8× · 16:9)

**Prompt**
```
Photorealistic cinematic live-action footage, shot on a full-frame digital cinema camera, natural film grain, shallow depth of field, realistic skin texture, real wool and wood textures, practical-effects look, subtle Scandinavian winter colour grade with warm amber highlights and cool blue shadows. Setting: a cosy old Norwegian timber workshop at night, hand-hewn pine beams, small frosted windows with falling snow outside, warm amber oil-lantern light, long wooden workbenches with wood shavings, rolls of plain brown wrapping paper and twine, shelves of hand-carved wooden toys, a brass mailbox with a mail slot on the wall, a long wooden packing table, garlands of real spruce branches. Action: in slow motion, a single rough black lump of coal falls from above into an empty wooden crate lined with straw on the long packing table, landing with a heavy thud and a dramatic puff of black soot that drifts through the lantern light. In the soft-focus background, four small workshop elves wearing a blue, a pink, a green and a purple knitted pointed cap stand in a row behind the table and nod gravely in unison. Camera: low angle close-up on the crate, 50mm lens, very slow push-in, background elves heavily defocused. Lighting: warm lantern key light, soot glowing in backlight. Mood: mock-dramatic, comic gravity, a verdict has been reached.
```
**Negative:** shared negative + `fire, flames, burning, explosion, faces in sharp focus`

#### CS3 · Shot B: Present onto the sleigh (use 4 s · generate 5 s · 16:9)

**Prompt**
```
Photorealistic cinematic live-action footage, shot on a full-frame digital cinema camera, natural film grain, shallow depth of field, realistic skin texture, real wool and wood textures, practical-effects look, subtle Scandinavian winter colour grade with warm amber highlights and cool blue shadows. Setting: the open double doors of a cosy old Norwegian timber workshop at night, snow falling outside, warm amber oil-lantern light spilling onto the snow, an old wooden sleigh with curved runners already piled with presents in plain brown paper and twine. Character: an elderly workshop elf about one metre tall with pointed ears, a ruddy weathered face, a neat short silver beard and round brass-rimmed spectacles, wearing a long forest-green wool coat with gold embroidered trim, a thick gold knitted scarf and a gold knitted pointed cap, a small brass hand bell hanging from his leather belt. Action: the elf carefully places one neatly wrapped present tied with a shiny gold ribbon on top of the pile, pats it twice and gives a small, satisfied nod with a warm smile. Camera: medium shot, 35mm lens, gentle slow arc around the sleigh. Lighting: warm doorway light against cool blue snowy night. Mood: warm, satisfied, approved.
```
**Negative:** shared negative + `reindeer in close-up, red-and-white suit, crowd`

#### CS4 · Shot A: The sleigh leaves (use 7 s · generate 8 s if possible; otherwise split into A1 sleigh leaving 4 s + A2 crane-up to the sky 3 s · 16:9)

**Prompt**
```
Photorealistic cinematic live-action footage, shot on a full-frame digital cinema camera, natural film grain, shallow depth of field, realistic skin texture, real wool and wood textures, practical-effects look, subtle Scandinavian winter colour grade with warm amber highlights and cool blue shadows. A small old Norwegian timber workshop with a snow-covered roof in a pine forest at night, its double doors open and glowing with warm amber light. An old wooden sleigh piled high with presents in brown paper and gold ribbon, pulled by two reindeer, glides away from the workshop down a snowy forest track, its lanterns swinging. In the glowing doorway stand five small workshop elves seen as silhouettes against the warm light, recognisable only by their knitted pointed caps in gold, blue, pink, green and purple, waving goodbye; the elf in the gold cap raises a small brass bell. Camera: starts at a wide shot behind the elves, then cranes slowly upward over the snowy roof to reveal a starry sky with soft green northern lights. Lighting: warm doorway glow, cool moonlight on snow, faint aurora. Mood: warm, triumphant, peaceful Christmas ending.
```
**Negative:** shared negative + `flying sleigh, reindeer flying, Santa Claus, red-and-white suit, fireworks, city lights`

---

## 5. Narration script (English, ~2.5 words/s)

> One narrator throughout. The live section (1:00–3:00) is **cue-based**: speak each line when its event happens on screen, not at a fixed timestamp. Lines marked `*` are conditional: say them only if the event really happens in the recorded run. Leave gaps; the game's sound effects need room.
> Pronunciation: *snill* "snil", *slem* "slem", *verksmesteren* "VERKS-mes-ter-en", *sjekkes to ganger* "SHEK-kes too GANG-er", *nisse* "NIS-seh", *visshet* "VIS-hayt".

**0:00–0:10 · CS1 Friday Delivery** (13 words)
> Friday afternoon at the workshop. Everyone's packing up. *(beat)* Then a pull request lands.

**0:10–0:30 · Problem** (~46 words; title card 0:10–0:14 has music only)
> *(0:14)* Pull request two-twelve. Share links, a wish search, and a data export to a delivery partner. Nearly three hundred lines. One reviewer is supposed to catch security holes, leaked keys, confusing names and missing tests, all at once, on a Friday. And our seniors? Writing the same comment for the tenth time.

**0:30–0:38 · CS2 The Bell** (12 words)
> So the master elf rings the bell. *(cut)* Security. *(cut)* Readability. *(cut)* Tests. *(cut)* Control.

**0:38–1:00 · Solution** (~50 words)
> This is *Snill eller slem*: a code-review workshop of AI agents. Each elf is its own agent with exactly one job. *Verksmesteren*, the master elf, hands out the work, merges what comes back, and gives a verdict. *Snill*: approve. *Slem*: must fix. Or *sjekkes to ganger*: a human should look.

**1:00–3:00 · Live demo, PR #212** (cue-based, ~170–220 words in total depending on the run)

| Cue (on screen) | Line |
|---|---|
| L0 · `GAME START` overlay, `npm start` | "Game start. Nobody is holding a controller. Every move you see is driven by the real agent log, live." |
| L1 · master elf at mailbox / diff belt | "The master elf grabs the PR from the mailbox and reads the description first." |
| L2 · envelopes fly out together | "Now it hands out the jobs: four envelopes, at the same time. The elves work in parallel." |
| L3 · zoom on a speech bubble | "An elf knows nothing except what's in its envelope. So the master has to write a proper brief, and you can read it right here." |
| L4 · blue elf at diff belt / archive | "The security elf runs to the diff, then to the archive, to read the code around the change." |
| L5 · pink elf at rulebook lectern | "The readability elf goes to the rulebook. Names, comments, structure. Explicitly *not* security." |
| L6 · green elf at search cupboard | "The test elf checks the search cupboard: where is this function used? That's where the tests should go." |
| F1 · filler if it goes quiet | "Watch the counters up top: agents, jobs, tool calls, tokens. That's real spend, happening now." |
| F2 · filler if it goes quiet | "This is the part a single reviewer does in their head. Here, you can watch it happen." |
| L7 · answers return to packing table | "Answers come back to the packing table. Every finding needs a file and a line, or it doesn't count." |
| L8* · master merges duplicates | "Two elves flagged the same search, so the master merges them into one finding." |
| L9* · kontrollnissen sends a claim back | "Before anything ships, the control elf checks the draft against the diff… and sends one claim back. No line to support it, so out it goes." |
| L10 · stamp lands | "And the verdict is… *(beat)* SLEM." |
| L11 · (flex) GitHub comments | "And it's not just on screen. Here's the same review, posted as real comments on the pull request, line by line." |

**3:00–3:06 · CS3a Coal** (7 words)
> Lump of coal for two-twelve. Here's why.

**3:06–3:22 · Findings** (~40 words)
> The security elf found an SQL injection in the search, line ninety-one. Anyone with a share link can open *any* list. And there's a live API key hardcoded in the export. The readability elf caught a comment promising ten wishes, while the code allows twenty-five.

**3:22–3:30 · Contrast** (~15 words, runs into CS3b)
> Same workshop, PR two-thirteen, a cleanup job: *snill*. Only suggestions. It's actually reading the code.

**3:30–4:15 · How it's built** (~100 words)
> Under the hood, each elf is its own agent: its own system prompt, its own loop, its own tools. To the master elf, an elf is just a tool, *spor underscore name*, with one argument: the job. The specialists run concurrently. Two rules keep them honest. Every finding needs a file and a line. And the readability elf must separate a guideline *violation*, with section and date, from plain taste. Then the control elf checks the final review against the actual diff. And the finished review lands as real comments on GitHub.

**4:15–4:45 · Value & honest lessons** (~68 words)
> What got better? Focused elves don't drown each other out, and seniors stop writing the same comment. What just got more complicated? About sixty thousand tokens per PR, versus twenty thousand with one agent. And words matter. In Norwegian, *sikker* means both "certain" and "secure", so our master elf read its own confidence score as a security rating. We renamed it *visshet*. Problem solved.

> Optional, only if you have measured it: replace "Problem solved." with "We measured it: [X] of [Y] planted traps found, [Z] false alarms." Don't say a number you haven't measured.

**4:45–4:52 · CS4 The Sleigh Leaves** (9 words)
> Every pull request, every team, reviewed before Friday's over.

**4:52–4:55 · End card** (4 words)
> *Snill eller slem.* God jul!

**Word budget check:** ~560–610 spoken words in 295 s. That leaves headroom at 2.5 words/s, and the silence falls mostly in the live section, where the gameplay carries the story.

---

## 6. Risks & fallbacks

| Risk | Signal | Fallback (in order) |
|---|---|---|
| **Video generation fails or is too slow** before the 20:00 deadline | No usable takes by ~17:00 | 1) Generate **stills** with the same prompts (image mode) and animate them in the editor with slow **Ken Burns** pans/zooms plus snow-particle overlays. 2) Replace the cutscenes with **title cards** (dark-green background, gold type, falling snow) carrying the same narration. The story still works because the joke is in the VO. |
| **Uncanny or inconsistent faces** | Faces morph mid-clip; elves look different between shots | Use only the cleanest 1–3 s; frame wider; switch to image-to-video from one approved still; in CS3a and CS4 keep the elves defocused or silhouetted (already written that way). Last resort: drop CS2 B–E and show the elf cards from the real game view instead. |
| **Look-alike to existing characters/brands** | A clip resembles a famous Santa, a known film elf, or a studio style; any logo or writing appears | Reject the take. Re-roll with the negative prompt; never keep a clip with legible text or logos. The master elf's green-and-gold coat is deliberate, to stay away from the classic red-suited Santa. |
| **Garbled text in clips** | Letters on the scroll, crate or sign | Re-roll or blur that region; all real text comes from editor overlays. |
| **Over 5:00** | Timeline > 4:55 | Cut in this order: CS3 shot B (−4 s) → filler lines F1/F2 → CS4 trimmed to 4 s (−3 s) → CS2 inserts (−5 s, keep the bell) → CS1 shot A (−4 s). **Never** cut the live run's handoffs, the stamp, or the findings. |
| **Live run is too long** (> ~115 s) | Stamp would land after ~2:55 | Cut the quietest waiting stretch with a visible `⏩ 20 s skipped` marker. Drop the GitHub flex window (show 3 s of it in the how-it's-built slot instead). |
| **Live run is too short** (< ~80 s) | Stamp lands before ~2:25 | Use the flex window for the real GitHub PR comments (L11); let the stamp moment breathe for 2–3 s. Don't slow the footage down. |
| **Live run fails / API error / weird verdict** during recording | Error in terminal, or the verdict isn't SLEM | Re-record a new **live** take (record several takes early and keep the best). Don't present a replay (`R` / `?replay`) as live. If a take shows *sjekkes to ganger* honestly, that's a valid result, but adjust the narration so it matches what happened. |
| **Viewers mistake cutscenes for the demo** (could cost "working demo" stars) | Feedback during rehearsal | Keep the `CUTSCENE · AI-generated` and `LIVE · real agent run` tags; keep the cutscenes ≤ 35 s; let the live run open on the terminal `npm start` inset. |
| **Secrets on screen** | `.env`, a real key, Teams/Outlook names | Never open `.env`; close Teams/Outlook; Focus assist on. The `slp_live_…` key in the PR is fictional, but show it truncated anyway so no one thinks a real key leaked. |
| **Resolution / frame-rate mismatch** | 16 fps, 720p AI clips next to 1080p screen capture | Interpolate the clips to 25 fps and upscale to 1080p; apply one shared LUT and a light film grain over the cutscenes only. |
| **Music licensing** | Copyrighted Christmas recording in the edit | Use self-made or royalty-free music and sound effects only. |
| **Narration out of sync with the live run** | VO describes an event before it happens | Record the VO **after** the screen capture, watching the footage, using the cue table in section 5. Skip any conditional (`*`) line whose event isn't visible. |

### Minimum viable version (if everything goes wrong)

Title card with VO (0:00–0:30) → real workshop view + VO (0:30–1:00) → **live run** (1:00–3:00) → findings + SNILL contrast (3:00–3:30) → how it's built (3:30–4:15) → lessons (4:15–4:45) → end card (4:45–4:55). No AI video at all. All seven slots and every voting criterion are still covered, because the stars come from the live run, not the cutscenes.
