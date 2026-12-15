# Prompts

## 1. 2026-10-11

Record all prompts I give you for this project in PROMPTS.md for later reference, verbatim and without commentary. At the conclusion of each prompt, insert a terse summary of the outcome (generally limited to 1 or 2 lines) that is flagged (using inline code). I also want to use a lightweight prompting so that I can ask unimportant questions (what port is the server on, for example) without cluttering up prompt.md. When I want to give a lightweight prompt, I will prefix it with "OTR: ", and you will not add it to prompts.md and not add the summary result.

`Outcome: Created PROMPTS.md and saved the recording convention (verbatim prompts, inline-code outcome, OTR: prefix skipped) to memory.`

## 2. 2026-10-11

I'm about to give a prompt, but would like you to review the prompt and advise on improvements that can be made.  Prompt: 

Build DiscoveryNile: a browser tabletop implementation of the 1978 Discovery Games board game 'Source of the Nile', for a large flat multi-touch screen with players seated on every side of the table. The project follows the pattern set by egirard/TabletopTemplate: thin vertical slices, an append-only event stream with a deterministic reducer, icon-first tabletop UX with per-seat orientation, and the template's central rule that every commit ships a player-visible change proven by an end-to-end Playwright test. Game rules come from egirard/SourceOfTheNileRulesReference, which is the authority for every rules question — when code and that reference disagree, the reference wins and the discrepancy is raised rather than guessed at. Toolchain: Nix + direnv + Bun + SvelteKit + TypeScript, Vitest for unit tests, Playwright for e2e (same shape as egirard/Ashardalon). Licence: MiT; the GitHub repository is private. Done, for the first phase, means: the template's docs are imported and filled in for this game, a LICENSE is present, the rules reference is documented and pinned, and docs/implementation-plan.md lists the slice sequence so a coding agent can be handed slice 001.
Ignore any licence discrepancies with other repositories, since I am the sole author of all repositories and I'm okay with changing the license.

`Outcome: Reviewed the draft prompt against the three referenced repos; flagged ~10 gaps (bootstrap mechanism, rules-source precedence, pin mechanism, commit-contract exemption, Pages-on-private-repo, PROMPTS.md collision) and supplied a revised prompt.`

## 3. 2026-10-11

let's adjust the repository to be public, but otherwise execute the prompt as specified.  For reference, this was your recommended prompt: 

Build DiscoveryNile: a browser tabletop implementation of the 1978 Discovery Games board game "Source of the Nile", for a large flat multi-touch screen with players seated on every side of the table.

Bootstrap: create the private GitHub repository egirard/DiscoveryNile and initialise it in this directory. Import egirard/TabletopTemplate by cloning it and squashing its history into one "import template" commit. Keep the PROMPTS.md already present here and discard the template's copy. The template is the sole authority for toolchain and project shape (Nix + direnv + Bun + SvelteKit + TypeScript, Vitest, Playwright); egirard/Ashardalon is reference-only. direnv is not installed on this machine; install it via Nix or use `nix develop` directly.

Pattern: thin vertical slices, an append-only event stream with a deterministic reducer, icon-first tabletop UX with per-seat orientation, and the template's central rule that every commit ships a player-visible change proven by an end-to-end Playwright test. Phase-1 bootstrap commits are exempt from the player-visible rule, but the imported seed slice must build and its existing unit and e2e tests must pass on this machine before phase 1 is done.

Rules: egirard/SourceOfTheNileRulesReference is the authority. Precedence when sources disagree: source-of-the-nile-rules.md, then source-of-the-nile-rules.pdf where the Markdown transcription is garbled, then the modernized rules only where the original is silent; quickstart and photos are illustrative. source_of_the_nile_1978_deck.csv is the sole authority for card data and source_of_the_nile_1978_map.jpg for geography. When code and the reference disaghe discrepancy is raised, not guessed at. Pin by vendoring the rules Markdown and deck CSV into docs/rules-reference/ and recording the upstream commit SHA and
date in docs/rules-reference.md; do not vend

Deployment: disable the GitHub Pages and PR-ep the verification job.

Licence: MIT. Ignore licence discrepancies wam the sole author.

Done for phase 1 means: template docs importe, including docs/vision.md, a docs/rules.mdsummary, and a chosen state backend (local only for now); LICENSE present; rules reference vendored, pinned andocumented; docs/implementation-plan.md writdocs/implementation-plan-guide.md, coveringthe game to a playable end-to-end state, with the first ten slices specified in detail and the rest as titled headings, so a coding agent can be handed sld tests green.

`Outcome: Created public repo egirard/DiscoveryNile from a squashed TabletopTemplate import; renamed, verify-only CI, rules reference pinned (6ee4718a) and vendored, docs/rules.md (13 RQs), vision, plan 003–032 with issue 003; seed verified green locally after supplying the template's missing diagnostics client.`

## 4. 2026-10-12

I've reviewed the development plan and I'd like you to roll through the every step.  If there are unresolved or open questions, please make an educated guess and also log them for review at the conclusion.

`Outcome (paused 2026-10-12): slices 003–011 landed and verified (board transcription, known Africa, explorers, start and deal, Europe turn, voyage, outfitting, first step with lost check and terrain, rivers/cataracts/peaks); guesses logged in docs/open-questions.md G-1..G-31 and RQ-14; slice 012 in progress, uncommitted (see memory).`

## 5. 2026-10-12

We can substitute in a non-random die sequence for the purpose of running unit tests; assume that you can just define a sequence of numbers (maybe generated by the rng) then substitute in numbers that you need to drive specific outcomes.  Record the sequence as part of the unit or e2e test.

`Outcome: Implemented rngScripted + ?dice= URL script and the created() fixture dice argument (uncommitted, part of slice 012 work in progress); first use planned for scenario 012.`

## 6. 2026-10-12

resume as per instructions in discovery-nile-wip-012

`Outcome: Resumed the roll-through. 012 (movement rates), 013 (disaster cards), 014 (hunting and rations, with named PRNG streams), 015 (water in the desert), 016 (natives discovered, policy chooser, retreat), 017 (native reaction and combat), 018 (defeat, captivity, escape, victory spoils), 019 (negotiation, poisoning, trade), 020 (tribe attitude and regard), 021 (sickness, starvation, desertion), 022 (specialties in the field), 023 (caches and reorganisation) and 024 (return to Europe) landed and pushed; river overlays no longer swallow taps; the rail's roll log wraps; G-32..77 logged. Paused before 025 for context.`

## 7. 2026-10-12

continue implementation

`Outcome (paused 2026-10-12): 025 (publishing and points), 026 (death and retirement), 027 (superlatives), 028 (epic transits, with a recorded trek replayed), 029 (joint expeditions), 030 (game end and continuation) and 031 (within-turn undo and reload at every phase) landed and pushed; the move-after-halt gap and the token-over-target tap bug fixed; G-78..106 and RQ-15..16 logged. Paused before 032 (the last slice) for context.`

## 8. 2026-10-12

resume as per memory discovery-nile-roll-through

`Outcome: 032 (responsive pass) landed and pushed: the table-4k project runs the six-seat scenario at 55" beside the 27" run, the touch target is 12 mm rounded up and every scenario now fails a control under it, rails wrap within their seat and grow inward, the ticket-card width bug and three undersized controls fixed, the piles moved to the top-right sea corner, G-107..111 logged; every slice of the plan has landed. The closing review list follows in the reply.`

## 9. 2026-10-12

please bring up both local servers and also fix the CI font mismatch to enable the public deploy

`Outcome: one bundled typeface (DejaVu Sans as "Nile Sans", WOFF2 in static/fonts, declared in app.html) replaces system-ui everywhere so CI and the workstation rasterise the same bytes; every baseline regenerated and spot-checked; pushed so the deploy job can publish; dev server (3000) and relay (3001) started.`

## 10. 2026-10-12

