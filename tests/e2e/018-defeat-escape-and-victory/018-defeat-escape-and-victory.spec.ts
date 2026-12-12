import { test, expect, type Page } from '@playwright/test';
import { TestStepHelper } from '../helpers/test-step-helper';
import { endTurnFromRail, remainAmongNatives } from '../helpers/turn';
import { withLogOpen } from '../helpers/log';
import { dicecamReads, dicecamSays, settled } from '../helpers/dicecam';

async function commission(page: Page, seat: string) {
  await page.getByTestId(`seat-join-${seat}`).click();
  await page.getByTestId(`commission-${seat}`).click();
  await expect(page.getByTestId(`explorer-token-${seat}`)).toBeVisible();
}
const state = (page: Page) => page.evaluate(() => window.__TABLETOP__!.getState());
const events = (page: Page) => page.evaluate(() => window.__TABLETOP__!.getEvents());
/** End the current seat's turn, discarding first if it is over the hand limit. */
async function passTurn(page: Page) {
  const s = await state(page);
  const seat = s.turn!.current;
  if (s.turn!.phase === 'discard') {
    const hand = s.explorers.find((e) => e.seat === seat)!.hand;
    await page.getByTestId(`card-${hand[0]}-${seat}`).click();
  }
  await endTurnFromRail(page, seat);
}
async function tap(page: Page, id: string, times: number) {
  for (let i = 0; i < times; i++) await page.getByTestId(id).click();
}
async function outfit(page: Page, seat: string, purchases: Record<string, number>) {
  await expect(page.getByTestId(`expedition-chart-${seat}`)).toBeVisible();
  for (const [item, n] of Object.entries(purchases)) await tap(page, `buy-${item}-${seat}`, n % 10);
  await page.getByTestId(`chart-step-10-${seat}`).click();
  for (const [item, n] of Object.entries(purchases)) await tap(page, `buy-${item}-${seat}`, Math.floor(n / 10));
  await page.getByTestId(`confirm-outfit-${seat}`).click();
  await expect(page.getByTestId(`chart-summary-${seat}`)).toBeVisible();
}

