# Development Environment

This document describes the environment a developer (or an AI coding agent) has when working on a project built from this template.

## Overview

- **Nix flake** (`flake.nix`) pins the toolchain so local machines, CI, and the agent runner match.
- **direnv** (`.envrc` containing `use flake`) activates the shell on entering the directory.
- **Bun** is the runtime, package manager, and script runner. `npm` and `yarn` are not used.
- **SvelteKit** with `@sveltejs/adapter-static` builds a static site of TypeScript, HTML, CSS, and JS for current Chrome.
- **Vite** is the dev server, pinned to port **3000** with `strictPort`. It applies CSS and component changes in place; a change it would reload the whole page for is held back instead (the `on-demand-reload` plugin in `vite.config.ts` turns Vite's `full-reload` into a prompt, `src/lib/dev/`), so a game in play on the dev server is never interrupted: the status line beside the north-west gear shows an update waiting with a Reload button (the hand page a small prompt), and `bun run diag:reload` reloads it from here. The same status line shows whether the capture server answers, the running build's short git id and its date. E2E scenarios run against the **production build** served by `vite preview` on port 4000, so on-demand compilation never reloads a page mid-scenario.
- **Vitest** runs unit tests; **Playwright** runs E2E scenarios against Chromium.
- **Husky** hooks run the verifier on every commit and push.

## The Nix flake

```nix
{
  description = "DiscoveryNile development environment";
  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    flake-utils.url = "github:numtide/flake-utils";
  };
  outputs = { nixpkgs, flake-utils, ... }:
    flake-utils.lib.eachDefaultSystem (system:
      let pkgs = import nixpkgs { inherit system; };
      in {
        devShells.default = pkgs.mkShell {
          packages = with pkgs; [ bun git ] ++ lib.optionals useFirebase [ jdk ];
          shellHook = ''
            export XDG_CACHE_HOME="$PWD/.cache"   # keeps Playwright/Firebase downloads stable across invocations
          '';
        };
      });
}
```

Add `jdk` only when the project uses the Firebase emulators. Add other tools here, never with a global install.

## Getting started

1. Install Nix and enable flakes (`experimental-features = nix-command flakes` in `~/.config/nix/nix.conf`).
2. Install direnv and hook it into your shell (`eval "$(direnv hook bash)"`).
3. In the project directory: `direnv allow`.
4. `bun install --frozen-lockfile`
5. `bunx playwright install --with-deps chromium`
6. `bun run dev` and open `http://localhost:3000`.

Without direnv: prefix commands with `nix develop --command`, or enter the shell with `nix develop`.

## Scripts

| Script | What it does |
|---|---|
| `bun run dev` | Vite dev server on port 3000 (`--strictPort`, fails rather than moving), pointed at the local relay, the diagnostics capture server and the hosted dicecam engine unless `VITE_RELAY_URL`, `VITE_DIAG_URL` or `VITE_DICECAM_URL` say otherwise |
| `bun run build` | Static production build into `build/` |
| `bun run preview` | Serve the production build on port 4000 |
| `bun run check` | `svelte-check` type and template checking |
| `bun run test:unit` | Vitest, all unit tests |
| `bun run test:unit:watch` | Vitest in watch mode |
| `bun run build:e2e` | Production build with the fixed E2E environment (`VITE_E2E`, git hash, relay URL) |
| `bun run test:e2e` | `build:e2e`, then all Playwright scenarios against the built client and the relay |
| `bun run test:e2e:only` | Scenarios without rebuilding (iterating on a spec) |
| `bun run test:e2e -- --grep 003` | One scenario by number |
| `bun run test:e2e:update` | Regenerate baselines. **Review every image before committing.** |
| `bun run test:e2e:ui` | Playwright UI mode |
| `bun run test:e2e:report` | Open the last HTML report |
| `bun run test:rules` | Firestore rules tests against the emulator (Firebase projects only) |
| `bun run emulators` | Start the Firebase emulators for manual testing (Firebase projects only) |
| `bun run relay` | Minimal WebSocket relay for phones on port 3001, speaking the ARViewer session protocol the hosted relay speaks |
| `bun run diag` | Diagnostics capture server on port 3002 (see [diagnostics.md](diagnostics.md)) |
| `bun run diag:context` | What the table saw and did in the latest captured session: the last lines worded, and the game as its stream reduces |
| `bun run diag:reload` | Reload every table playing the latest captured session, so the game replays from its events on the code as it now is |
| `bun run diag:dice` | The health of the dice in the latest captured session (`--all` every session): the throws consumed and every die that looks consumed twice (see [diagnostics.md](diagnostics.md)); exits 1 when a die was re-used |
| `bun run verify:change` | Everything the hooks and CI run. See below. |
| `bun run docs:mockups` | Retake the pictures of [screen-mockups.md](screen-mockups.md) (start and game screens at 17", 27" and 55") and rewrite that file. Run it when the screen layout changes; not part of the verifier. |

When the project uses Firebase, `test:e2e` and `test:rules` wrap their command in `firebase emulators:exec --project <project>-e2e --only auth,firestore "…"`.

## Ports

| Purpose | Port |
|---|---|
| Vite dev server | 3000 |
| Vite preview of the production build; E2E `baseURL` | 4000 |
| Relay (dev and E2E) | 3001 |
| Diagnostics capture server (dev only) | 3002 |
| Firestore emulator | 8186 |
| Auth emulator | 9200 |

`strictPort` is set everywhere so a busy port fails loudly instead of silently moving and breaking E2E.

## The verifier

`scripts/verify-change.sh` is the single entry point for "is this change acceptable". Hooks and CI call it; so should you before pushing.

```sh
#!/usr/bin/env bash
set -euo pipefail
if [[ -z "${IN_NIX_SHELL:-}" ]]; then
  exec nix develop --command bun run verify:change
fi
git diff --cached --check
git diff --check
bun run check
bun run test:unit
[[ -f firebase.json ]] && bun run test:rules
bun run test:e2e
bun run build
```

It re-executes itself inside the Nix shell if it is not already there. It runs the full E2E suite, not just the changed scenario, because a slice may change a baseline it did not intend to. When it passes with nothing unstaged or untracked it appends the index's tree hash (`git write-tree`) to `.git/verified-trees`: the record that this exact tree passed.

The hooks (PROMPTS.md, prompt 61) split the work so that a commit costs a minute and a push the full run once:

- `.husky/pre-commit` runs `scripts/verify-commit.sh`: the staged whitespace check, `bun run check`, the unit tests, the rules tests if any, and then only the scenarios with a staged file under `tests/e2e/NNN-*/` (none staged, none run). It does not build, and it does not record a verified tree.
- `.husky/pre-push` runs `scripts/verify-push.sh`: for each ref pushed it looks up the tip commit's tree; when every tip's tree is in `.git/verified-trees` it says so and skips, otherwise it runs `bun run verify:change`. A commit's tree is exactly what a full run verified, so an amend, a rebase or a batch of light commits whose tip was never fully run gets the full run at push. CI runs the full verifier on every push regardless.

So the cheap path is: `bun run verify:change` once with everything staged, then commit (a light run) and push (skipped). Several commits may be batched into one push at the cost of one full run. Do not bypass the hooks with `--no-verify`.

## Environment variables

| Variable | Purpose |
|---|---|
| `VITE_DEFAULT_BACKEND` | `local` (default) or `firebase` |
| `VITE_FIREBASE_*` | Public Firebase client configuration (six variables) |
| `VITE_USE_FIREBASE_EMULATORS` | `true` in E2E |
| `VITE_FIRESTORE_EMULATOR_HOST/PORT`, `VITE_FIREBASE_AUTH_EMULATOR_HOST/PORT` | Emulator addresses |
| `VITE_RELAY_URL` | WebSocket relay the table publishes to and phones join through: the local relay for dev and E2E, the hosted ARViewer relay (`wss://arviewer-relay.onrender.com/ws`) for the deployed table |
| `VITE_DICECAM_URL` | The dicecam engine the table loads as a worker for physical dice (see [dicecam.md](dicecam.md)): WebCamTool's hosted `dicecam/engine.js` for the deployed table and the dev server, `/dicecam-stub.worker.js` (a stand-in that the scenario speaks for) in E2E builds; unset, the table offers only the faces to tap |
| `VITE_AUTO_END_TURN` | `false` keeps the table from ending the turn of an expedition that is out of moves, or of an explorer who has just set sail (set in `build:e2e`; default on; `?auto-end=0\|1` overrides it) |
| `VITE_TERRAIN_REVEAL_MS` | How long each phase of the terrain's direction played out on the board stands (default 700; 0 in `build:e2e` plays nothing; `?terrain-reveal=<ms>\|hold` overrides it) |
| `VITE_CARD_FLIGHT_MS` | How long a card drawn flies from the deck to its player (default 900; 0 in `build:e2e`, where no card flies; `?card-flight=<ms>` overrides it and `?card-flight=hold:<t>` stops every card at moment t of its flight, as scenario 049 does) A card tapped turns over into its panel in 700 ms; `?card-turn=hold:<t>` stops it at moment t until a `card-turn:next` event on the window (scenario 049). |
| `VITE_CARD_REVEAL_MS` | How long a disaster card lies face down on its player's turn record before it turns over by itself (default 5000; nothing lies face down in `build:e2e`, where no card flies; `?card-reveal=<ms>` overrides it and `?card-reveal=hold` keeps it down until tapped or until a `card-reveal:next` event on the window, as scenarios 049 and 061 do) |
| `VITE_CARD_FLIP_MS` | How long a card dealt in Europe lies face down in its player's row before it turns up by itself (default 2000; 0 in `build:e2e`, where it is dealt face up; `?card-flip=<ms>` overrides it and `?card-flip=hold` keeps it down until tapped or until a `card-flip:next` event on the window stands in for the two seconds, as scenario 007 does) |
| `VITE_SAIL_NOTICE_MS` | How long "… sets sail for …" stands at the seat's edge after a passage is booked (default 2000; 0 in `build:e2e`, where it is not told; `?sail-notice=<ms>` overrides it and `?sail-notice=hold` keeps it up until the window event `sail-notice:next`, as scenario 008 does). When it has been told the turn ends by itself, unless `VITE_AUTO_END_TURN` is `false` |
| `VITE_ROLL_BOX_MS` | How long the last result in the box beside the hex is the news before it is dimmed; it then stays until the next result takes its place (default 4000; 0 in `build:e2e`, where a result goes at once; `?roll-box=<ms>` overrides it and `?roll-box=hold` keeps it undimmed; the window event `roll-box:next` lets it go, as scenario 053 does) |
| `VITE_ROLL_BOX_SLIDE_MS` | How long the place an answered column of the box slid out of stays blank before the next ask fades in there (default 1000; the answer is first shown in place for 0.7 of it; 0 in `build:e2e`: no sliding, the next ask is in at once; `?roll-box-slide=<ms>` overrides it and `?roll-box-slide=hold` holds each moment until the window event `roll-box-slide:next`, as scenario 054 does) |
| `VITE_FIRST_PLAYER_PAUSE_MS` | How long the decided roll for first player stands at the stations before play begins (default 3000; 0 in E2E builds, where scenarios 006 and 037 hold it with `?first-player-pause=hold` and begin play themselves) |
| `VITE_DIAG_URL` | Diagnostics capture server (dev builds only; `bun run dev` defaults it to `http://127.0.0.1:3002`) |
| `VITE_GIT_HASH` | Build marker shown in the UI footer; `e2e-test-commit` in scenarios |
| `PUBLIC_BASE_PATH` | `/<repo>` or `/<repo>/pr<N>` at deploy time |

Playwright's `webServer.env` sets all of these to fixed values so scenarios never depend on a developer's shell.

## Coding agent environment

The agent runner is prepared by `.github/workflows/agent-setup-steps.yml` (rename per agent; GitHub Copilot requires `copilot-setup-steps.yml` with a job of the same name). It installs Nix, direnv, Bun, dependencies, and Chromium so `bun run verify:change` works. See [ai-agent-workflow.md](ai-agent-workflow.md).

## Troubleshooting

| Symptom | Fix |
|---|---|
| direnv does not load | `direnv status`, then `direnv allow` |
| `bun: command not found` | You are outside the Nix shell: `nix develop` |
| Port 3000 in use | Stop the other process; do not change the port |
| Playwright cannot find Chromium | `bunx playwright install --with-deps chromium` inside the shell |
| Chromium: `error while loading shared libraries: libnspr4.so` (fresh Ubuntu/WSL) | The browser downloaded but its system libraries did not: `sudo bunx playwright install-deps chromium` once, then rerun |
| Screenshots differ from CI | See "Determinism" in [e2e-test-guidelines.md](e2e-test-guidelines.md); fonts and GPU flags are pinned, never loosen tolerance |
| The dicecam says "No camera" in a scenario | Chromium's fake camera plays `tests/e2e/fixtures/dicecam-tray.y4m` ([dicecam.md](dicecam.md)); the path given to `--use-file-for-fake-video-capture` must be absolute and plain (no `..`), or Chromium silently offers no device |
| Firebase emulator will not start | `jdk` must be in the flake; check ports 8186 and 9200 |
| On WSL2 the table reaches the dev server but not the relay or the capture server (status dot down, "Failed to fetch", phones cannot join) | Windows forwards only IPv4 sockets into WSL2; the relay and the capture server bind the IPv4 wildcard (`RELAY_HOST`, `DIAG_HOST`, default `0.0.0.0`). `ss -ltn -4` must list 3001 and 3002 |