Luanda should be on the coast (one hex to the west of its current position)
Port names can be aligned with the port row, and face "north", with most port names placed in the water off the coast.  port Elizabeth and Khartoum can be to the south or the north of the cities, and calabar can align to the southwest corner of the city.  all should be readable from the south.
Icons and buttons are fairly confusing.  we need to introduce tooltips to describe them and their actions (note that this is not touch-friendly, so we will need to improve feedback in a later stage.  this design is to help me better understand the design.
Map should resize to fill most of the screen when the screen resizes.
River names should appear at the mouth of the river
Let's configure the game to use a relay server like Jaipur's (see GitHub.com/egirard/Jaipur)
Non-playing positions should not be shown once the game starts.

`Outcome: four slices landed and pushed. 033 map legibility (Luanda on the coast at c7r19; port names hand-placed in the sea, upright for the south edge, Khartoum and Port Elizabeth south, Calabar at its south-west corner; river names at the mouths). 034 the table fills the screen (seats nobody took vanish at the start, the board takes the free edges, the layout follows the window). Tooltips (every aria-label doubles as a title). Relay: the ARViewer session protocol Jaipur uses, the deployed table on wss://arviewer-relay.onrender.com/ws (smoke-tested), the local relay speaking the same subset. G-112..117.`

## 11. 2026-10-12

It's unclear how "every seat votes to end the game" is supposed to happen.  Please explain the usage pattern there.

`Outcome: explained in the reply (the vote lives on the retire panel, reached by tapping one's own explorer on one's own turn; the last vote ends the game); no code change. The weakness noted: a vote is only visible and castable on the voter's turn, so consensus takes a round and nobody sees the tally between turns.`

## 12. 2026-10-12

Let's add a "configuration" or "options" screen launched from a gear icon that is displayed in the northwest and southeast corners of the board (so each player should be able to reach it).  In that screen we should get access to "End this game".  Also include the screen size configuration in the options screen along with qr codes to join or rejoin from a phone.

`Outcome: 035 Options landed: a gear at the north-west and south-east corners opens the options screen turned toward its corner, with the screen diagonal (steps, 27"/55" presets, a bank-card outline to check against), every seat's QR code, and "End this game" by agreement after a confirmation (game/ended); the vote on the retire panel is gone; G-118..121.`

## 13. 2026-10-12

let's expand the log, which currently shows as a single line in each player's pod.  Add a "+" at the end of the section to expand the log, which opens to a fairly short but scrollable list.  the close button "-" will replace the "+" in place when the log is open.  This will show a more complete list of everything that's happened in the turn.

## 14. 2026-10-12

Please improve the alignment of the river names with the river lengths.... it's good for single digit rivers, but runs too close for double digit lengths.

`Outcome: river names now sit clear of their drainage numbers by the number's width (two digits push the name half a radius further); every board baseline regenerated.`

`Outcome: a "+" at the end of each rail's roll log opens the full list of the turn at the player's edge (every record with dice, modifiers and outcome, a short scrollable list); "−" in its place closes it; scenario 036; G-122. Every rail baseline with a log regenerated.`

## 15. 2026-10-13

the outfitting dialog needs improvement. Change "men" to "people". Add the names of the items (so the the name appears above the icon and price, as a two-liner).  We need to inform the player how their expedition can move: Overland iff enough bearers (or animals) can carry all the load (including canoes at 8 per); By canoe (at 1,2,3, or 4 hexes, determined by bearer count); 8+bearers means the canoes can bypass cataracts; Mounted iff there are enough horses or camels to carry everyone (note that a horse that is ridden can only carry 5 units of food, and that a mounted bearer could be leading three other horses loaded with 20 units). I expect that all of this information can be shown in the current "number of people" line.  Note also that horses and camels are only available at certain locations.  The outfitting dialog should mention the port at the top, and include icons for "foot", "canoe", and "horse" or "camel" if available - these will spend all of the money on the appropriate outfit as per the samples in the rules . Add a X5 znd X10 next to the X1 button.  Tapping the "done" button replaces done with "confirm" (looks like done with a checkmark overlaid) in-place, with a cancel appearing to the left.  Tapping anywhere else will also cancel.

`Outcome: 009 revisited: the outfitting panel is headed by the port with foot, canoe and horse/camel buttons that spend the whole budget like the rules' samples (scaled to the budget, mode kept); every item named above its icon and price; the "people" line says how the expedition could move (overland, canoe 1–4 hexes with the cataract mark at eight bearers, mounted with riders carrying 5 and led animals 20, which now also decides the mode in play); ×1/×5/×10; done becomes a confirmation in place with a cancel to its left, and a tap anywhere else takes it back. Scenario 009 extended to six steps; G-123..125.`

## 16. 2026-10-13

The log isn't appearing.

It only seems to appear if you enter an unknown hex.

`Outcome: the turn's log now has a plain line for every action that rolls nothing (the card drawn in Europe, passage booked, outfitting and what was bought, a step through known country, water, policy, gifts, the prisoners' fate, retirement), written once in the dispatcher; the rail's "+" is there from the first action and an undo removes the line. Scenario 036 extended (log-before-any-roll); G-126.`

## 17. 2026-10-13

The most recent line of the log should be shown even when the log is collapsed.  The + that is next to this text should expand directly above (so the - in the open log is aligned with the - in the player area. The log should show more than just the current turn.  Die results for first player should only show up in the log, not in the player mat. When a player is in europe the two choices are to sail or to wait... let's change the "end turn" to be an hourglass, and when clicking on the hourglass the checkmark to confirm should appear overlaid on the hourglass (not in the "sail" button's position.  The sail button can turn into an x.  Likewise when the sail button is clicked, a checkmark should overlay that button with the x to the right this time.

`Outcome: the rail reads the log's latest line with the "+" after it, and the "+" opens the rest of the log directly above, its "−" over the rail's, the latest line left on the rail as the list's last (G-127); the log spans the game round by round, the meal closing each turn and the landing logged (G-128); the roll for first player is a log line, not dice at the rail (G-129); the hourglass ends the turn with the check mark on itself and the "✕" to its left, the ship takes the check mark with the "✕" to its right, a port tap chooses and the check mark books (G-130). Scenario 036 rewritten; 007 and 008 gained a step; every rail baseline regenerated.`

## 18. 2026-10-14

we're going to integrate physical dice into this game, using the dicecam as implemented in https://github.com/egirard/WebCamTool - each time a die roll is needed in the live game (not in testing) the player will be prompted with a request "Roll a D6 to see if you are lost; 4+ means you're okay", then the dicecam will be monitored to wait for a single die result.  after the result is found, the result is logged and the game continues.  Note that for mountains or for game start, multiple dice are needed.

`Outcome: "Physical dice" on the options screen (dice/physical) stops the generator: every rule that rolls says what for, the reducer holds the event at the roll and the table asks the seat at its edge ("Roll a D6 to see if you are lost; 2+ means you're okay", several dice as one throw), the dicecam (WebCamTool's /embed route in a frame, docs/dicecam.md) or a tapped face answers, and the throw is a dice/rolled event the log replays (G-131..134). Scenario 037; the WebCamTool side is docs/dicecam-embed.patch, to land in that repository.`

## 19. 2026-10-14

Dicecam is getting a 404 on the deployed page and on port 3000. I'd like to replace the deployment model you have for dicecam.  Please package a worker thread to perform the analysis and load it from the dicecam repository.  I expect we will need to modify dicecam in order to do this.  Then display the dice table the same way that the yahtzee game did (effectively embedding a canvas display for the video input, sometimes overlaying the analysis results, etc.)

`Outcome: WebCamTool now packages its analysis as module workers published with its site (dicecam/engine.js + detect.js, protocol 2, its docs/dicecam-engine.md; landed on its main and deployed); the table loads the engine at runtime through a blob import (CORS from GitHub Pages), owns the camera itself and shows the feed on a canvas in the dicecam's corner with the engine's reading drawn over it as the Yahtzee page draws its overlay (tray, outline, box, face, pips, confidence, value); one frame in flight at a time (G-133, G-135). The frame and its patch are gone. Scenario 037 gained tray-read-once, with Chromium's fake camera playing a synthetic tray and a stand-in worker the scenario speaks for; every 037 baseline regenerated. Verified end to end against the hosted engine: the real detector read a synthetic tray as 3, 5, 2, 6 and the table took the roll for first player from it.`

## 20. 2026-10-14

End Turn should not use the hourglass unless you're in England.
After lost, move straight to "hunt", or give notice if hunting isn't needed (ie: in capetown)
For costs, track individual dice in order, and fill out details as they appear
for single line dice tracking, include full information (roll needed, roll seen, result)
when starting a new player, remember the dice pool. I've seen the lost die be read from a previous roll. The current system does the properly for a single player, but seems to forget dice status when a new player turn starts.
for direction of terrain we need to have a 1-6 compass visible on map.

`Outcome: the turn is ended with an arrow in Africa, the hourglass staying a wait in Europe (G-136); a failed lost check ends the turn there and then, straight on to the hunt's die, or with "no hunting needed at Mombasa" on the lost check's line where the expedition is provisioned (G-137); the trade prices are one die per item, each asked for by name and listed as it comes (G-138); a check's log line reads what it needed, the dice, the modifiers, the total and the outcome (G-139); the dicecam remembers the last throw's dice across asks and seats, by their places and faces, and asks for them to be picked up instead of reading them again under a new name (G-140); a compass on the board numbers the six directions as a die does (G-141). Scenario 037 gained straight-to-the-hunt, last-throw-still-lying and hunted-and-passed (seed 34); 010's lost step ends the turn; 007 and 010 check the control's icon; every baseline regenerated for the compass and the arrow.`

## 21. 2026-10-14

we've over-corrected on ignoring old dice.... now we're ignoring the first die rolled.  Let me suggest that you take
  an image of the dicecam content at the very start (start of the run, or start of a player's turn) and not interpret
  until that image has changed.  Alternately, correct the logic for ignoring the previous player's last roll.  Also,
  let's not prompt with "the last throw is still in the tray"... that's just irritating to the player... try "waiting
  for a D6 roll" instead.

`Outcome: the dicecam judges a throw by what lies in the tray and never by the engine's roll id, which a hand reaching in renews and a single die tossed in from outside the picture can keep (that was the die ignored): when an ask opens, the tray as it lies and the throw last taken are the lies to ignore, each die by its face and place within a die's width, and any other reading is a throw; at the start of the run the engine's first reading is the tray as found; the status line says "Waiting for a D6 roll" (G-142, G-140 revised). Each reading judged is logged to the browser console. Scenario 037 gained tray-as-found, its hunt is thrown under the lost die's name, and its baselines are regenerated.`

## 22. 2026-10-14

*(voice, summarised)* Prompts given by voice are logged here as a summary rather than verbatim; typed prompts stay verbatim.

`Outcome: the convention is recorded here and in memory: a prompt that comes as transcribed speech is logged as a one- or two-line summary marked "(voice, summarised)"; typed prompts and the OTR: rule are unchanged.`

## 23. 2026-10-14

*(voice, summarised)* Wire up a diagnostic system that captures the game state while the user plays, so that feedback on a moment of gameplay comes with the context it happened in; a separate instance on the development machine may be needed to track it, or something already running (the relay) may serve.

`Outcome: the template's diagnostics capture, present but unused, is now wired in: \`bun run dev\` points the table at the capture server on 3002 (and the local relay and the hosted engine) by default, the table writes every event, the whole stream as a replayable file, every ask for dice (with what lay in the tray) and every reading the dicecam judged, and \`bun run diag:context\` words the latest session's last lines on the local clock with the game as its stream reduces; AGENTS.md says to read it first when the user reports a moment of play. The capture server and the dev server are running on the development machine.`

## 24. 2026-10-14

*(voice, summarised)* Feed this project's experience of the TabletopTemplate back into that template: recommendations and clarifications that make it more useful, a chapter on integrating the dicecam, and a chapter on direct communication through the relay without a database backing store.

`Outcome: TabletopTemplate 3a778a2 (pushed, its verifier green): the gitignore pattern that hid its diagnostics module fixed and the module tracked; the relay ported at both ends to the ARViewer session protocol this project uses, so a deployed table needs no server; new chapters docs/relay.md (direct play without a database), docs/dicecam.md (physical dice through WebCamTool's engine) and docs/lessons-from-discoverynile.md (bugs, clarifications, patterns, process); clarifications in state-and-persistence, ai-agent-workflow, development, e2e guidelines, ci-and-deployment, diagnostics, AGENTS.md and the README; logged there as its prompt 14.`

## 25. 2026-10-14

*(voice, summarised)* In the WebCamTool project the dicecam engine was pulled out of, add any configuration or updating wanted and annotations from this experience, so that future clients of the engine can learn from it.

`Outcome: WebCamTool 9e07b13 (pushed, Pages deployed): docs/dicecam-engine.md gained "Reading a throw" (judge by the lie, not the roll id; two agreeing readings; neutral status; what to log), "Tuning the motion detector", "Testing a consumer without a camera" and "What the first consumer found"; the protocol's comments say what the roll id really is; protocol 2 gained a configure message for the motion detector's sensitivity and the motion score on every tick. Smoke-tested cross-origin: the rebuilt engine reads the pipped tray as 3, 5, 2, 6 after a configure, and this table's dev server reads it from the hosted build.`

## 26. 2026-10-14

*(voice, summarised)* Wire up a way to force a reload of the table on localhost:3000, possibly through the diagnostic system, so that a fix can be tried and its result seen at once; and is the game entirely replayable from its state, so that such a fix could be applied live?

`Outcome: the capture server now carries a command stream (GET /diag/<session>/events) that a dev-build table listens to, and \`bun run diag:reload\` posts a reload to every table playing the latest session; the game replays from its stored events on the code as it now is, and the capture shows the reload. Verified on the dev table: reload delivered, page reloaded, the commissioned explorer still there. Replay: the game is an append-only event stream reduced deterministically (events only in localStorage, physical dice as events, no clock or Math.random in the rules), so a fix to the reducer is applied to the whole game on reload; the one caveat is a fix that changes what an earlier event meant, which replays as a different game.`

## 27. 2026-10-14

*(voice, summarised)* A UI fix for the roll for first player: after a seat rolls, its number appears in front of its station, the next seat's number against theirs when it rolls, the winner gets a big glowing highlight to say it won, and the game starts about three seconds later.

`Outcome: each seat's roll for first player stands in front of its own station as it comes (a panel turned toward the seat: the four dice and the total; the prompt no longer lists other seats' throws); once every seat has rolled the winner's glows as first player under a scrim and play begins about three seconds later through a game/begun event (\`?first-player-pause=<ms>|hold\`, \`VITE_FIRST_PLAYER_PAUSE_MS\`, 0 in E2E builds) (G-143). Scenarios 006 and 037 hold the pause and gain first-player-decided; every baseline regenerated for the log line of prompt 28.`

## 28. 2026-10-14

*(voice, summarised)* All the first-player rolls collapse into a single log entry that records each seat's roll and then says who won, as one line that appears in every player's log.

`Outcome: the roll for first player is one line in every seat's log: each seat's four dice and total in seat order (RollRecord.contenders), a tie's totals and the throw again on the same line, and who goes first (G-144).`

## 29. 2026-10-14

Please don't restart the running server unless there's a live fix that you absolutely need to test or if I've asked you to.

`Outcome: adopted and saved to memory: the dev server on port 3000 is left running (Vite applies code changes live); only a change to its environment that a live fix needs, or a request, restarts it. The relay still stops for the hooks' scenarios and comes back afterwards.`

## 30. 2026-10-14

For a development server (localhost:3000, for example) let's implement an on-demand reload for vite.  Se details here: 

> *(pasted guidance, summarised: a Vite plugin whose `hotUpdate` hook broadcasts a custom `vite-update-available` event instead of a full reload when no module handles the change; a client listener on `vite:beforeFullReload` that throws to block the automatic reload and raises a prompt; a banner with a "Reload" button that reloads on demand; HMR for CSS and components still applies.)*

`Outcome: the dev server never reloads the page by itself: an `on-demand-reload` Vite plugin (dev only) turns every full-reload message into a `vite-update-available` event, and the table and hand pages answer it with a "New code is ready" prompt whose button reloads; CSS and component changes still apply in place, and `diag:reload` still reloads from here. The pasted guide's client-side block no longer works (Vite 6 settles its listeners), so the hold is server-side. Verified on a throwaway dev server: an app.html change left the page in place with the prompt up, and the reload happened on the tap. Takes effect on port 3000 at its next start.`

## 31. 2026-10-14

*(voice, summarised)* A bug in the current local session: a canoe expedition at Quelimane trying to reach the Zambezi cannot get there; only the hexes to the west and the north-west/south-west are lit as targets, while due south should be a coast hex it can move to.

`Outcome: assessed, not changed: by the rulebook canoes may never enter jungle-swamp, and the hex west of Quilimane (the screen's south, the board being turned) is jungle-swamp on the printed board as in the transcription; the Zambezi's mouth is not adjacent to the port, so the canoes go round by portage (RQ-17, G-145). The board photograph shows the mouth hex as jungle where the transcription has veldt, noted for RQ-5. The table should say why a hex is unlit; offered as a follow-up. The session was not captured: the table's page predated the capture defaults.`

## 32. 2026-10-14

canoes can always traverse ocean shore hexes.  Let's also add status information using icons (connected to diagnostics, running version's brief git id, date of the last build, update ready) - this can be at the top line of the page next to the options.  Please force a reload once that lands.

`Outcome: canoes now always traverse ocean shore hexes, a coastal jungle-swamp included (RQ-17 re-read, G-145): the Zambezi delta west of Quilimane opens, and scenario 012's canoes at Brass are offered the Niger delta's jungle-swamp (step shore-open-to-canoes). A status line beside the north-west gear (G-146) shows, icons first, whether the diagnostics capture answers, the running build's short git id, the build's date and an update waiting with a reload button; the footer marker is gone and 001 reads the line. The Vite config change restarted the dev server, which reloaded the table once; a second reload is sent through the capture once the commit lands.`

## 33. 2026-10-14

*(voice, summarised)* The game being played right now asks for 36 D6 to determine a village's loot. Capture the individual dice from the dicecam as they are rolled and record them one by one, or give an auto-roll button that finishes the rolls automatically.

`Outcome: a throw of more dice than the tray holds is gathered over several throws (G-147): each throw the dicecam reads goes in as it settles (fewer dice than wanted, never more), each tapped face goes in at once, the prompt counts them ("4 of 36 in") and says what is still wanted, and "Roll the rest" has the table roll the remainder from the generator (\`dice/rolled {auto: true}\`, the same on every client). A throw the tray holds whole, four dice or fewer, is still taken only whole. Scenario 018's loot is now rolled this way (steps loot-asked, loot-part-thrown, looted). The dev table picks it up at its next reload; the hosted table once the deploy lands.`

## 34. 2026-10-15

results of a die roll need to be recorded in the log on the same line as the roll (lost, okay); disaster cards need to be shown in full to the player before the results are applied; cache screen should show what's already stored in the cache so that cached goods can also be collected; cache screen should show current movement rates similar to the way that the outfitting screen shows; take water rations should be moved into the cache interface;

`Outcome: four slices. (1) The lines so far on the dice prompt (G-149, 56d27ea): a die asked for part way through a step comes with the step's log lines so far, the verdict on the same line as the die ("Lost check needs 2+ [4] veldt −1 = 3 found the way"); and the rail's latest line never wraps, so a roll and its result stay together (G-151). (2) The disaster card is shown in full at the player's edge before it applies (G-150, 75611eb): a turn in the field opens on the card (number, kind, context, text, whether it applies here); a tap applies it, and only then are its dice asked for; an action sent with the card unread faces it first, so older games replay unchanged. (3) and (4) The camp panel (G-148, 28db944): the reorganise panel lists every cache on the hex with its goods, this turn's giving them back item by item, earlier ones dug up with the die first; shows how the expedition as it stands can move, as the outfitting screen does; and takes and pours water, the rail's water controls gone. Scenarios 013, 015, 023 and 037 read the changes; every rail baseline regenerated and compared against its committed version.`


## 35. 2026-10-15

let's reorganize the "player card" so that it shows up in two sections. (1) the player status area, which includes name, hat icon, expedition details, cache icon; (2) log section, which shows a single line when collapsed and a small number of lines when expanded.... the log should appear with an outline that grows/collapses.  Most interaction happen above the player panel.  the cache icon should look like a pile of round stones piled up

`Outcome: the rail is two sections (G-152): the status row at the player's edge (name, the explorer's hat, the hand, the expedition's summary and the controls, the camp's control now a cairn of round stones) and, inward of it, the log in an outlined box: a pill round the latest line when collapsed, and at the "+" the box grows inward to hold a few earlier lines above it, scrolling, the "−" collapsing it again; the status row never moves and the board keeps its size. Scenario 036 reads the two sections; every rail baseline regenerated and compared against its committed version.`

## 36. 2026-10-15

let's institute a smarter dicecam watcher, which will allow players to pick up one of the dice in the box and roll it, allow players to roll another die after there are already dice in the box, etc.  So, for the "baboon shoot" where we have to roll 16 dice looking for a 6, the player can roll them one at a time or in groups and have those interpreted.  When there are three dice in the box the player can roll a fourth die which would be treated as a new single d6.

`Outcome: the dicecam judges each die on its own (G-153): a die with the same face up within a die's width of where a die lay in the tray as it lay is resting, every other die is the throw. So with three dice lying a fourth tossed in beside them is a throw of one, one of the three picked up and rolled is a throw of one, and a throw gathered in parts (sixteen shots at the baboons) can be rolled a die at a time as the dice pile up in the tray, a few at a time, or by picking some up and rolling them again; a whole throw of four thrown again is still taken whole even when one die lands where it lay. The status line counts the dice thrown ("2 dice thrown, one die wanted"), the console line says how many rest ("taken 5, 3 lying"). Known limits: a rolled die landing where it lay with the same face up is not seen as thrown, and a rolled die that knocks another a die's width along counts as two thrown. Scenario 037's hunt die is tossed in beside the lost die; scenario 018 gained fifth-die-tossed-in. The dev table picks it up at its next reload.`

## 37. 2026-10-15

we seem to get some mis-reads on the die rolls.  let's add a way to check again by tapping on the dicecam image, where the die you tap gets re-examined and the game corrects the outcome if the die is re-interpreted.  If the player taps the die again, present a radial menu as the yahtzee game and dicecam system supported to allow the plaer to set the die result.  ALSO: allow players to correct previous die rolls recorded in the log by tapping on them, providing a similar radial menu to change the die result.  If at all possible, reset the outcome of the die roll... if not possible, pop up a message to explain why it's impossible and resume the game afterwards.

`Outcome: a die can be set right after the fact (G-154, G-155). Every die in the log knows the throw it came from; a tap on it (the rail's latest line, the open log, the prompt's lines so far) opens a radial menu of the six faces round the die, turned to the seat, the face it shows marked, and the face chosen goes as dice/corrected. The reducer applies a correction by folding the game again from its events with the die changed, and lets it stand only if every later action is accepted as before and every later throw answers the ask it answered; otherwise a notice at the seat's edge says why the die stays ("the die stays a 1: the throw for the hunt that followed would answer another ask") and the game goes on as it was. A corrected die carries a dot. In the dicecam's picture a tap on a die has it read again from the readings that follow (the engine has no request to re-read one die): two agreeing readings of another face correct it, the same face leaves it be, each said over the picture; a second tap opens the six faces over the picture. Each throw the dicecam reads now goes with where its dice lay. Two commits on scenario 037: die-tapped-at-the-rail → hunt-die-set-by-hand → correction-refused, then die-tapped-in-the-picture → die-read-again → die-menu-in-the-picture → die-set-from-the-picture.`

## 38. 2026-10-16

cache screen should show cached gear in a right column, with the take back button in between the columns, not at the bottom

`Outcome: the camp panel is in two columns when a cache was made this turn (G-156): the expedition's goods on the left as before, the cached goods in a column to the right under a "cached" head, item by item on the same rows, and the arrow that takes them back standing between the two columns; an item wholly cached keeps its row ("none left") so it can be taken back. Earlier caches, to be dug up, are still listed below. Scenario 023's cached and taken-back steps read the columns.`

## 39. 2026-10-16

cache actions should be logged in a single line, not 12 individual "1 canoes cached" lines

`Outcome: everything reorganised in a turn at one place is one line of the log (G-157), summed per action and item and written again as each tap adds to it: "20 food, 5 muskets cached; 5 bearers dismissed; 10 food taken back from the cache"; anything else logged in between starts a new camp line. The tally rides on the record (RollRecord.camp, features/expedition/camp.ts); noteAction now counts a rewritten latest line as a record made. Scenario 023's cached and taken-back steps read the line.`

## 40. 2026-10-16

the trade dialog should show the movement capabilities as per the outfitting screen

`Outcome: the trade panel shows the movement notes of the outfitting screen and the camp under the gifts (G-158): the people, the load against what is carried, and a pill per mode, counting each purchase as it is made. Scenarios 019 and 022 read them.`

## 41. 2026-10-16

multiple trade transactions should collapse to a single log line

`Outcome: every exchange with a chief in a turn is one line of the log (G-159), summed per direction and item and written again as each tap adds to it: "bought 1 bearer for 2 gifts; sold 6 rations for 2 gifts"; the permission line stays its own and anything logged in between starts a new line. The tally rides on the record (RollRecord.trades, features/natives/trades.ts). Scenario 019's traded step reads it.`

## 42. 2026-10-16

you should be able to cache excess food so you can move, then do the move.  when I start over-loaded, movement is impossible for the turn.... is that according to the rules?

`Outcome: assessment, no change. The 1978 rules say what each bearer and animal carries and that an expedition may be reorganised (cache, dismiss, turn loose) on any turn; their only "speed limit" drops an expedition short of canoes or mounts to the on-foot rate. They never say an overloaded expedition cannot move. The table does not stop it either: the reducer never refuses a step for the load (probed: 105 units on bearers carrying 30 still has four move targets and the move goes through), and caching food on the camp panel then moving in the same turn already works; the foot pill's ✗ in the movement notes is a reading, not a rule. Asked the user what blocked the move in their game (the disaster card unfaced, the move already made, sick men, a port's landing turn), since the dev capture holds no such game.`

## 43. 2026-10-16

how hard is it to carry a sick person?  Also, an expedition can NOT move overland with more gear than you can carry.

`Outcome: the load overland is enforced (G-160, RQ-18): on foot the expedition carries what its bearers and animals can (ten a bearer, twenty a led animal, five a ridden one, nothing for a bearer leading animals or shouldering a canoe); a sick man carried costs twenty of it and a sick bearer carries nothing; with more to carry the reducer refuses the step ("cannot move overland: 105 units to carry, the bearers and animals carry 30; cache or dismiss at the camp first"), the board offers no step and the rail marks the load with a crossed foot until the camp has lightened it, the same turn. By canoe on the water nothing is weighed; mounted the load already had to fit. New scenario 038 (overloaded → lightened → moved). Eight scenarios and five unit fixtures had been playing overloaded expeditions (six bearers under a hundred rations): they now buy what their bearers carry, the 028 trek sets out with sixteen bearers and nine askaris under forty rations and arrives thinned by thirst and hunger, and 015's caravan carries exactly its 150 units; every changed baseline was diffed against its committed version (the rail's food counts, the trade and camp panels' notes, 009's inland step gone for a canoe expedition whose bearers all shoulder canoes).`

## 44. 2026-10-16

show the full card when a new donation arrives, and show the set of cards when the initial donation arrives (similar to the card draw for disasters.

`Outcome: cards are shown in full as they arrive (G-161): the hand dealt stands under each seat's roll for first player while the table stands still, and after that, or whenever a turn in Europe draws a card or a hex published earns one, the cards not yet looked at wait in full at the seat's edge, the donation large and the disaster the card would be in Africa beneath, with a Take control; taking them is a cards/seen event, and any act of the seat takes them too. No scrim, so no other seat is held. Scenario 006 reads the cards at the stations and gained cards-taken; 007 reads the sixth card waiting.`

## 45. 2026-10-16

please make the pop-up dialogs movable (by dragging around the title); we don't need any visual affordance for this; after the dialog closes, forget about the reposition so that the next dialog shows up in the default location

`Outcome: every panel at a seat's edge (EdgePanel: the dice prompt, the camp, the outfitting chart, the disaster card, the natives' panels, the cards waiting, the notices) can be dragged by its title or any other part that is not a control, with no affordance, and is kept inside the viewport; the offset lives with the open panel, so it is forgotten when the panel closes and the next opens in its place (G-162). Scenario 023 gained camp-dragged and checks the panel is back in its place when opened again.`

## 46. 2026-10-16

I'd like to see the "end turn" button only show up when the player has an option to end their turn early (IE: there is still a reasonable option that they should take, like move).  If the player has taken their action(s), then the button should either be a checkmark over the action they've selected, OR an empty checkmark icon.  So, for "landed at <port>", the button should just be a checkmark since the player can't do an undo and the player hasn't really done anything.

`Outcome: the end-turn control asks for confirmation only when the turn would end early (G-163): with something reasonable left (a passage the hand can book or a hex to publish in Europe; a step to take, a study owed or an expedition to outfit at the port in Africa) it is the hourglass or the arrow as before; with nothing left it is a plain check mark that ends the turn at a tap, and the ship is offered only when a passage can be booked. The check mark over the action taken is not drawn. Scenario 010 reads both; every scenario's end-turn helper handles either.`

## 47. 2026-10-16

1) single card donation should be narrower, with a checkmark icon instead of "take it"; 2) let's allow mixed movement for canoes and horses and camels so that moving through a "known" hex reduces the available movement by one, and moving into an unknown hex reduces it by 2.  This does not change any of the published movement rates but does allow correct calculations for mixed movement. 3) Some of the terrain is entered incorrectly due to a bad scan.  Please create a "map editor" as a separate tool that allows me to change the contents of a hex, with the data sent to the back end diagnostic server as a "save" command.

`Outcome: three slices. (1) 024: the panel of cards waiting is as wide as the cards it holds, so one card waits in a panel one card wide, and a round check mark takes the cards in place of "Take it" (G-164; every scenario showing the top seat's one-card panel regenerated, each diff bounded to the panel). (2) 039: a known hex costs one movement point and an unknown hex two, whatever the mode (RQ-19, G-165), so a canoe with four to seven paddlers paddles one unknown hex and one known in a turn where before the unknown hex took all three points; no published rate changes; mounted and on foot nothing changes. New scenario 039 up the Niger and the Benue from Brass. (3) 040: a map editor at /editor/ (bun run dev → http://127.0.0.1:3000/editor/), a tool of its own: the grid north up, sea and land, a brush of the eight terrains plus blank and sea, changes listed with a take-back, Save posting {type:'save', target:'board', changes, data} to the capture server, which validates the board and writes board.json in the transcription's own format (so git diff shows the hexes changed); ports and river hexes stay land (G-166). The capture server (3002) was restarted on the new code; the dev server was not.`

## 48. 2026-10-16

the map editor needs to edit rivers as well.

`Outcome: the map editor edits rivers (G-167): a river is chosen from a select or added with "+ River"; the course tool adds a land hex at either end of its course with a tap (the first tap on an empty river places the mouth) or takes an end hex off, the candidate hexes glowing; the cataract tool marks a hex of a course; name, joins, drainage, hexes off the map and continues-off-map are fields, Remove takes a river away unless another joins it. River changes are listed in words ("named Benue River; +c4r6; cataract at c3r6", "added, 2 hexes", "removed") with a take-back to the river as saved; the file's field order is kept, and the server (and the editor before sending) refuses rivers that do not hold together. Scenario 040 gained river-extended → cataract-marked → river-added. The capture server was restarted for the new checks.`

## 49. 2026-10-16

we need to be able to edit the direction that the river leaves a hex.  Let's make the edit process something like: click on a hex and it gets highlighted and shown in the single hex editor (a new section in the right hand panel), where there are six lines heading in the six directions, either blue for a river or empty for none.  Edits in the single hex editor appear "live" on the map.

`Outcome: the single hex editor (G-168): the hex tapped on the map is highlighted and shown under "Hex" with six spokes numbered as the dice give the directions, blue where a river leaves it; a tap on a spoke adds or clears that river edge and the map follows at once. Rivers being courses, the tap is a course edit: a cleared spoke takes the end hex off its river (a course running on through both hexes, or a tributary's junction, is refused with the reason); an added spoke extends the river whose course ends at either hex, else starts a tributary from a hex on a course, else a new river with its mouth at the hex tapped. Scenario 040 gained spoke-added → spoke-cleared.`

## 50. 2026-10-16

Not saved: Failed to fetch

`Outcome: the browser could not reach the capture server at all, nor the relay: both Bun servers listened on the IPv6 wildcard only, and Windows' localhost forwarding into WSL2 relays only IPv4 sockets (Vite's 127.0.0.1 socket is relayed, which is why the table itself loads). Nothing had ever been captured from the user's table. Both servers now bind 0.0.0.0 (DIAG_HOST / RELAY_HOST override); the capture server and the relay were restarted; docs/diagnostics.md and docs/development.md name the pitfall. Reload the editor (and the table) and Save should go through; the status line's capture dot should turn up.`

## 51. 2026-10-16

c19r31 is sea: a river runs on land (actually, rivers normally end at the sea); when you highlight a hex, the terrain should be highlighted (and should be changeable); the terrain icon should use the game's iconography.

`Outcome: (1) A spoke toward the sea now makes the hex the mouth of the river that ends there (the course turned round if it was the inland end, a junction given up), flowing out that way: rivers gained an optional "mouth" direction (board.json, River.mouth) that the board draws when the way out is not straight on from the second hex, as at Lourenço Marques where the Limpopo's straight-on reach points inland; a coastal hex with no river starts one from the seaward spoke; a hex in the middle of a course is refused with that reason (G-169). (2) The hex editor shows the hex's terrain marked among the terrain symbols and a tap on one changes it live, the port kept. (3) The brushes and the hex editor use the game's own hex iconography (HexBoard's symbols) in place of colour swatches. Scenario 040 gained terrain-from-the-hex-editor and mouth-to-the-sea. The capture server was restarted for the new checks.`

## 52. 2026-10-17

the veldt icon should be a V with a vertical line through it from the vertex; veldt and swamp icons should be slightly smaller (maybe 85% of what they are now); Zanzibar should be one hex to the west, and the hex that it's currently in should be ocean; there is no ocean north of kharoum, and all of the ocean north of brass and Mombasa should be removed... probably by narrowing the map by a full hex on the north and east, two hexes on the west, and four hexes on the south; cataracts should be drawn as a single cross-hatch perpendicular to the river; cities and ports showing up as circles obscure most of the hex terrain... let's make them brown squares positioned half-way between the center and an edge, or between the center and a vertex; Please use the same labelling logic in the editor that you use in the game (for cities and rivers and distances)

`Outcome: three slices. (1) Data (004): Zanzibar is the port of c23r15 and c24r15 is sea, committed with the seven corrections saved from the editor (c18r26 blank, c20r26 jungle, c19r30 veldt, the Ogooué and the Cunene a hex longer, the Congo's cataract off, the Limpopo cut back to its port hex and a new, unnamed "River 13" reaching the sea from c19r30); the RQ-5 counts are 625 land and 448 blank. (2) Drawing (004, G-170): veldt is a V with a stem up from its vertex, veldt and swamp at 85%; a cataract is one hatch across the course, perpendicular to it; a port is a brown square half-way from the hex's centre to an edge or a vertex, on the seaward side and clear of any river through the hex, its name where it was; the drawing is shared between the table and the editor (art.ts, TerrainSymbols.svelte, BoardFeatures.svelte), so both label ports, rivers and drainage numbers alike; every baseline regenerated, each diff within the board. (3) Editor (040, G-171): the editor shows the window the table shows, the land's bounding box (columns 2–25, rows 1–36: one row off the north, one column off the east, two off the west, five rows off the south), with the sea hexes inside it, and draws rivers, cataracts, ports and names through the same parts as the table. The hex ids are unchanged: taking a row off the north would flip the odd-row offset of every hex. Left as saved: the one-hex Limpopo at Lourenço Marques beside "River 13"; in the north-up editor Brass's name and the Niger's overlap, the label offsets having been placed for the turned board.`

## 53. 2026-10-17

The River 13 label should be limpopo, and there is no other river there.  Is it possible to have labels extending outside of the hex edge, maybe by introducing an otherwise unmarked background around the edge of the map?  That would allow Capetown, Brass, Mombasa and others to be properly labelled.

`Outcome: (1) Data (004, 040): the river drawn in the editor from c19r30 is the Limpopo, drainage 13, mouth to the south-east, the one-hex stub at Lourenço Marques gone; the board also carries the save made from the editor that morning (c17r29 and c17r30 mountain to blank), so the RQ-5 counts are 625 land and 450 blank. (2) Margin and names (033, 040, G-172): the window keeps an unmarked margin of 1.75 radii around the land in both the table and the editor (the table's hexes about 8% smaller for it), and a port's name is placed on the map, by a direction and a distance from its hex (PORT_LABELS in art.ts), turned with the board and anchored to run away from the port, so Capetown's, Brass's, Mombasa's, Port Elizabeth's and the rest lie in the sea in both views (Luanda's moved north-west, clear of Benguela's; Khartoum's east; Calabar's south-west, closer); both svgs let a long name run past the margin; every baseline regenerated and the four board scenarios inspected.`

## 54. 2026-10-17

after the hunt roll, let's leave the die roll dialog open and show the result for two seconds before proceeding to the next turn; make sure to fully explain the result (5+2=7 gives 3 food per askari, 21 food plus 3 from stores) or something like that.

`Outcome: Done with prompt 55 in one slice (037, 017, G-173): when the last die of an ask is in and the event wrote a hunt or a fight line, the ask stays at the seat's edge for two seconds as a result panel (DiceResult.svelte; VITE_DICE_RESULT_MS, ?dice-result=<ms>|hold, held in the E2E build) with the lines the throw made, dice tappable, and Carry on to go sooner, the scrim holding the table meanwhile; the hunt's line now opens with the rate and who hunted: "two a hunter (5 askaris and the explorer): 12 rations bagged, 21 men ate (9 from the stores)" (the die, its camp modifiers and the total stand beside it as before), "nothing a hunter", "no hunting on a defensive stand". With the table rolling its own dice nothing lingers.`

## 55. 2026-10-17

for the die roll determining that the tribe is hiding, leave the message up on screen for two seconds along with a full explanation (Nerve roll of 5 times 4 askari is greater than the number of warriors, so they hide) or something like that (I'm not sure what the calculation means, so please state it correctly)

`Outcome: The check is d6 × askaris ÷ policy number, rounded down, against the warriors (rules §8.2): more than the warriors and they hide, otherwise they attack. The fight's line now states it in full, "hostile; nerve 6 × 4 askaris ÷ policy 4 = 6, more than 1 warrior: the natives hide" or "…= 1, not more than 12 warriors: the natives attack; …", the ask's hint says the same, and the result stays in view for two seconds after the die as prompt 54 describes (scenario 017 turns physical dice on for its second turn to show it).`

## 56. 2026-10-18

please change "two a hunter" to "two per hunter", don't detail askari + explorer.  Also, please review all of the "results" that might get reported and make sure that they are visible to the player; if there is something that happens right after the result, then decide if a delay is needed.  (If the next step is another request for a die roll, then we don't need a delay injected.)  Please review the entire ui to ensure that results are visible to the player.  ALSO: assume that the players might not know the rules, so explain the outcome and the calculation briefly whenever it's helpful.  "Unknown hex in direction 6, roll again", for example.

`Outcome: One slice (017, 018, 037, G-174). (1) Wording: the hunt reads "two per hunter: 12 rations bagged, 21 men ate (9 from the stores)" ("two per hunter, three for the zoologist", "nothing per hunter"), and every other verdict carries its arithmetic for players new to the rules: the terrain "mapped veldt: nothing mapped in direction 6, rolled again; veldt copied from the neighbour in direction 2" (the random table and the composite die likewise), the water "1 is odd: no river", "a cataract on a 1 with a 1,200 ft fall (…, a record from 400)", "a mountain of 10,600 ft (…, no record under 15,000)", the natives "natives on 3: tribe 1 of 12 warriors, 3 × 4 × 5, the 5 cut to 1 for the distance to Mombasa" / "no natives (3 + 3 = 6)", the reaction "hostile: 18 on the dice, over the target of 4", the fight check by check (surprise, the volley, morale, each strike and nerve check with its division), the victory "prisoners: 5 askaris − 1 = 4 taken; village 3 + 4 = 7, within 4 prisoners + policy 3 = 7: the village is found", the defeat "defeat 2: the explorer is held prisoner" / "escape 6 − 3 = 3: …", the offer, the poison, the loot's table, the cache's die, the oasis's parity, the canoes over the falls, a specimen's needed faces. (2) Visibility, physical dice: every finished ask now lingers two seconds as the result panel (a step's lines after its last die, a card's dice, the hunt, a fight, the loot, a cache, a study), the roll for first player apart; when the same event goes straight on to another ask nothing lingers, and that ask lists every line so far (the nerve's ask shows the reaction's line, the surprise's the fight so far, the sickness dice the meal, a card's shots the card, an oasis or escape opening a turn the previous seat's hunt), via DiceNeeded.state/making and noting() in game/random.ts. With the table rolling its own dice nothing changes: the rail's line and the open log are the record.`

## 57. 2026-10-18

the game still seems to re-use dice from time to time.  please add a diagnostic service that logs back to the support machine whenever a die is consumed (including the die location, position, what it was used for); I'm hoping that we can monitor over time to see if any dice were accidentally re-used (same/near position and same value); as an offline process we should be able to confirm the health of this system and watch it over time.  BTW, are we currently connected to the debug/diagnostic system (both from the game to the system and the system to this instance of claude)?

`Outcome: One slice (041, G-175). The table writes a dice/consumed line to the capture for every throw that enters the game: seat, source (dicecam, tap, auto), the engine's roll id, each die's face, place in the picture and confidence, the dice left lying, what the table ignored as the tray as it lay, whether the engine saw anything move since the last throw was taken, and what the throw is for (held event, the ask's words, stream, count, part of a gathered throw). bun run diag:dice reads the capture back as a health report (--all, a room code, --since, --list; exit 1 when a die was re-used): RE-USED is a die taken within a die's width of where a die taken before lay while nothing moved, whatever face was read; the same face at the same place after a throw is "to check". Captures from before the line are rebuilt from the readings, asks and throws appended. Run over LIVBV: 29 throws, 6 dice RE-USED in two episodes, all one cause: a resting die's face flickers in the engine's reading (3, 1, 3) and the judge counts a changed face as a throw, so the die is consumed again (and again when it flickers back). The judge is left unchanged (fix proposed: a face change at an unmoved place counts as a throw only after motion since the last take). The status line probes the capture again once the store configures it. Connected: the game reaches the capture (LIVBV's last line 17:49 local today); the capture reaches me only as files I read on request (diag:context, diag:dice) and commands I send (diag:reload); nothing pushes to me. Scenario 041 stands in for the server and replays the case; diag.ts announces its configuration for the status line; dicecam.ts and the reducer untouched.`

## 58. 2026-10-19

please add logic to ignore dice that fit: "A resting die's face flickers in the engine's reading, the judge counts that as a new throw, and the die is consumed again. The proposed fix is to count a face change at an unmoved place as a throw only after the engine has seen motion since the last take."

## 59. 2026-10-19

the "options" button should always be available (even if the game is showing a "modal" dialog) so that we can exit the game; in the game I'm playinng now, the party entered a desert hex and everyone died of thirst.... shouldn't we have an option NOT to enter the desert once we've found it?  Please confirm with the rules, and if we can cancel let me know so I can design the ux around it.

`Outcome: One slice (041, 037, G-176). thrown() in dicecam.ts takes a die read with another face where a die lay as a throw only when the engine has seen the dice move (rolling) since the last throw was taken (Watch.motion, set by moved() and by the table when an ask opens after motion); until then the die rests, counted misread ("lying there already, 1 misread" in the console and the capture). A die landing anywhere else is read as before. The E2E stub engine now says rolling before each throw it reads, as the real engine does (037's hunt die, tossed in unseen, says it does not). Scenario 041's second half: the flicker ignored and nothing consumed, then the dice thrown after motion taken and the sixes on their own spots listed to check; the health check unchanged, so a RE-USED line from a table on this code is a new finding.`

`Outcome: (1) One slice (035, G-177): the gears and the options panel stand above every scrim (z-index 9), so the options, and ending the game by agreement, are reachable while the table is held for dice, a result, a card or the roll for first player; 035 gained options-over-the-held-table. (2) Rules answer, no code: the rules give no way to turn back once an unknown hex is found to be dry desert; the protection is water taken before the step ("When going into such a desert hex, one must take water rations"; "Before looking for an oasis, the explorer must pick up one water ration per man and four per horse or camel in the hex he is leaving"), thirst at the turn's end kills whoever has none, Terrain Conflict covers only terrain the mode cannot move through, and only a camel expedition with movement points left can step back the same turn ("his camels can move another hex, back to where he started"). The table enforces none of the warning today; UX to be designed by the user.`

## 60. 2026-10-19

Thanks for reviewing the desert rules.  I don't want to change any of the rules on this, but I do want to make the game more playable.... therefore, let's get rid of the "Draw water" operation, and instead have expeditions automatically draw as much water as they can whenever they can, so that entering a desert hex by accident will sometimes be survivable.  Please advise if you can identify any blockages or breakages introduced by this rule simplification.  (IE: are there times when holding too much water is bad for an expedition?)  ALSO, please advise if we can take a pre-commit hook's test run as evidence that we can skip the pre-push test run?  AND/OR allow pre-commit testing to use a lighter weight approach when the commit seems "lightweight" (not sure if this would make sense, but would allow us to batch up commits).

`Outcome: One slice (015, G-178): wherever the expedition stands by water (a port, or any hex that is not dry desert) it carries as much water as its carriers have room for, settled after every event (settleWater in turn/reducer.ts over waterToCarry in rations.ts): the room is the mount's when everyone rides and the rest of the load fits on the animals (so water never puts riders on foot), else what the bearers and animals carry overland less the sick; water is the slack of the load, drawn as food is eaten and poured away as carriers are lost or goods bought, so it never makes an expedition overloaded; in a dry desert hex it stays, and only the camp's pour-out control remains (the take control is gone); water/taken still replays. Breakages found and handled: weight (water fills to capacity, so it must shed itself), canoes (carry anything on the water, so the overland room caps it), the mount (its room is smaller than the walkers'), replay (old games gain water they never drew, so a past desert death may be undone on reload); not handled by design: an expedition with no spare room still enters the desert dry. 21 scenarios' baselines regenerated (the rail's water count), 012 and 015 exercised. Hooks: advice only, in the reply.`

## 61. 2026-10-19

your analysis is good, except that I'd also like you to keep track of the amount of water that the expedition brought into the hex when offloading surplus water; that way the player can go to the cache interface and choose to discard other things (gifts, food, weapons) so that they can keep some of the water they would otherwise have discarded.  Also agree to your decisions on verification.

`Outcome: One slice (015, G-179, commit 613914d): ExplorerState.waterShed counts the water settleWater pours away for want of room (drawn down again as water settles upwards), and the camp's water row by water says "N of M poured away for want of room: cache 4N units of goods and it is drawn again" in place of the plain note, so the player can cache food, gifts or muskets, or dismiss men, and keep the water; in a dry desert hex the count is kept but not shown. Scenario 015 gained water-poured-for-want-of-room and water-kept-by-caching; 023's cached, taken-back and recovered steps now show the note. Hooks as agreed: pre-commit runs scripts/verify-commit.sh (check, unit, only the staged scenarios), pre-push runs scripts/verify-push.sh (skips when every pushed tip's tree is in .git/verified-trees, written by a passing verify:change with nothing unstaged or untracked); this commit's hook ran three scenarios and the push skipped.`

## 62. 2026-10-20

when expanding the log, please include a background shade to ensure the text is readable; donation and effects cards need to be slightly larger (allow the detail text to be 25% larger);

`Outcome: Two slices. 036 (G-180, commit 59a1982): the open log box is shaded with the rail's ink (rgba(28, 42, 46, 0.9)), the collapsed pill an outline still; 036 and 037 baselines. 006/013 (G-181): the donation cards waiting at the edge are three targets wide (2.6) with the disaster text a quarter larger (0.2125 targets, was 0.17) and the note, port and no-donation lines likewise; the disaster card panel nine targets wide (8) with its text at 0.4 (0.32), type 0.45, context 0.3; the rail's small hand cards unchanged; 38 baselines across 16 scenarios, all in the panels. The full verifier ran once before the second commit, so both commit hooks were light and the push skipped.`

## 63. 2026-10-30

end this game should clear the players seated at the table; clicking on a player's hat from the start screen should add that player, but re-clicking should remove that player; there should be a mechanism for removing a player from the pre-launch screen (maybe add a cancel button to the right of the hat); the number of turns indicator should be replaced with a "100 turns" button, if you press it, then you can change the number of turns (including an infinite setting which will be included in the turn count edit popup); we might change that default number later, but let's leave it at 100 for now

`Outcome: Two slices. 001/005/030 (G-182, commit eaa5a0c): before the start the taken rail's player icon gives the seat up and a cancel (×) to its right does the same (seat/left for the occupant, phones too); seat/left before the start takes the seat's explorer with it, during play the explorer stays; game/continued clears every seat, so after "End this game" and the standings' continue the next game's players take seats afresh (the standings still show by seat until then). 030/032 (G-100): the stepper is replaced by a button under the start control reading "100 rounds" (default 100, to be revisited) whose tap opens a chooser with −5, −1, the count, +1, +5, ∞ (no limit) and done; the count goes up from none as before. Labelled "rounds" (the rules' word for everyone's turn) rather than "turns". Baselines: every pre-start screenshot.`

## 64. 2026-10-30

after the hunt roll happens, pause with the results visible for two seconds before showing the disaster card for the next player IFF there is only one player.


## 65. 2026-10-30

after the "lost check" gets resolved and the party isn't lost, the results should move to the bottom of the turn screen; also, the text "not lost" should show up after the roll result; similarly, all of the results that get resolved should roll to the bottom of the turn panel;  if the hex is completely explored and the party still has moves available, the panel should read: Explored a jungle hex; pick a new hex to explore, or end turn (with "end" being a clickable button

`Outcome: One slice (042, G-183, commit 8116255): the disaster card is not shown while a result lingers at the same seat (disasterShown in the table page), so with one player the hunt's result stands for its two seconds (or until Carry on) before the next turn's card; another seat's card waits for nothing. New scenario 042 (one explorer, physical dice on, the hunt asked and a four tapped): hunt-result-alone, card-after-the-result. The E2E end-turn helper carries on past a lingering result before facing the card. No other baseline moved.`
`Outcome: One slice (043, G-184, commit f792d75): the dice prompt's lines so far stand at its foot below the ask and the faces; the lost check's verdict reads "not lost" (was "found the way"); when a step's last die is in and the seat still has movement points the result stays at the edge without a scrim, headed "Explored a <terrain> hex", with "Pick a new hex to explore, or end turn" and an End control (dice-result-end-{seat}), the lines at its foot; the next event (a step on the board) clears it, End ends the turn. A step lost or one spending the last point lingers as before. New scenario 043 (canoes from Brass with physical dice: not-lost-at-the-foot, explored-pick-or-end, ended-from-the-panel); 037's four dice-panel baselines moved.`

## 66. 2026-11-12

let's add an option for "manual dice", which shows a window like the dicecam dice, and when you click on it it rolls the approprate number of dice (or allows for a "roll one die" option).  The window will then send randomly generated results using the dicecam format to the game.  This will allow for quicker game and ux development.

`Outcome: One slice (044, G-185): the options' dice section has a Manual control beside Physical dice; on, it switches physical dice on with it and puts a dice tray the table draws in the dicecam's place (no camera asked for). A tap on the tray throws the dice asked for (four at most at once), the die button in its corner tosses in one die at a time; faces and places come from a seeded generator, and the tray posts the engine's own messages (rolling, two agreeing settled readings with each die's place), so the throw is judged, recorded with its lay and captured as a camera's is. Kept per browser, or ?manual-dice=1. New scenario 044 (manual-dice-on, tray-asked-for-four, four-dice-at-a-tap, one-die-at-a-time, roll-off-decided); the options baselines of 035 and 037 moved for the new control.`


## 67. 2026-11-12

don't jump the manual dice box after a roll - let's leave it in the corner all the time; trading should allow the player to add and remove until done trading is pressed;

`Outcome: Two slices. 044 (G-186, commit e0bff02): the manual dice tray stays in the south-west corner all the time, above the scrim while an ask is open; the dice prompt, result and first-player panels open clear of it, standing aside along their edge (EdgePanel clear). The dicecam's picture still comes to the middle. 019 (G-187): until Done trading is pressed, − hands back anything bought from the chief this turn for what it cost (bearers, guides and askaris too, the askari's musket with it) and + takes back what was sold; the trading's line nets, an exchange taken back in full leaving no line. New step taken-back in 019; its later screenshots renumbered.`


## 68. 2026-11-12

when rolling for terrain based on a direction, let's add an animation after the die is rolled.  First, the digit in the direction legend will glow to show what was rolled, then the adjacent hex in question will glow, then if there is terrain there the terrain will get copied into the current hex; if the hex is empty it will glow red for a moment, and as the glow fades the text "hex in direction n is empty; roll again" appears in the turn display.

`Outcome: One slice (045, G-188): after each direction die the board plays it out, 700 ms a phase: the digit glows on the compass, the neighbour that way glows, then its terrain slides into the hex explored (blank until then), or an empty neighbour glows red and fades and the dice panel then says "Hex in direction n is empty; roll again". The table is held but not dimmed meanwhile and the dice panel and the dicecam's picture go faint so nothing covers the hexes. With the table's own dice both tries play in turn; the log's line is unchanged. A step held for later dice keeps the terrain drawn. ?terrain-reveal=<ms>|0|hold; the E2E build plays nothing, new scenario 045 holds each phase (digit-glows, neighbour-glows, empty-glows-red, roll-again, terrain-copied).`


## 69. 2026-11-12

Let's create a screen-mockups.md with a suite of images of the screen layout (for the start screen, and for the game screen at 17,27,55").  Add instructions to regenerate these any time the screen layout changes. The mockup and images can be in the docs directory.

`Outcome: docs/screen-mockups.md with nine pictures in docs/screen-mockups/: the start screen, every seat ready to start, and a game under way (six explorers, bottom-1 outfitted at Mombasa), each at 17", 27" (both 1920 × 1080) and 55" (3840 × 2160). bun run docs:mockups (tests/mockups/screen-mockups.spec.ts, playwright.mockups.config.ts) builds the E2E client, takes the pictures and writes the document, which says when to regenerate; AGENTS.md carries the same rule. Tooling and documents only, no player-visible change. Found while taking them: at 17" with six seats the dealt-hand panels lie over one another.`


## 70. 2026-11-12

if the party is out of moves then just advance to the hunt roll; don't wait for the player to hit "end of turn".

`Outcome: One slice (046, G-189): when a step leaves the expedition out of moves in the field, the table ends the turn itself (the same turn/ended the control sends) after the step's result has lingered and any terrain reveal has played, so the hunt follows at once. Not at a port, not after an undo, not on reload. Cost: the camp can no longer be reached after the last step of a turn. ?auto-end=0|1; the E2E build keeps it off so existing scenarios end turns by the control, new scenario 046 has it on (a-move-left, turn-ended-itself).`


## 71. 2026-11-12

after rolling the mountain height, add the results in: 3X2X4=2400 feet (my calc might be wrong) Also add "A record breaking peak, highest discovered (so far)" or appropriate.

`Outcome: One slice (011/027, G-190): the mountain's height line gives the sum in full and the verdict, e.g. "5 × 6 × 4 = 120, plus 100 = 220 hundred feet: a record-breaking peak of 22,000 ft (over 15,000), the highest discovered so far" (or the first discovered, as high as the highest, the second highest…, among every peak on the map); a lesser one reads "… a mountain of 10,100 ft, no record (15,000 or under)". By the rules 3 × 2 × 4 is 24, plus 100, in hundreds: 12,400 ft.`


## 72. 2026-11-12

add new text to the top of the current turn record, above the previous entry (so the lowest entry will be the lost check, then above that the terrain check, etc).  That way the topmost thing that's currently being resolved is in the correct position.

`Outcome: One slice (043, G-191): the lines so far in the dice panel and the lines of the result panel are listed newest first: the lost check lowest, the terrain above it, then water and natives, a bare throw not yet in a line on top beside the ask. The rail's log keeps its order. Five dice-panel baselines moved (017, 037 ×2, 043, 045).`

## 73. 2026-11-12

when an explorer picks a hex to move into, get rid of the other potential moves since they no longer matter

`Outcome: One slice (043, G-192): while a step picked waits for its dice (physical dice), only the hex picked stays marked on the board; the other targets come back, for the next step, once it is applied. Eight baselines moved (037 ×4, 045 ×4): the other target rings gone under the ask.`

## 74. 2026-11-13

The "turn progress record" should prompt the player to pick a hex to move into.  Maybe "You have 2MP, please pick a hex to move into, or END TURN." or "Pick a hex to move into, or END TURN".

`Outcome: One slice (046/010, G-193): while it is a seat's turn with a hex open to its expedition and no other panel of its up, a panel at its edge reads "You have 2 MP: pick a hex to move into, or END TURN" (END TURN the control); before the first step, which settles the mode of travel and so the points, "Pick a hex to move into, or END TURN". An explored hex's result ends with the same line. The panel stands aside along its edge, clear of the hexes open to the step.`

## 75. 2026-11-13

rolling for sickness should give an option to roll a bunch of dice for bearers, and a bunch for askari

`Outcome: One slice (047, G-194): with physical dice the evening's sickness dice are asked for a type of man at once ("Roll 3 D6 for the 3 sick bearers, a die a man", then guides, then askaris; the starving sick apart from the fed), and such an ask takes its dice as they come, a bunch at a throw or one by one, with "Roll the rest". One sick man is one die as before; the table's own dice play the same.`

## 76. 2026-11-13

when in camp/cache editing, remember if bearers or askari are sick and adjust numbers accordingly

`Outcome: One slice (048, G-195): the camp panel shows the sick under a type's count ("4", "3 sick"), "dismiss" sends the well away and a new "dismiss sick" the sick (the log tells them apart: "1 bearer, 3 sick bearers dismissed"), the sick count never exceeds the men or animals left, and the panel's movement line counts the sick as the board does (a sick bearer carries nothing, each sick man twenty units carried) and says when they cannot all be carried.`

## 77. 2026-11-13

Encountering natives only happens when you enter a hex, or choose to remain in the hex.  therefore, don't do the native encounter at the start of the next turn, unless the player is choosing to remain in the hex.

`Outcome: One slice (016, G-196): a turn begun in a tribe's hex no longer opens on the policy panel; the expedition may walk away unmet. Ending the turn there is remaining: the policy is asked then, the expedition stays, and the turn ends after it. The prompt at the edge reads "Natives here. Pick a hex to move into, or REMAIN". Scenarios 017-020, 022 and 026 remain by the end-turn control; a zoologist's study now comes before the natives (022).`

## 78. 2026-11-13

you roll at the start of your turn to escape, so you would then be able to move.  If this contradicts the rules as you've read them, please supply me with quotations of the specific rules.

`Outcome: One slice (018, G-197): no contradiction; the rules say only "he must roll again every turn, subtracting three from his die roll. He remains in that hex until he is killed, escapes, or his player retires him". An explorer who escapes on his turn's roll is now free to act: he may walk away at once, and meets the tribe again only by remaining (prompt 77).`

## 79. 2026-11-13

let's leave the player's turn in the turn track for five seconds (with an OK button to dismiss it early).  Let's keep the entire turn segment in the record (a segment is a single hex move: select a hex, roll for lost, roll to find the terrain, roll for details, roll for natives; native resolution is another sequence; hunting is a final sequence)

`Outcome: One slice (037, G-198): what the dice decided stays at the seat's edge five seconds (was two), dismissed sooner by "OK" (was "Carry on"). A result holds its whole segment: a step into a hex (lost check, terrain, details, natives), the natives dealt with, or the hunt; where one throw closes two (a step lost, then the hunt) each is headed: "The step into c24r19", "The hunt".`

## 80. 2026-11-13

end this game should lose the explored hexes and reset the game

`Outcome: One slice (030, G-199): the new game after a game's end starts on the board as printed. Everything explored is lost with the game that ended, published hexes, tribes, superlative records and transits included; scores, explorers and seats were already cleared. The standings still show first; the reset is the tap on their control.`

## 81. 2026-11-14

let's make sure that the roll information is presented to the user before and after the roll; thus, when we show "roll 1D6 for terrain: 1 is veldt...." we keep that line and add "Result: 1 (Veldt).  For each line of the native encounter, add the result "for surprise: 6 4" turns into "for surprise 6 4: Not surprised".  Many other examples need this treatment.

`Outcome: One slice (037, G-200): with physical dice every ask answered stays in the dice panels in its own words, with its dice and what they meant: "Roll 2 D6 for surprise; 4+ and the expedition is ready" / "Result: 6 4, 6 + 4 = 10: not surprised". It stands under the log line its dice made, in the ask's panel (lines so far) and in the result panel. Every named ask of the game gives its result (terrain, rivers, peaks, natives, the fight die by die, the aftermath, trade prices, hunt, sickness, specialties, disasters, cache).`

## 82. 2026-11-14

end this game on the options screen falls off of a 15" screen

`Outcome: One slice (035, G-201): on a screen too short for the options one section under another (a 15" laptop) they stand in two columns, the screen size over ending the game and the phones over the dice, so "End this game" and its confirmation are whole on the screen. A screen shorter still scrolls the panel instead of cutting it off.`

## 83. 2026-11-14

I'd like to take a direct and complete approach to reviewing the turn interactions.  Please create a sample-turn-text.md in the docs directory, and include all of the current text samples.  Include each (major) substep so that we can see the initial prompt, the updated text as the die rolls or other steps resolve the action, and how the text gets summarized in the turn interaction record after the next operation starts.  If there are major variations in the step (such as lost or not lost) then please document both paths.  We don't need every single variation (IE: rolling a D6 for a terrain type only needs one or two potential results documented - include one that has sub-types like jungle+swamp).  We can then edit that document to fully spec out the interaction flow.

`Outcome: docs/sample-turn-text.md, no code changed: fifteen sample sequences taken from the game's own rules played with table dice (a step into a hex four ways, the disaster card and a lost step, natives ten ways), each step with the ask, the lines so far, the result panel, the log lines and the rail's one line; a list of what was noticed, and of the text not sampled.`

## 84. 2026-11-15

I'm about to give you a prompt but want you to review it and recommend improvements before executing on the prompt.  Here it is: Please review the sample-turn-text.md for correctness.  Ensure that the initial prompt informs the user of what the roll is for and what the outcomes mean in a complete yet concise manner; ensure that the die result or decision is captured and the outcome is fully reflected in the finished statement.  If there are gaps identified, please correct them in the code or prompt for a proper resolution.  You can add a "[NEEDS RESOLUTION]" flag in the document in order to seek clarification.

`Outcome: nothing executed: recommendations on the prompt (name what "correct" is measured against, cover all 60 asks rather than the sampled ones, define the test for each text, split wording fixes from behaviour changes, keep the document regenerable, say how flags and commits should go) and a rewritten prompt offered.`

## 85. 2026-11-15

go ahead with your suggested prompt, except that we want a fix wherever possible, and a flag only if a fix is impossible.

`Outcome: every dice ask and decision reviewed against docs/rules.md and reworded where it fell short: asks name their modifiers and every outcome, results carry their sums, log lines say what changed; the reaction line shows its target, panel lines are summaries over their asks, the result panel is titled by its segment, a captive's ask no longer shows another seat's action, minus signs and modifier order fixed, the hint drawn lighter under the ask. docs/sample-turn-text.md is now generated (bun run docs:turn-text) with four more sequences. Two gaps in what the game does are flagged [NEEDS RESOLUTION] there: disaster cards 16, 18, 29 and 46 are not played out, and rivers neither branch nor follow the Drainage Basin Rule.`

## 86. 2026-11-16

Please revise sample-turn-text.md.  Ensure that we give the various versions of each line (before resolution and after resolution in one or more outcomes).  Place all of them in a sequence so that we can quickly check them.

`Outcome: done in a cloud session on the branch claude/nice-brahmagupta-70ky8h, not merged: the generated document opened with "Every line, before and after". Superseded by prompt 87.`

## 87. 2026-11-16

I'd like to see the sample-turn-text revised similar to the edits that I just entered.  Each "line" in the record will show the prompt and various result states that could be generated.  Please get rid of the messy "so far" layout and directly edit this flow instead of using the generation prompt.  I'd like you to consider how the information should be presented and how it can be properly summarized for each step of game play.

`Outcome: docs/sample-turn-text.md rewritten by hand as the spec of the turn's text, after the two steps edited in f1aae03: each step one line of the record with its ask and every result ("Lost? [4] (−1 for veldt) => Not lost"), each operation (a step, an encounter, the end of a turn) folding into one summary; the "so far" listings are gone. The generator now writes the game's present words to docs/sample-turn-text.generated.md (ignored), no longer this file. No game code changed; three proposals that change the table's behaviour are listed at the document's end.`

## 88. 2026-11-19

I've just cleaned up the sample turn text.  Please review my changes and evaluate if there are further cleanups that could be done on the text flow.  In order to do this, have an agent read the text flows (including the before and the after for every possible step) to evaluate if information is unclear, if it is repetitive (IE: sometimes the prompt from step 1 tells the player about step 2 which includes the same intro text) and if the messaging is direct and succinct.  Again, look to my last examples for how a piece of text can be given more directly so the user is more likely to read it and understand it.  At the end of this, please present me with some example cleanups you have identified and I will verify that you are on the right track OR I can provide further guidance.  In a future step, you will take all of this text and adapt the code to generate it.

`Outcome: no file changed but this log. A review agent read every ask and result of docs/sample-turn-text.md in play order against the edits of 6cb7538: example cleanups presented for confirmation (question first, the wanted face stated, results that stop instead of announcing the next roll, repeated tails dropped), with four errors of fact found in the samples (lost on a 2, every warrior die capped, "already mapped", cataract only in mountain) and the choices of form left to the user.`

## 89. 2026-11-19

We need to be cautious in our references to natives.  Also, this could be good or bad for the explorer, so no exclamation mark.  Always use 3D6. Drop negatives since they don't add value. Results should be kept to a single line wherever possible.  Other suggestions are good.  Please complete the corrections, and then implement in code.

`Outcome: the spec corrected throughout (bee7653) and its dice text implemented (b2cfd5e, scenario 037 and eight more): every ask in the spec's words, an ask answered one line of label, dice and meaning in the dice panels, the result panel titled by its operation's summary; the lost sample, the warrior cap, "mapped land" and the cataract outside mountain set right. Left for the next slices: the rail and the opened log (and a game without physical dice) still word their lines as before, the prompts with no dice are unchanged, rounds and prices do not fold.`

## 90. 2026-11-19

Agree that we need to improve the rail messages.... please proceed.  For the log messages, I'd like to have brief and complete versions of each item logged and provide an interface for expanding the brief lines that are initially presented.  your log content would be great for the brief forms.  Please take a run at implementing all of this, then push and commit so I can test on device.

`Outcome: the rail tells the operation that last finished by its summary ("Explored c24r12 => Veldt; tribe 1, 8 warriors", "End of turn => 12 rations bagged, 21 eaten: 91 left"), with or without physical dice; the opened log is one entry an operation, brief first, a control (▸) on each entry opening its complete lines with their dice, which can still be tapped to be set right (scenario 036 proves the control, 037 the dice). The prompts with no dice and the folding of rounds and prices are still to do.`

## 91. 2026-11-19

moved but got lost; natives in the hex should have been encountered at the end of the turn

`Outcome: an expedition lost on its way out of a hex whose natives it has not met this turn now remains among them: the policy is asked before the turn ends, and the rail reads "Lost on the way to c24r11 => The expedition remains with tribe 1" (scenario 016, two new steps; unit test in policy.test.ts). With the turn ending itself on, the table ends the lost turn once the natives are dealt with.`

## 92. 2026-11-23

Please describe the initial page presented. Why does it exist if it only loads up table?

`Outcome: no file changed but this log. The home page (the template's lobby) described: a table icon that opens the table, a "+" that opens it with a new game, and the build's hash; it is the site's root and the only place a new table is asked for, and otherwise adds a step before the table.`

## 93. 2026-11-23

Please get rid of it, and instead start with the game table.  Also, please take a hard look at the options screen and clean it up (checkmark on end this game, useless text titles, dice toggles are nonsense).

`Outcome: the site's root opens the table (39140fa, scenario 001); the lobby is gone. The options have no titles, the dice are one choice of three ("Table rolls", "Real dice", "Tap to roll") in place of two switches, a state word and a note, "End this game" stands under a flag and is absent while no game is under way (scenarios 035, 037, 044; G-203, G-204).`

## 94. 2026-11-23

the cache interface should allow the explorer to carry stuff

`Outcome: the explorer carries as a bearer does (Rules: Explorer Respect, RQ-20): overland he takes what the bearers and animals cannot, up to ten units, unless sick, so an explorer alone can walk off with what he takes from a cache. The camp shows his load beside the expedition's; on the evening of a march he carried on, and each evening after, an askari deserts until a victory over natives. Scenario 038 (two new steps), unit tests in movement, outfit and overload. Not played yet: paddling or leading animals himself, respect won back by an animal killed.`

## 95. 2026-11-23

Let's revisit the draw deck and the discard pile.  The cards are smaller than they should be.  Also, the number of cards should appear as a smaller circled number on the lower left/upper right of each stack, allowing for reading from either the top or bottom.  Only the deck is important for card count (and even then, we don't really care hoe many cards are there... nothing in the game depends on it. Therefore, let's drop the number and instead just show a stack effect relative to the count - to look like a deck, but we don't care that much about the exact number of cards.) Let's get rid of the discard pile and count, since it also doesn't matter. The back of the card should be extracted from static/DisasterCard.webp.  When a card is drawn, have it animate in an arc to the target location (in front of the player who is drawing it, flipping midway through the transition).

