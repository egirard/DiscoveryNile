import { test, expect, type Page } from '@playwright/test';
import { TestStepHelper } from '../helpers/test-step-helper';
import { takeCards } from '../helpers/cards';
import { endTurnFromRail } from '../helpers/turn';

async function commission(page: Page, seat: string) {
  await page.getByTestId(`seat-join-${seat}`).click();
  await page.getByTestId(`commission-${seat}`).click();
  await expect(page.getByTestId(`explorer-token-${seat}`)).toBeVisible();
}
const state = (page: Page) => page.evaluate(() => window.__TABLETOP__!.getState());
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
/**
 * Answer bottom-1's asks until none is left and no plain result lingers: the face for each ask by its words (the lost
 * check a 6, the direction to copy a 5, what the jungle hides a 1, the natives a 6, the hunt a 1, anything else a 6),
 * Carry on past a result that holds the table. An explored hex's result (prompt 65) is left standing. Returns the asks answered.
 */
async function answerAsks(page: Page, answered: string[] = []) {
  for (let i = 0; i < 12; i++) {
    const ok = page.getByTestId('dice-result-ok-bottom-1');
    if (await ok.count()) { await ok.click(); continue; }
    const ask = page.getByTestId('dice-ask-bottom-1');
    if (!(await ask.count())) return answered;
    const text = (await ask.textContent()) ?? '';
    // By what the roll is for, the words before the hint: the hint names terrains and outcomes of its own (prompt 85).
    const what = text.split(';')[0];
    const face = /Lost/.test(what) ? 6 : /neighbour|again/.test(what) ? 5 : /Jungle|Terrain in the new hex: Roll a D6$/.test(what) ? 1 : /natives|warriors/.test(what) ? 6 : /Hunt/.test(what) ? 1 : 6;
    answered.push(`${text.split(';')[0]} -> ${face}`);
    await page.getByTestId(`die-face-${face}-bottom-1`).click();
    await expect(ask).not.toHaveText(text, { timeout: 5000 }).catch(() => {});
  }
  return answered;
}

// Two canoes paddled by fourteen bearers, seven a canoe, as in scenario 039: three points a turn, an unknown hex costing two.
const CANOES = { canoes: 2, bearers: 14, askaris: 4, food: 60, gifts: 20 };

/** Step the held reveal on to its next phase (`?terrain-reveal=hold`). */
const next = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event('terrain-reveal:next')));