test.describe('018 - Defeat, escape and victory', () => {
  test('victory brings prisoners and a village to loot; a later defeat means captivity, and an escape roll sets the explorer free alone', async ({ page }, testInfo) => {
    const steps = new TestStepHelper(page, testInfo);
    steps.setMetadata(
      'Defeat, escape and victory',
      'After a victory the askaris take prisoners (their number less a die, at most the warriors left); two dice against prisoners plus policy find the village, and the player chooses at the edge: release the prisoners, or keep them as bearers and loot a die per warrior met. After a defeat one die decides the explorer\'s fate: killed, held prisoner, or an escape alone with what the Escape Survival table allows. A captive rolls again every turn at minus three until killed or free.'
    );

    // Seed 18 as in scenarios 016–017: bottom-1 holds a ticket to Mombasa; c24r12 holds 12 warriors. Combat dice:
    // reaction 6,6,6; strength 1; surprise 6,6; morale 2 (victory, 6 warriors left); prisoners 1 (5 − 1 = 4 taken);
    // village 3,4 (7 is within 4 + 3: found); the loot's twelve dice are rolled at the table (physical dice are turned
    // on for them, prompt 33): 1,2,3,4 from the dicecam, a 6 tossed in beside them (prompt 36), a tapped 5, and the rest
    // by the table from the combat stream's generator, 6,6,6,6,5,6 (10 rations, 2 gifts; the sixes yield nothing on the
    // veldt). Next
    // turn, ignoring the two warriors left: reaction 6,6,6; strength 2 (attack); surprise 1,1 (surprised); natives strike
    // 1 (two askaris fall); break check 3 (6 over 4: the askaris run); defeat die 2 (held prisoner). The turn after:
    // escape die 6 (3: alone).
    await page.goto('/table/?new=1&gameId=ABCDE&seed=18&dice=6,6,6,6,1,1,1,1,6,2,1&dice-natives=1,2,3,4,5&dice-hunting=1,1,1&dice-combat=6,6,6,1,6,6,2,1,3,4,6,6,6,2,1,1,1,3,2,6');
    await commission(page, 'bottom-1');
    await commission(page, 'top-1');
    await page.getByTestId('start-game').click();
    expect((await state(page)).turn!.current).toBe('bottom-1');
    await page.getByTestId('sail-bottom-1').click();
    await page.getByTestId('choose-port-mombasa').click();
    await passTurn(page);
    await passTurn(page); // round 2: bottom-1 lands at Mombasa and that turn is skipped
    await passTurn(page);
    await outfit(page, 'bottom-1', { askaris: 5, bearers: 6, food: 60 });
    await page.getByTestId('move-target-c24r12').click();
    await expect(page.getByTestId('policy-panel-bottom-1')).toBeVisible();
    await page.getByTestId('policy-3-bottom-1').click();

    await steps.step('village-found', {
      description: 'The show of force wins: six warriors fall to the volley and the rest are driven off. Four prisoners are taken and the village is found, so the panel at the edge asks whether to release them or keep them and loot, and the box beside the hex asks the same in brief, each choice there a control to tap',
      verifications: [
        { spec: 'The victory note reads four prisoners and the village found; the chart already counts the prisoners as bearers', check: async () => {
          await withLogOpen(page, 'bottom-1', async () => {
            await expect(page.getByTestId('victory-note-bottom-1').last()).toHaveText('prisoners: 5 askaris − 1 = 4, 4 taken; the prisoners carry as bearers; village 3 + 4 = 7, within 4 prisoners + policy 3 = 7: the village is found');
          });
          await expect(page.getByTestId('have-bearers-bottom-1')).toHaveAttribute('data-count', '10');
          await expect(page.getByTestId('spoils-prompt-bottom-1')).toBeVisible();
        } },
        { spec: 'The spoils panel offers release or keep and the turn cannot end yet', check: async () => {
          await expect(page.getByTestId('spoils-panel-bottom-1')).toHaveAttribute('data-prisoners', '4');
          await expect(page.getByTestId('spoils-release-bottom-1')).toBeVisible();
          await expect(page.getByTestId('spoils-keep-bottom-1')).toBeVisible();
          await expect(page.getByTestId('end-turn-bottom-1')).toHaveCount(0);
          const s = await state(page);
          expect(s.turn!.phase).toBe('spoils');
          expect(s.tribes[1]).toMatchObject({ warriors: 2, pending: { prisoners: 4, policy: 3, original: 12 } });
          expect(s.diagnostics).toEqual([]);
        } },
        { spec: 'The box beside the hex says "Village found" with the prisoners counted and the two choices to tap (prompt 125)', check: async () => {
          await expect(page.getByTestId('roll-box')).toHaveAttribute('data-hex', 'c24r12');
          const col = page.locator('[data-testid^="roll-box-col-"][data-ask="Village found"]');
          await expect(col).toHaveAttribute('data-choice', 'true');
          await expect(col).toHaveAttribute('data-live', 'true');
          await expect(col.locator('.group')).toHaveText('Tribe 1: 4 prisoners');
          await expect(col.locator('.pick')).toHaveText([/Release the prisoners/, /Keep them as bearers and loot/]);
        } }
      ]
    });

    // The loot is a die a warrior, twelve here: more than the tray holds, so with physical dice on the throw is
    // gathered over several throws (prompt 33).
    await page.getByTestId('options-se').click();
    await page.getByTestId('dice-mode-real').click();
    await expect(page.getByTestId('dice-mode-real')).toHaveAttribute('aria-checked', 'true');
    await page.getByTestId('options-close').click();
    await expect(page.getByTestId('dicecam-dock')).toHaveAttribute('data-status', 'active');
    // Kept, by a tap on the choice in the box (prompt 125).
    await page.locator('[data-testid^="roll-box-col-"][data-ask="Village found"] .pick').nth(1).click();
    await expect(page.getByTestId('dice-edge-bottom-1')).toBeVisible();

    await steps.step('loot-asked', {
      description: 'The prisoners are kept and the village is to be looted: twelve dice, one per warrior met, more than the tray holds, so the table asks for them as a throw gathered over several throws: none in yet, the dicecam watching for the first, the six faces to tap each die by hand, and a button for the table to roll the rest',
      verifications: [
        { spec: 'The ask is for twelve dice for the loot, in the rules\' words, with none in yet; the game is held at the choice', check: async () => {
          await expect(page.getByTestId('dice-ask-bottom-1')).toHaveText('Loot: 12D6, one per warrior; 1 to 4 that many rations, 5 a gift, 6 nothing');
          await expect(page.getByTestId('dice-gathered-bottom-1')).toHaveAttribute('data-have', '0');
          await expect(page.getByTestId('dice-gathered-bottom-1')).toHaveText('0 of 12 in');
          await expect(page.getByTestId('dicecam-status-bottom-1')).toHaveText('Watching the dicecam for a throw; 12 more dice wanted');
          await expect(page.getByTestId('dice-auto-bottom-1')).toBeVisible();
          await expect(page.getByTestId('dice-taps-bottom-1')).toHaveCount(0);
          const s = await state(page);
          expect(s.awaiting).toMatchObject({ seat: 'bottom-1', stream: 'combat', count: 12, have: [], rolled: [] });
          expect(s.awaiting!.event.type).toBe('natives/spoils');
          expect(s.turn!.phase).toBe('spoils');
        } }
      ]
    });

    // The engine's first reading of the run is the tray as found; then four dice are thrown and read twice over.
    await dicecamSays(page, settled('throw-0', []));
    await dicecamReads(page, 'throw-1', [1, 2, 3, 4]);
    await expect(page.getByTestId('dice-gathered-bottom-1')).toHaveAttribute('data-have', '4');
    // The same four still lie there: not a throw.
    await dicecamSays(page, settled('throw-2', [1, 2, 3, 4]));
    await expect(page.getByTestId('dice-prompt-bottom-1')).toHaveAttribute('data-stale', 'true');

    await steps.step('loot-part-thrown', {
      description: 'Four dice thrown and read are taken as part of the throw: the prompt shows the four in and eight more wanted, and the same four still lying in the tray are not read again',
      verifications: [
        { spec: 'Four of twelve are in, as a dice/rolled event of four values; the status line waits for the next throw', check: async () => {
          await expect(page.getByTestId('dice-gathered-bottom-1')).toHaveText('4 of 12 in');
          await expect(page.getByTestId('dicecam-status-bottom-1')).toHaveText('Waiting for a throw; 8 more dice wanted');
          const s = await state(page);
          expect(s.awaiting).toMatchObject({ seat: 'bottom-1', count: 12, have: [1, 2, 3, 4], rolled: [] });
          expect((await events(page)).filter((e) => e.type === 'dice/rolled').map((e) => e.payload)).toEqual([expect.objectContaining({ seat: 'bottom-1', values: [1, 2, 3, 4] })]);
          expect(s.diagnostics).toEqual([]);
        } }
      ]
    });

    // A fifth die is tossed in beside the four, which stay where they lie: the table judges each die on its own
    // (prompt 36), so the four resting are left out and the sixth face of the new die is the throw, a throw of one.
    await dicecamReads(page, 'throw-2', [1, 2, 3, 4, 6], 1);
    await expect(page.getByTestId('dice-gathered-bottom-1')).toHaveAttribute('data-have', '5');
    await dicecamSays(page, settled('throw-3', [1, 2, 3, 4, 6]));
    await expect(page.getByTestId('dice-prompt-bottom-1')).toHaveAttribute('data-stale', 'true');

    await steps.step('fifth-die-tossed-in', {
      description: 'A fifth die tossed in beside the four lying there is read as a throw of one: the four resting where they lay are left out, the new six goes in as the fifth die, five of twelve are in, and the five dice now lying in the tray are not read again',
      verifications: [
        { spec: 'Five of twelve are in, the fifth as a dice/rolled event of one value; the status line waits for the next throw', check: async () => {
          await expect(page.getByTestId('dice-gathered-bottom-1')).toHaveText('5 of 12 in');
          await expect(page.getByTestId('dicecam-status-bottom-1')).toHaveText('Waiting for a throw; 7 more dice wanted');
          const s = await state(page);
          expect(s.awaiting).toMatchObject({ seat: 'bottom-1', count: 12, have: [1, 2, 3, 4, 6], rolled: [] });
          expect((await events(page)).filter((e) => e.type === 'dice/rolled').map((e) => e.payload)).toEqual([expect.objectContaining({ seat: 'bottom-1', values: [1, 2, 3, 4] }), expect.objectContaining({ seat: 'bottom-1', values: [6] })]);
          expect(s.diagnostics).toEqual([]);
        } }
      ]
    });

    await page.getByTestId('die-face-5-bottom-1').click();
    await expect(page.getByTestId('dice-gathered-bottom-1')).toHaveAttribute('data-have', '6');
    await page.getByTestId('dice-auto-bottom-1').click();
    await expect(page.getByTestId('dice-edge-bottom-1')).toHaveCount(0);

    await steps.step('loot-explained', {
      description: 'The twelve dice are in: the ask stays at bottom-1\'s edge for a moment as the result (prompt 56), the loot\'s line with its twelve dice and the table that read them, before the table goes on',
      verifications: [
        { spec: 'The result panel is titled The natives, its segment, and holds the one line, the loot with the table it was read by', check: async () => {
          await expect(page.getByTestId('dice-result-bottom-1')).toBeVisible();
          await expect(page.getByTestId('dice-result-title-bottom-1')).toHaveText('The natives => The village looted for 10 rations, 2 gifts');
          await expect(page.getByTestId('dice-result-bottom-1')).toHaveAttribute('data-lines', '1');
          await expect(page.getByTestId('result-ask-loot-0-bottom-1-result')).toHaveText('=> 10 rations, 2 gifts');
        } }
      ]
    });
    await page.getByTestId('dice-result-ok-bottom-1').click();
    await expect(page.getByTestId('dice-result-bottom-1')).toHaveCount(0);

    await steps.step('looted', {
      description: 'A tapped five goes in at once as the sixth die, and "Roll the rest" has the table roll the other six: the village is looted, the twelve dice in the log, the first six as thrown, tossed in and tapped',
      verifications: [
        { spec: 'The loot note and its twelve dice show, the first six as rolled at the table; the chart counts the rations, the gifts and the ten bearers', check: async () => {
          await withLogOpen(page, 'bottom-1', async () => {
            await expect(page.getByTestId('ask-loot-0-bottom-1-result').last()).toHaveText('=> 10 rations, 2 gifts');
          });
          await expect(page.getByTestId('have-food-bottom-1')).toHaveAttribute('data-count', '70');
          await expect(page.getByTestId('have-gifts-bottom-1')).toHaveAttribute('data-count', '2');
          await expect(page.getByTestId('have-bearers-bottom-1')).toHaveAttribute('data-count', '10');
          await expect(page.getByTestId('spoils-panel-bottom-1')).toHaveCount(0);
          await expect(page.getByTestId('end-turn-bottom-1')).toBeVisible();
          const s = await state(page);
          const rolls = s.turn!.log.find((l) => l.kind === 'loot')!.rolls.map((r) => r.value);
          expect(rolls).toHaveLength(12);
          expect(rolls.slice(0, 6)).toEqual([1, 2, 3, 4, 6, 5]);
          expect(rolls).toEqual([1, 2, 3, 4, 6, 5, 6, 6, 6, 6, 5, 6]);
          expect(s.tribes[1].pending).toBeNull();
          expect(s.awaiting).toBeNull();
          expect(s.diagnostics).toEqual([]);
        } },
        { spec: 'The throw is four dice/rolled events: the four from the dicecam, the six tossed in, the tapped five, and the table\'s roll of the rest', check: async () => {
          expect((await events(page)).filter((e) => e.type === 'dice/rolled').map((e) => e.payload)).toEqual([expect.objectContaining({ seat: 'bottom-1', values: [1, 2, 3, 4] }), expect.objectContaining({ seat: 'bottom-1', values: [6] }), { seat: 'bottom-1', values: [5] }, { seat: 'bottom-1', auto: true }]);
        } }
      ]
    });

    // The rest of the scenario is scripted: physical dice off again.
    await page.getByTestId('options-se').click();
    await page.getByTestId('dice-mode-table').click();
    await expect(page.getByTestId('dice-mode-table')).toHaveAttribute('aria-checked', 'true');
    await page.getByTestId('options-close').click();

    await passTurn(page);
    await passTurn(page);
    await remainAmongNatives(page, 'bottom-1'); // the turn begins free to leave (prompt 77): the expedition remains
    await expect(page.getByTestId('policy-panel-bottom-1')).toBeVisible();
    await page.getByTestId('policy-4-bottom-1').click();

    await steps.step('captured', {
      description: 'Next turn the explorer ignores the two warriors left; they attack by surprise, two askaris fall and the rest break. The defeat die is a 2: the explorer is held prisoner and the expedition is lost',
      verifications: [
        { spec: 'The combat and defeat notes tell the rout and the capture; the token shows the captive mark', check: async () => {
          await withLogOpen(page, 'bottom-1', async () => {
            await expect(page.getByTestId('combat-note-bottom-1').last()).toHaveText("hostile; nerve 2 × 5 askaris ÷ policy 4 = 2, not more than 2 warriors: the natives attack; surprise 1 + 1 = 2, under policy 4: the expedition is surprised; the natives strike: 2 warriors ÷ 1 = 2 askaris fall; the askaris' nerve 3 × 2 fallen = 6, over the 5 that stood: the askaris break and run: defeat");
            await expect(page.getByTestId('defeat-note-bottom-1').last()).toHaveText('defeat 2: the explorer is held prisoner and the expedition is lost; an escape is rolled for each turn');
          });
          await expect(page.getByTestId('captive-bottom-1')).toBeVisible();
          await expect(page.getByTestId('chart-summary-bottom-1')).toHaveCount(0);
          await expect(page.locator('[data-testid^="move-target-"]')).toHaveCount(0);
          const s = await state(page);
          const e = s.explorers.find((x) => x.seat === 'bottom-1')!;
          expect(e.location).toMatchObject({ kind: 'captive', hex: 'c24r12', tribe: 1 });
          expect(e.chart).toBeNull();
          expect(s.tribes[1].attitude).toBe(-1);
          expect(s.diagnostics).toEqual([]);
        } }
      ]
    });

    await passTurn(page);
    await passTurn(page);

    await steps.step('escaped', {
      description: 'The captive\'s turn opens with the escape die: a 6 less three is a 3, so the explorer escapes alone, with nothing, and stands free in the hex again. The turn is his (prompt 78): he may walk away at once, or REMAIN and meet the tribe',
      verifications: [
        { spec: 'The captivity note reads the escape; the explorer is back on the hex with an empty chart', check: async () => {
          await expect(page.getByTestId('captivity-note-bottom-1')).toHaveText('escape 6 − 3 = 3: the explorer escapes alone');
          await expect(page.getByTestId('captive-bottom-1')).toHaveCount(0);
          await expect(page.getByTestId('board-token-bottom-1')).toHaveAttribute('data-hex', 'c24r12');
          const s = await state(page);
          const e = s.explorers.find((x) => x.seat === 'bottom-1')!;
          expect(e.location).toEqual({ kind: 'hex', hex: 'c24r12' });
          expect(e.chart).toMatchObject({ askaris: 0, bearers: 0, food: 0, muskets: 0 });
          expect(s.turn).toMatchObject({ current: 'bottom-1', round: 5, phase: 'act', policy: null, moved: false });
          expect(s.diagnostics).toEqual([]);
        } },
        { spec: 'No policy is asked: hexes are open to a step and the prompt offers REMAIN', check: async () => {
          await expect(page.getByTestId('policy-panel-bottom-1')).toHaveCount(0);
          expect(await page.locator('[data-testid^="move-target-"]').count()).toBeGreaterThan(0);
          await expect(page.getByTestId('move-prompt-text-bottom-1')).toHaveText('Natives here. Pick a hex to move into, or');
          await expect(page.getByTestId('move-prompt-end-bottom-1')).toHaveText('REMAIN');
        } }
      ]
    });

    steps.generateDocs();
  });
});