`Outcome: the deck is a card's size (three touch targets wide), face down with the back from static/DisasterCard.webp (the desk cropped away), as thick as it is deep in cards and with no number; the discard pile and its count are gone from the table. A card drawn flies from the deck to its player in an arc, lifted, turning to face him and flipped face up midway (900 ms, up to six cards 140 ms apart); the cards are shown at the edge when it lands. Scenario 049 stops the flight part-way to look at it; the scenarios' build has no flight. Every picture with the deck in it regenerated, the screen mockups too.`

## 96. 2026-11-23

let's render rivers behind the other terrain so that we can see both; when rolling for an adjacent hex to copy terrain out of, let's overlay the numbers on those hexes (fade it in at the start so it isn't jarring, then fade it out after the roll as the target hex glows green if valid or red if invalid); let's use the same number presentation when rolling for a river direction;

`Outcome: rivers, printed and mapped, are drawn under the terrain's symbols, so a hex with both shows both. While a direction die is asked for (the neighbour to copy; where a river comes from, flows on or rises) the six hexes around are numbered on the board, faded in, the board undimmed and the ask clear of them; thrown, the number is marked, and the numbers fade as the hex that way glows green (it serves) or red (it does not). Scenario 045 (three new steps), unit tests in reveal.test.ts; every picture regenerated. With the table's own dice a river's die is not played out.`

## 97. 2026-11-23

please implement river drainage rules

`Outcome: the Drainage Basin Rule is played (RQ-21, scenario 050 with prompt 98): a river short of the number at its mouth may not end in a new hex while it has somewhere to come from; with two ways or more it branches (a die a branch; one may end, not both; the same way twice is one river), with one way it takes it without a die, with none it ends. A lake or swamp at an unsatisfied river's end, or one a river runs into and none out of, with one to six unexplored hexes beside it, sends the river on through whichever of them is mapped. The count is made from the map by features/map/drainage.ts; unit tests in drainage.test.ts and rivers.test.ts.`

## 98. 2026-11-23

as a hint on river drainage, please add a diagnostic popup on hover over a river name to say how many hexes are required to be drained, and what the current count is.  That way we can check the calculations.

`Outcome: a mouse resting on a river's name or its number at the mouth brings up "Orange: must drain 14 hexes; 12 connected so far"; a tap pins the panel and a second tap puts it away (a table has no hover). As printed: White Nile 37 of 35 and Niger 28 of 6 (their off-board hexes count), Orange 12 of 14, Congo 3 of 25, Zambezi 3 of 16, Limpopo 2 of 13, Ogooué, Cunene and Rufiji 3 of 10. Scenario 050.`

## 99. 2026-11-23

your nile and niger calculations are wrong.  only count the on-screen printed hexes and the niger has 5 and the nile has 12.

`Outcome: only hexes on the board count toward a river's number: the White Nile has 12 of 35 and the Niger 5 of 6 as printed (a first count had added the manifest's off-board hexes, 25 and 23). Both are now short of their numbers, so the rule applies to them: the Benue beyond its printed end branches (scenarios 043 and 045 roll its two branches). drainage.ts, its test, scenario 050's popup texts, rules.md.`

## 100. 2026-11-23

when a river is known to flow out of the hex, it should be rendered on-screen, even if other details (cataracts, branches, etc) are not yet determined; don't animate a card draw until the last turn's hunt is dismissed; let's change the card draw animation... let's have the card deck be rotated by 90 degrees so that the card back is more complete, let's make the card animate unflipped to the player's turn record, and then animate a flip when the player taps on the card; show musket count on the trade screen so we know how many askari can be hired; was prompted to roll for cataracts in veldt when no river had been rolled for (BUG?)

`Outcome: (1) a river known to flow out of or into the hex being explored is drawn as soon as the step is held for dice, and each branch as it is found (scenario 050). (2) A card draw does not fly while the last turn's result (its hunt) still stands. (3) The deck lies a quarter turn round with the whole back in view; a card flies face down to its player's turn record, waits there, and turns over when tapped (scenario 049, rewritten). (4) The trade panel shows the spare muskets beside the gifts (scenario 019). (5) The cataract ask was not a bug: at c22r21 the Rufiji ran on from its printed end without a die, so nothing had announced the river; item 1 now shows it. The ask's wording is unchanged.`

## 101. 2026-11-24

can we skip animations during a reload operation?

`Outcome: a table loaded again shows the game as it stands: the direction dice rolled before the reload (terrain and river) are no longer played out one after another on the board, and no card flies. The page plays out only changes within the game it is already showing (table/+page.svelte). Scenario 045 reloads at its end and checks nothing is replayed.`

## 102. 2026-11-24

card animations need an update.  when flipping them over, place the front text on hidden side of the card so when it animates over you can read the text, and have the flipping card animate into the size and location of the final display.

`Outcome: a card tapped turns right over (700 ms): its hidden side carries the very panel that will show it (the donation, the hand dealt or the disaster card), so the words are read as it comes round, and while it turns the card travels from the turn record and grows into that panel's place and size, the panel taking over where the card ends. CardWaiting.svelte; scenario 049 holds the turn part-way with ?card-turn=hold:0.7 (step turning-over).`

## 103. 2026-11-24

the river orange does not flow through an unknown hex.  instead it travels through the two hexes south of that unknown hex

`Outcome: the Orange's printed course no longer crosses the blank hex c12r32: it runs c11r32, c11r33, c12r33, c13r32 through the two veldt hexes south of it (board.json). It is now printed with 13 hexes of its 14 (with the Vaal), so one hex beyond its end satisfies it; scenario 050, which showed the Drainage Basin Rule there, now shows it on the Rufiji at c22r20 from Kilwa (3 of 10).`

## 104. 2026-12-07

I just got stuck entering my name after tappng on a qr code; when reporting hunting results use "3: 12 food from the hunt, 3 from stores, 101 left"

`Outcome: (1) The QR codes on the table (at each free seat and in the options) were links, so a tap took the table itself to the phone's name page, where the name went nowhere because the table that would answer was the page just left. They are now pictures to scan: a tap does nothing (scenarios 002 and 035). (2) The hunt's answered line and the end of turn's summary read "Hunt [3] => 12 food from the hunt, 3 from stores, 101 left" ("Nothing from the hunt, …"), kept in the spec's form with the die pictured rather than "3:" (scenario 037; mealLine in rations.ts; sample-turn-text.md).`

## 105. 2026-12-07

for explorers in england, let' update the ux. at the start of the player's turn, show all of the donation cards being held as a single row of cards along with the total value in a cirle to the bottom right.  If they need to discard before they can draw, then prompt them to do so as a single tap operation before dealing another card face down... the face down card will flip up after about two seconds if the player hasn't tapped it yet.  If they don't need to discard, then proceed directly to dealing the card with a similar two second timeout before auto-flip. After the cards are exposed, then the player will have a "sail" or a "wait" icon at the bottom (wait is a single-click); if they click sail, then one or more destination names will appear (Capetown: Free; Durban: Free; Elsewhere: $500) and the player can click on any of those or on a map location to pick a destination.  After clicking elsewhere, they will also need to click on the map.... the map will maintain the free locations as well for completeness.  After the user clicks on the destination a "<player> sets sail for Durban" message will appear and then fade after two seconds.

`Outcome: the seat whose turn it is in Europe has a panel at its edge (EuropeTurn.svelte, turn/europe.ts): the hand in one row, its worth in a circle at the bottom right; over five cards, a tap on a card discards it; the turn's card flies from the deck and lies face down at the end of the row, turning up at a tap or after two seconds (hidden meanwhile at the rail, in the totals and in the turn's record); then the ship and the hourglass, the hourglass waiting at one tap. The ship lists "Zanzibar: Free", "Elsewhere: $500" (greyed when not afforded) and opens the map's chooser; a name or a port on the map books at once, and "… sets sail for …" stands two seconds at the edge (a seat with no name: "The explorer"). Not changed: the turn after booking is still ended by the rail's check mark, with the undo beside it. Scenarios 007, 008, 049 rewritten; 36 scenarios lost the confirm tap; G-213 lists the readings taken.`

## 106. 2026-12-07

after "explorer sets sail" the turn ends - skip the end turn button

`Outcome: a sailing ends the turn by itself. Once "… sets sail for …" has had its two seconds the table appends the turn's end; while it stands the rail shows no end-turn control, only the undo, and a passage taken back then leaves the turn to be played on. Under the same switch as the turn that ends itself out of moves (?auto-end, VITE_AUTO_END_TURN=false in the E2E build, so the other scenarios still end the turn at the rail); scenario 008 switches it on and lets the held telling pass with the sail-notice:next event (G-214).`

## 107. 2026-12-07

I'll add a number of directives, but please don't start on this until I ask you to.

`Outcome: noted; nothing started. Prompt 106 was finished and committed meanwhile; the directives wait for the word to begin.`

## 108. 2026-12-07

when the direction to copy terrain pops up, don't remove the player prompt while it resolves; when the random terrain is to be rolled, add a results table near the target hex listing the numbers 1-6 and the result. when the die is rolled, highlight the selected item and add new indicators if another terrain roll is needed (mountain jungle, for example)

`Outcome: held until prompt 111, then done. The dice panel is no longer faded while a direction is played out on the board; it stays to be read, clear of the hexes shown. When the terrain is rolled on the table, the table stands beside the hex explored (TerrainTable.svelte, map/terrain-table.ts): faces 1 to 6 and what each gives this hex ("Veldt (no desert next to jungle)"), "+ D6" on the faces that roll again; the die in, its row is marked and a second table opens for the mixture ("Jungle too?": 4 Jungle with mountain); the last die in, the tables stay a moment with the rows marked. Scenario 053; 045 updated (G-217).`

## 109. 2026-12-07

I found jungle swamp next to zanzibar so was turned back.  we should prompt for "in port: sail to europe or remain" using icons

`Outcome: held until prompt 111, then done. An outfitted expedition standing in port with no hex to step into is asked at its edge "In port:" with two icons, the ship (dismiss the expedition and sail to Europe) and the hourglass (remain: end the turn) (PortPrompt.svelte). Sailing home, from there or from the rail, is told as "… sets sail for Europe" and ends the turn like the sailing out. Scenario 052 (G-216).`

## 110. 2026-12-07

resolving an animal attack card (23) left the card obscuring the interface behind it.

`Outcome: held until prompt 111, then fixed. With physical dice the game stands at the card until the dice it asks for are in (the shots at the rhino), and the card stayed up over the dice asked for. Applied, the card now makes way for the ask. Scenario 051 (G-215).`

## 111. 2026-12-07

please fix all of these.

`Outcome: prompts 108, 109 and 110 done, a commit each: the disaster card makes way for its dice (scenario 051), the prompt in port (052), the ask kept during the direction and the terrain table beside the hex (053).`

## 112. 2026-12-07

use the second part of the terrain table for cataracts (similar to jungle in mountain)

`Outcome: done with prompt 113: the cataract's die opens a column of its own beside the hex, its six faces listed ("2 to 4 finds one in mountain": No cataract / Discovered a cataract!), the face thrown marked, like the jungle on the mountain. Scenario 053 (G-218).`

## 113. 2026-12-07

when rolling for cataract or mountain height, use a box similar to the random terrain box to describe the calculation, and after the roll happens leave the numbers and the calculation there for up to 4 seconds.  Likewise for rolling for natives, number of natives, approach and hostile.  actually, let's try to move lost and native encounter details into that panel as well.

`Outcome: the terrain table became a general box beside the hex (RollBox.svelte, dice/roll-box.ts): every ask of a step into a hex, and of a meeting with natives, opens a column there. One die lists its faces 1 to 6 with what each means (lost check, terrain table, mixture, cataract, do they attack); several dice say how they are reckoned (mountain's height, waterfall, any natives, warriors, are they hostile) and, thrown, show the dice and the reckoning. A column answered stays up to 4 seconds beside the next (the two last at most). Direction dice stay on the board, and the evening's hunt and sickness dice stay at the edge. The edge panel still reads the lines so far as before: the details are in the box as well, not moved out of the panel. Knob VITE_ROLL_BOX_MS (0 in the E2E build), ?roll-box=hold with the roll-box:next event. Scenario 053 rewritten (G-218).`

## 114. 2026-12-08

I like the square presenting the next roll's meaning as a UX primitive.  Let's do a few things to improve this. First, let's make the current ask's title slightly larger so it's more obvious what's going on;  Next, for rolls that result in another roll being needed: let's have the roll and result appear in the panel then slide to the side (further away from the actual hex area) leaving a blank swath of space in its place.  After about a second the blank swath will fade in with the next ask as the title of the previous ask fades slightly to show it's no longer active; Next, let's try to make all of the turn actions appear in this arrangement.

`Outcome: in three parts. (1) Every title in the box is larger, the ask in hand at full strength and nearest the hex. (2) Dice that lead to another ask are shown where the ask stood, then the column slides to the side away from the hex leaving its place blank, and about a second later the next ask fades in there while the title before it fades back (VITE_ROLL_BOX_SLIDE_MS, ?roll-box-slide=hold with roll-box-slide:next; scenario 054, G-219). (3) Read as every ask of dice in a turn: any ask thrown while the expedition is in a hex opens its column beside that hex, so also the hunt, the sick, a disaster card's dice, a fight (scenario 055, G-220). Direction dice stay on the board; the edge panel still asks and takes the dice; the parts of a turn that are not dice (step or end, In port, the approach, the camp) are not in the box.`

## 115. 2026-12-08

the "end game" should result in the initial screen without any players active or any hexes mapped.

`Outcome: "End this game", confirmed in the options, now ends the game and clears the table at once: no standings to tap past, every seat empty, no explorer, the board as printed. Before, it showed the standings and the table was cleared only by the button under them. A game that ends by its rules (the round limit) still shows its standings. Scenario 035 (G-221).`

## 116. 2026-12-08

new game left a card sitting in one of the positions.... when tapped it flipped and disappeared; the Orange river ends in the mountain hex west of lourenco Marques; terrain to copy should show up in a box; the "last event" box should remain in a dimmed state and only disappear when the next result takes its place; which way does the river flow should be in a box; target cells that are not valid results should show with a symbol through them;

`Outcome: six things. (1) A new game clears the cards of the old one from the table's screen (in flight, waiting face down, dealt into a row): scenario 056, G-223. (2) The Orange's printed course is one hex longer, to c17r31, the mountain hex west of Lourenço Marques; every screenshot regenerated (G-222). (3) and (5) The direction dice (the neighbour to copy, a river's direction) have their columns in the box, what lies each way; the box stands beyond the numbered hexes (G-224). (4) Read as the last answered column of the box: it is dimmed after four seconds and stays until the next result takes its place (G-225). (6) The ways that are no result are struck through in the column and their numbers on the board carry a red bar (scenarios 045, 050, 053).`

## 117. 2026-12-08

terrain in the new hex does not need a table of results - simply add text for "roll for direction to copy"; why would leaving a lake cause a river to appear in that direction?

`Outcome: the first half was withdrawn by prompt 118 before it was begun: the listing stays. The question answered: leaving the lake did not cause it. The ask was "Where does the river flow on?", asked only when a river flows into the new hex, here under the Drainage Basin Rule: a lake (or swamp) with a river known to flow in and none out, and one to six unexplored hexes beside it, sends its river on through whichever of them is mapped. The ask now says so: "the lake in direction 3 has a river in and none out, so it runs on through here; water or unexplored country that way, else roll again" (rivers.ts).`

## 118. 2026-12-08

actually, I'm okay with the terrain listing... please put it back

`Outcome: nothing to put back: the listing for the neighbour to copy had not been taken out, and stays as built for prompt 116.`

## 119. 2026-12-08

after the rhino is killed, we can stop rolling

`Outcome: the shooting at a disaster card's animals stops once the kills that matter are made: one for the rhino (each charge) and the single crocodile, four for the four crocodiles and the hippos, twelve for the baboons, as many raiders as there are animals to steal. No die is asked for, or thrown by the table, at an animal already dead; the log lists only the dice thrown. Scenario 051 (G-226).`

## 120. 2026-12-09

when dealing out cards, only the new card should be face down;  also for a card display let's move the white cash count to the far left and leave the sail and wait on the right; please add a warning if the player moves out of port without outfitting their expedition (as a popup with a cancel and proceed option); on the outfitting and caching dialogs don't show the water as regular cargo, but instead say something like 170/180 +2 <water icon>; the done outfitting icon should have a checkmark symbol so the players will know what it means; checking done should close the dialog instead of prompting for confirmation; there should be a way to return to the outfitting dialog while in port; please add a brief "how to approach" in the on-map box, along whith the full dialog by the player; the other steps of native encounter (are they hostile, do they attack, etc) should also show up on the on-screen box... for all of these we should remind the player of the size of the group

`Outcome: (1) Read as the deal that starts the game: a hand dealt turns over by itself as it lands, only the first turn's draw lies face down (scenario 059, G-227). (2) In the Europe panel the hand's worth is at the far left of the foot, sail and wait at the right. (3) A step out of port with nothing bought is asked about first, "Leave Mombasa with nothing?" with Cancel and Proceed (scenario 057, G-229). (4) The chart and the camp count the goods without the water, then "+N" and the water's mark; the camp has no water row unless there is water to pour or water lost (scenarios 009, 015, G-230). (5, 6) Done is the explorer with a tick and closes the chart at one tap. (7) An anchor at the rail opens the chart again while the expedition stands in port as bought (scenario 009, G-228). (8) The box beside the hex opens a meeting with natives with "How to approach?", the five policies in brief, the full list staying at the edge. (9) Every die of the meeting was already in the box; each now says "Tribe N: W warriors" under its title, and the policy panel makes way for the dice (scenario 058, G-231).`

## 121. 2026-12-09

The river I'm exploring ended too quickly - please check attached run to review the logs.

`Outcome: answered from the capture of game LIVBV, no change made. The Cunene (10 to drain) was carried into c8r24 under the Drainage Basin Rule (its first branch ended, the second came from direction 3), then c8r25 came up desert. A river crosses desert only to or from explored neighbours (rules, Mapping Rivers), no water lay beside c8r25, so there was nowhere for it to come from and it rose there whatever the die: "the Cunene drains 4 of 10 hexes, but there is nowhere for it to come from". The rules as recorded were followed; whether the Drainage Basin Rule should override the desert rule is left to the maintainer.`

## 122. 2026-12-09

please give the full text of the "desert rule" from the rulebook

`Outcome: quoted from the vendored rulebook (docs/rules-reference/source-of-the-nile-rules.md, Mapping Rivers, "Oasis Finding"): "Desert hexes only have rivers running through them to or from adjacent, previously-explored hexes." No change made.`

## 123. 2026-12-09

the second reading is correct... the river should continue (to an unexplored hex)

`Outcome: a river that reaches a desert hex from explored country now carries on into unexplored country as in any terrain, so the Drainage Basin Rule keeps it going there too; a river flowing into such a hex no longer makes it a salt lake. No river rises in desert, as before (a source is an oasis). rivers.ts; rules.md; G-232. The reading applies to steps taken from 2026-12-09 18:40 UTC on (`DESERT_RIVERS_FROM`): a game in play is replayed from its events, and replaying game LIVBV under the new reading alone sent its dice astray from round 21, so hexes mapped before keep the rivers they were given; the Cunene's end at c8r25 stands.`

## 124. 2026-12-09

end this game still isn't working

`Outcome: the game was ended while the hunt's die was asked for, and while a throw is awaited the game took nothing but the throw: the ending was refused without a word. "End this game" now works then too: the throw is abandoned and the table cleared (scenario 060, G-233). Endings refused before the fix stay refused when a game is replayed.`

## 125. 2026-12-11

After "any natives?" roll, leave the post-roll using the same layout as the pre-roll content.  tapping in the box for "how to approach" should select an option. "are they hostile" and "surprised" seem to change a lot as well, especially immediately after the roll happens. Village found should appear in the box (with release or keep as clickable options); cache interface should let you change the amount cached (up and down) before committing

`Outcome: (1, 3) Read as the box changing size as dice come in: every column now has one width and height, and a throw of several dice has its dice's places drawn before they are thrown, so the answer fills what was there (scenario 058, G-234). (2) The policies under "How to approach?" are tapped in the box; the list at the edge stays. (4) A village found has its column, "Village found" with the prisoners counted, release and keep to tap (scenario 018, G-235). (5) At the camp each kind of goods has the cache's count between − and +, and nothing is cached or taken back until the tick is tapped (scenario 023, G-236).`

## 126. 2026-12-11

no, dismissing men or eating animals should only happen on a confirm, not immediately.  So we need a confirm and a close.

`Outcome: nothing at the camp is done at a tap any more: men to dismiss (well and sick apart), animals to loose or eat and water to pour out each have a count between − and +, like the cache, with the expedition shown as it would be; the tick confirms everything set at once, and × closes the camp with nothing done (scenarios 023, 048, 015; G-236). Digging up an earlier cache still acts at its tap.`

## 127. 2026-12-15

remove the hunt results information at the end of the turn when the next disaster card is drawn.  make the drawn disaster cards self-reveal after five seconds.

`Outcome: (1) the hunt's column in the box beside the hex goes as the next disaster card leaves the deck, instead of staying dimmed through the next turn; the result at the edge keeps its five seconds. (2) Read as turning face up: a disaster card lying face down turns over by itself five seconds after it lands, or at a tap before; it then stays until applied (scenario 061, G-237, VITE_CARD_REVEAL_MS).`

## 128. 2026-12-15

allow the player to move the game results panel to other locations so they can see what's behind

`Outcome: read as the standings shown when a game ends: they are dragged aside by any part that is not a control, as the panels at the seats already are, and stay within the table (scenario 030, G-238). The box of dice results beside a hex still stands by its hex.`

## 129. 2026-12-15

I did mean the boxes near to the target hex.

`Outcome: the box beside the hex is dragged aside by any part that is not a choice, asking or answered, and stays there while it is about the same hex; a tap that does not drag it still goes through to the board (scenario 055, G-239). The standings at the game's end stay movable too.`

## 130. 2026-12-15

please push and commit and get everything up to date

`Outcome: the 34 commits waiting on main were pushed, the implementation plan was given its entry for prompts 127 to 129, and that and this log were committed and pushed after them.`