/** Let the last result's column go (`?roll-box=hold`). */
const boxNext = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event('roll-box:next')));
const apart = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) => a.x >= b.x + b.width || a.x + a.width <= b.x || a.y >= b.y + b.height || a.y + a.height <= b.y;
const rowsOf = (page: Page, col: number) => page.locator(`[data-testid="roll-box-col-${col}"] li .what`).allTextContents().then((r) => r.map((t) => t.trim()));
test.describe('053 - The box beside the hex', () => {
  test('what each die of a step is for stands beside the hex: the lost check, the terrain table and its second die, the mountain\'s height, the cataract; the dice in, a column keeps them while the next opens; the ask at the edge stays while a direction is played out', async ({ page }, testInfo) => {
    const steps = new TestStepHelper(page, testInfo);
    steps.setMetadata(
      'The box beside the hex',
      'While a step into a hex is held for dice, what the die is for stands on the board beside that hex, turned to the player (prompts 108, 112 and 113). A single die opens a column of its faces, 1 to 6, with what each would mean: the lost check, the terrain table when both directions found nothing to copy (with the notes that apply here, and a mark on the faces that roll again), the second die of a mixture, the cataract. A throw of several dice says how they are reckoned: the mountain\'s height, the waterfall, the natives. The dice in, the column keeps them, the row thrown marked or the dice and their reckoning written out, until the next result takes its place (prompt 116: dimmed after four seconds at the table; here the scenario lets it go where a step shows an ask alone), while the next ask opens its column beside it. The direction dice have their columns too, what lies each way, the ways that are no result struck through and barred on the numbers the board lays around the hex; the box stands beyond those numbers. Meanwhile the ask at the player\'s edge is no longer faded away but stays to be read.'
    );

    // The setting of scenario 045 (seed 60, canoes up the Niger from Brass, physical dice): the blank hex c3r6 has blank
    // hexes in directions 1 and 2 and printed jungle in directions 3 to 6. The lost check a 6; the directions a 2 and a 1,
    // both empty; the table a 2, mountain, which rolls again; a 4, jungle on the mountain; its height 2, 3, 4; the
    // river\'s two branches; the cataract a 3.
    await page.goto('/table/?new=1&gameId=ABCDE&seed=60&dice=6,6,6,6,1,1,1,1&terrain-reveal=hold&roll-box=hold');
    await commission(page, 'bottom-1');
    await commission(page, 'top-1');
    await page.getByTestId('start-game').click();
    await takeCards(page);
    await page.getByTestId('sail-bottom-1').click();
    await page.getByTestId('choose-port-brass').click();
    await passTurn(page);
    await passTurn(page);
    await passTurn(page);
    await expect(page.getByTestId('board-token-bottom-1')).toHaveAttribute('data-hex', 'c2r8');
    await outfit(page, 'bottom-1', CANOES);
    await page.getByTestId('move-target-c2r7').click();
    await page.getByTestId('move-target-c2r6').click();
    await expect(page.getByTestId('board-token-bottom-1')).toHaveAttribute('data-hex', 'c2r6');
    await page.getByTestId('options-se').click();
    await page.getByTestId('dice-mode-real').click();
    await page.getByTestId('options-close').click();
    await passTurn(page);
    expect(await answerAsks(page)).toEqual(['Hunt: Roll a D6 -> 1']);
    await passTurn(page);
    expect((await state(page)).turn).toMatchObject({ current: 'bottom-1', round: 4, phase: 'act' });
    await page.getByTestId('move-target-c3r6').click();
    await expect(page.getByTestId('dice-ask-bottom-1')).toContainText('Lost? Roll a D6');
    await expect(page.getByTestId('roll-box')).toBeVisible();

    await steps.step('lost-check', {
      description: 'The step into c3r6 asks first whether the expedition is lost. The box stands beside the hex with the ask, what finds the way, and the six faces: only a 1 is lost, going upstream',
      verifications: [
        { spec: 'The box is beside c3r6 for the seat that throws, with one column, the lost check, none of its faces marked', check: async () => {
          const box = page.getByTestId('roll-box');
          await expect(box).toHaveAttribute('data-hex', 'c3r6');
          await expect(box).toHaveAttribute('data-seat', 'bottom-1');
          await expect(box).toHaveAttribute('data-columns', '1');
          await expect(page.getByTestId('roll-box-heading-0')).toHaveText('Lost? Roll a D6');
          await expect(page.getByTestId('roll-box-hint-0')).toHaveText('2+ finds the way (−1 for following the river upstream)');
          expect(await rowsOf(page, 0)).toEqual(['Lost!', 'Not lost', 'Not lost', 'Not lost', 'Not lost', 'Not lost']);
          await expect(page.locator('[data-testid^="roll-row-0-"][data-chosen="true"]')).toHaveCount(0);
        } },
        { spec: 'It stands near its hex, inside the screen, and the ask at the edge is clear of both', check: async () => {
          const box = (await page.getByTestId('roll-box').boundingBox())!;
          const hex = (await page.getByTestId('hex-c3r6').boundingBox())!;
          const gap = Math.max(hex.x - (box.x + box.width), box.x - (hex.x + hex.width));
          expect(gap).toBeGreaterThanOrEqual(0);
          expect(gap).toBeLessThan(hex.width * 1.5);
          expect(box.x).toBeGreaterThanOrEqual(0);
          expect(box.y).toBeGreaterThanOrEqual(0);
          const panel = (await page.getByTestId('dice-edge-bottom-1').boundingBox())!;
          expect(apart(box, panel)).toBe(true);
          expect(apart(hex, panel)).toBe(true);
        } }
      ]
    });

    await page.getByTestId('die-face-6-bottom-1').click();
    await expect(page.getByTestId('dice-ask-bottom-1')).toContainText('for the neighbour to copy');
    await expect(page.getByTestId('directions-around')).toBeVisible();
    // A direction is asked for: the board numbers the hexes around, and the die has its column too (prompt 116),
    // beside the lost check's, which stays until the next result takes its place.
    await expect(page.getByTestId('roll-box')).toHaveAttribute('data-columns', '2');
    await expect(page.getByTestId('roll-box-col-0')).toHaveAttribute('data-rolled', '6');
    await expect(page.getByTestId('roll-box-heading-1')).toHaveText('Terrain in the new hex: Roll a D6 for the neighbour to copy');

    await page.getByTestId('die-face-2-bottom-1').click();
    await expect(page.getByTestId('compass-2')).toHaveAttribute('data-rolled', 'true');

    await steps.step('ask-stays', {
      description: 'The direction die is a 2 and the board plays it out, held here at its first moment. The ask at the edge, already for the next die, stays to be read: it is not faded, and it lies clear of the numbers around the hex',
      verifications: [
        { spec: 'The dice panel is not faded while the direction is played out, and its ask can be read', check: async () => {
          await expect(page.getByTestId('dice-edge-bottom-1')).toHaveAttribute('data-faded', 'false');
          await expect(page.getByTestId('dice-edge-bottom-1')).toHaveCSS('opacity', '1');
          await expect(page.getByTestId('dice-ask-bottom-1')).toContainText('Roll a D6 again');
        } },
        { spec: 'The panel does not lie over the hex explored or the numbered hexes around it', check: async () => {
          const panel = (await page.getByTestId('dice-edge-bottom-1').boundingBox())!;
          for (const id of ['hex-c3r6', 'around-1', 'around-2', 'around-3', 'around-4', 'around-5', 'around-6']) {
            const box = (await page.getByTestId(id).boundingBox())!;
            const apart = box.x >= panel.x + panel.width || box.x + box.width <= panel.x || box.y >= panel.y + panel.height || box.y + box.height <= panel.y;
            expect(apart, `${id} is clear of the panel`).toBe(true);
          }
        } }
      ]
    });

    await next(page);
    await next(page);
    await next(page);
    await expect(page.getByTestId('terrain-reveal')).toHaveCount(0);
    await page.getByTestId('die-face-1-bottom-1').click();
    await expect(page.getByTestId('compass-1')).toHaveAttribute('data-rolled', 'true');
    await next(page);
    await next(page);
    await next(page);
    await expect(page.getByTestId('roll-box-heading-1')).toHaveText('Terrain in the new hex: Roll a D6');
    await expect(page.getByTestId('roll-box-col-0')).toHaveAttribute('data-rolled', '2,1'); // the last result: both directions, told as one, were empty
    await expect(page.getByTestId('roll-row-0-1')).toHaveAttribute('data-chosen', 'true');
    await boxNext(page); // let go by the scenario, to show the table alone
    await expect(page.getByTestId('roll-box')).toHaveAttribute('data-columns', '1');

    await steps.step('table', {
      description: 'Direction 1 is empty too, so the terrain is rolled on the table, and the table is the box\'s column: six faces and what each gives this hex. Jungle lies next to it, so a 1 gives veldt, not desert; mountain, swamp and jungle are marked as rolling again',
      verifications: [
        { spec: 'One column, the terrain table, no face marked', check: async () => {
          await expect(page.getByTestId('roll-box')).toHaveAttribute('data-columns', '1');
          await expect(page.getByTestId('roll-box-heading-0')).toHaveText('Terrain in the new hex: Roll a D6');
          await expect(page.getByTestId('roll-box-col-0')).toHaveAttribute('data-live', 'true');
          await expect(page.locator('[data-testid^="roll-row-0-"][data-chosen="true"]')).toHaveCount(0);
        } },
        { spec: 'Its rows read 1 to 6: veldt (no desert next to jungle), mountain, swamp, jungle, veldt, lake', check: async () => {
          expect(await rowsOf(page, 0)).toEqual(['Veldt (no desert next to jungle)', 'Mountain', 'Swamp', 'Jungle', 'Veldt', 'Lake']);
          for (const face of [2, 3, 4]) await expect(page.getByTestId(`roll-row-again-0-${face}`)).toBeVisible();
          for (const face of [1, 5, 6]) await expect(page.getByTestId(`roll-row-again-0-${face}`)).toHaveCount(0);
        } },
        { spec: 'The ask at the edge is clear of the box and of the hex', check: async () => {
          const panel = (await page.getByTestId('dice-edge-bottom-1').boundingBox())!;
          expect(apart((await page.getByTestId('roll-box').boundingBox())!, panel)).toBe(true);
          expect(apart((await page.getByTestId('hex-c3r6').boundingBox())!, panel)).toBe(true);
          await expect(page.getByTestId('dice-ask-bottom-1')).toContainText('Terrain in the new hex: Roll a D6');
        } }
      ]
    });

    await page.getByTestId('die-face-2-bottom-1').click();
    await expect(page.getByTestId('roll-box-col-1')).toBeVisible();

    await steps.step('rolls-again', {
      description: 'The die is a 2: the mountain\'s row is marked and the others stand back. A mountain rolls again for jungle, so a second column opens beside the table: a 4 puts jungle on the mountain, anything else leaves it alone',
      verifications: [
        { spec: 'Row 2 of the table is the one marked', check: async () => {
          await expect(page.getByTestId('roll-box-col-0')).toHaveAttribute('data-rolled', '2');
          await expect(page.getByTestId('roll-row-0-2')).toHaveAttribute('data-chosen', 'true');
          await expect(page.locator('[data-testid^="roll-row-0-"][data-chosen="true"]')).toHaveCount(1);
          await expect(page.getByTestId('roll-row-0-5')).toHaveCSS('opacity', '0.45');
        } },
        { spec: 'The second column asks "Jungle too?" and reads mountain alone on every face but 4, mountain with jungle', check: async () => {
          await expect(page.getByTestId('roll-box-heading-1')).toHaveText('Jungle too? Roll a D6');
          await expect(page.getByTestId('roll-box-hint-1')).toHaveText('4 adds jungle to the mountain');
          expect(await rowsOf(page, 1)).toEqual(['Mountain alone', 'Mountain alone', 'Mountain alone', 'Mountain with jungle', 'Mountain alone', 'Mountain alone']);
          await expect(page.getByTestId('roll-box-col-1')).toHaveAttribute('data-live', 'true');
        } }
      ]
    });

    await page.getByTestId('die-face-4-bottom-1').click();
    await expect(page.getByTestId('roll-row-0-4')).toHaveAttribute('data-chosen', 'true');

    await steps.step('height-asked', {
      description: 'The second die is a 4: jungle with mountain. Its column takes the table\'s place as the last result, its row marked, and a mountain has a height, three dice multiplied: the new column says how they are reckoned and what is recorded',
      verifications: [
        { spec: 'The last result, the second die, keeps its mark beside the column that describes the height\'s throw; the table before it has gone', check: async () => {
          await expect(page.getByTestId('roll-box')).toHaveAttribute('data-columns', '2');
          await expect(page.getByTestId('roll-box-heading-0')).toHaveText('Jungle too? Roll a D6');
          await expect(page.getByTestId('roll-box-col-0')).toHaveAttribute('data-rolled', '4');
          await expect(page.getByTestId('roll-box-heading-1')).toHaveText("3D6 multiplied, plus 100, gives the mountain's height in hundreds of feet");
          await expect(page.getByTestId('roll-box-hint-1')).toHaveText('over 15,000 ft is recorded');
          await expect(page.locator('[data-testid="roll-box-col-1"] li')).toHaveCount(0);
        } }
      ]
    });

    for (const face of [2, 3, 4]) await page.getByTestId(`die-face-${face}-bottom-1`).click();
    await expect(page.getByTestId('dice-ask-bottom-1')).toContainText('Where does the river come from?');
    await expect(page.getByTestId('roll-box-col-1')).toBeVisible();

    await steps.step('height-and-river', {
      description: 'The height\'s dice were a 2, a 3 and a 4: its column keeps them with the reckoning, 12,400 ft, not recorded. The river is next, and where it comes from is a direction die: its column lists what lies each way, the ways that are no result struck through, and the same ways are barred on the numbers around the hex',
      verifications: [
        { spec: 'The height\'s column shows the three dice and what they came to', check: async () => {
          await expect(page.getByTestId('roll-box-col-0')).toHaveAttribute('data-rolled', '2,3,4');
          await expect(page.locator('[data-testid="roll-box-dice-0"] .face')).toHaveText(['2', '3', '4']);
          await expect(page.getByTestId('roll-box-result-0')).toHaveText('2 × 3 × 4 + 100 = 124 => 12,400 ft: not recorded (15,000 or under)');
        } },
        { spec: 'The river\'s direction has its column of six ways, and the ways that are no result are the ones barred on the board', check: async () => {
          await expect(page.getByTestId('roll-box-heading-1')).toContainText('Where does the river come from? Roll a D6');
          await expect(page.locator('[data-testid="roll-box-col-1"] li')).toHaveCount(6);
          const invalid = await page.locator('[data-testid^="roll-row-1-"][data-invalid="true"]').evaluateAll((rows) => rows.map((r) => r.getAttribute('data-testid')!.split('-').pop()));
          const barred = await page.locator('[data-testid^="around-"][data-valid="false"]').evaluateAll((ways) => ways.map((w) => w.getAttribute('data-direction')));
          expect(invalid.length).toBeGreaterThan(0);
          expect(barred).toEqual(invalid);
        } }
      ]
    });

    // The river\'s two branches are direction dice, numbered and played out on the board (each a 2 here).
    for (let i = 0; i < 2; i++) {
      await expect(page.getByTestId('dice-ask-bottom-1')).toContainText('Where does the river come from?');
      await page.getByTestId('die-face-2-bottom-1').click();
      await next(page);
      await next(page);
      await next(page);
    }
    await expect(page.getByTestId('dice-ask-bottom-1')).toContainText('Any cataract? Roll a D6');
    await expect(page.getByTestId('roll-box-heading-1')).toHaveText('Any cataract? Roll a D6');

    await steps.step('cataract-asked', {
      description: 'The river found, the cataract is asked for in a column of its own, like the jungle on the mountain: in mountain a 2, 3 or 4 finds one. The last result, the river\'s second branch, stays beside it',
      verifications: [
        { spec: 'The cataract\'s column lists its six faces beside the last direction thrown', check: async () => {
          await expect(page.getByTestId('roll-box-col-0')).toHaveAttribute('data-rolled', '2');
          await expect(page.getByTestId('roll-box-hint-1')).toHaveText('2 to 4 finds one in mountain');
          expect(await rowsOf(page, 1)).toEqual(['No cataract', 'Discovered a cataract!', 'Discovered a cataract!', 'Discovered a cataract!', 'No cataract', 'No cataract']);
        } }
      ]
    });

    await page.getByTestId('die-face-3-bottom-1').click();
    await expect(page.getByTestId('roll-row-0-3')).toHaveAttribute('data-chosen', 'true');

    await steps.step('cataract', {
      description: 'The die is a 3: a cataract, its row marked. Its fall is four dice multiplied, described in the next column',
      verifications: [
        { spec: 'The cataract\'s row is marked and the waterfall\'s throw is described beside it', check: async () => {
          await expect(page.getByTestId('roll-box')).toHaveAttribute('data-columns', '2');
          await expect(page.getByTestId('roll-box-col-0')).toHaveAttribute('data-rolled', '3');
          await expect(page.getByTestId('roll-box-heading-1')).toHaveText("4D6 multiplied gives the waterfall's height in feet");
          await expect(page.getByTestId('roll-box-hint-1')).toHaveText('400 ft or more is recorded');
        } }
      ]
    });

    await boxNext(page);

    await steps.step('time-up', {
      description: 'Let go by the scenario (at the table the last result stays, dimmed, until the next takes its place), only the ask now standing has its column',
      verifications: [
        { spec: 'One column is left, the waterfall\'s; the terrain\'s line tells jungle with mountain from the two dice thrown on the tables', check: async () => {
          await expect(page.getByTestId('roll-box')).toHaveAttribute('data-columns', '1');
          await expect(page.getByTestId('roll-box-heading-0')).toHaveText("4D6 multiplied gives the waterfall's height in feet");
          const s = await state(page);
          const line = (s.awaiting?.sofar ?? []).find((r) => r.kind === 'terrain' && r.hex === 'c3r6')!;
          expect(line.outcome).toMatch(/^mapped jungle mountain:/);
          expect(line.rolls.filter((r) => r.label === 'random terrain' || r.label === 'jungle composite').map((r) => r.value)).toEqual([2, 4]);
          expect(s.diagnostics).toEqual([]);
        } }
      ]
    });

    // The waterfall's four dice, and whatever the hex asks before the natives: thrown as twos, each direction played out.
    for (let i = 0; i < 8; i++) {
      const text = (await page.getByTestId('dice-ask-bottom-1').textContent()) ?? '';
      if (text.includes('Any natives?')) break;
      const count = (await state(page)).awaiting!.count;
      for (let n = 0; n < count; n++) await page.getByTestId('die-face-2-bottom-1').click();
      await next(page);
      await next(page);
      await next(page);
      await expect(page.getByTestId('dice-ask-bottom-1')).not.toHaveText(text);
    }
    await boxNext(page);
    await expect(page.getByTestId('roll-box-heading-0')).toHaveText('Any natives? Roll 2D6');
    await page.getByTestId('die-face-1-bottom-1').click();
    await page.getByTestId('die-face-2-bottom-1').click();
    await expect(page.getByTestId('roll-box-col-1')).toBeVisible();

    await steps.step('natives', {
      description: 'Two dice ask whether natives live here: a 1 and a 2 make 3, and in jungle with mountain on a river 2 to 7 finds them. The column keeps the dice and the sum, and the next describes how the warriors are counted',
      verifications: [
        { spec: 'The natives\' column shows its two dice and what they came to; the warriors\' column says how three dice are reckoned', check: async () => {
          await expect(page.getByTestId('roll-box-col-0')).toHaveAttribute('data-rolled', '1,2');
          await expect(page.getByTestId('roll-box-hint-0')).toHaveText('2 to 7 finds them in jungle with mountain on a river');
          await expect(page.getByTestId('roll-box-result-0')).toHaveText('3 => Natives found');
          await expect(page.getByTestId('roll-box-heading-1')).toHaveText('3D6 multiplied gives the number of warriors');
          await expect(page.getByTestId('roll-box-hint-1')).toContainText('the highest die is capped at');
        } }
      ]
    });

    for (const face of [1, 2, 3]) await page.getByTestId(`die-face-${face}-bottom-1`).click();
    await boxNext(page);
    await answerAsks(page);
    await expect(page.getByTestId('policy-panel-bottom-1')).toBeVisible();
    await boxNext(page);
    // The step's columns let go, the box asks how to approach the tribe (prompt 120, scenario 058).
    await expect(page.getByTestId('roll-box-heading-0')).toHaveText('How to approach?');
    await page.getByTestId('policy-5-bottom-1').click();
    await expect(page.getByTestId('dice-ask-bottom-1')).toContainText('Are they hostile?');
    await boxNext(page); // the policy's column is let go

    await steps.step('hostile', {
      description: 'The tribe is met with a friendly approach, and three dice ask whether they are hostile: the box stands beside the hex where they are met, with the number to roll and what moves it',
      verifications: [
        { spec: 'The box is beside the expedition\'s hex with the ask and its reckoning, for a meeting as for a step', check: async () => {
          const s = await state(page);
          expect(s.awaiting!.event.type).toBe('natives/policy');
          const at = s.explorers.find((e) => e.seat === 'bottom-1')!.location as { hex: string };
          await expect(page.getByTestId('roll-box')).toHaveAttribute('data-hex', at.hex);
          await expect(page.getByTestId('roll-box-heading-0')).toHaveText('Are they hostile? Roll 3D6');
          await expect(page.getByTestId('roll-box-hint-0')).toContainText('or less and they are not');
          expect(s.diagnostics).toEqual([]);
        } }
      ]
    });

    steps.generateDocs();
  });
});
