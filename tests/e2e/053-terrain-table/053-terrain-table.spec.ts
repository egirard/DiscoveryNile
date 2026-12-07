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
  await page.getByTestId(`confirm-outfit-yes-${seat}`).click();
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

test.describe('053 - The terrain table on the board', () => {
  test('the ask stays to be read while a direction is played out; the random terrain table stands beside the hex with its six faces, the face thrown is marked, and a terrain that rolls again opens a second table', async ({ page }, testInfo) => {
    const steps = new TestStepHelper(page, testInfo);
    steps.setMetadata(
      'The terrain table on the board',
      'When both directions rolled for a blank hex find nothing to copy, its terrain is rolled on a table (rules §7.3). The table now stands on the board beside the hex being explored (prompt 108): the faces 1 to 6 and what each gives this hex, with the notes that apply here (no desert next to jungle) and a mark on the faces that roll again. The die thrown, its row is marked and the others stand back; a mountain or a swamp rolls again for jungle, jungle for what it hides, and a second table opens beside the first for that die. The last die in, the table stays a moment with what was thrown marked. And while a direction die is played out on the board, the ask at the player\'s edge is no longer faded away: it stays to be read, clear of the hexes being shown.'
    );

    // The setting of scenario 045 (seed 60, canoes up the Niger from Brass, physical dice): the blank hex c3r6 has blank
    // hexes in directions 1 and 2 and printed jungle in directions 3 to 6. The lost check a 6; the directions a 2 and a 1,
    // both empty; then the table: a 2, mountain, which rolls again; a 4, jungle on the mountain.
    await page.goto('/table/?new=1&gameId=ABCDE&seed=60&dice=6,6,6,6,1,1,1,1&terrain-reveal=hold');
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
    await page.getByTestId('die-face-6-bottom-1').click();
    await expect(page.getByTestId('dice-ask-bottom-1')).toContainText('for the neighbour to copy');
    await expect(page.getByTestId('terrain-table')).toHaveCount(0); // a direction is asked for, not the table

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
    await expect(page.getByTestId('terrain-table')).toHaveCount(0); // not while the second direction is still shown
    await next(page);
    await next(page);
    await next(page);
    await expect(page.getByTestId('terrain-table')).toBeVisible();

    await steps.step('table', {
      description: 'Direction 1 is empty too, so the terrain is rolled on the table, and the table stands beside c3r6: six faces and what each gives this hex. Jungle lies next to it, so a 1 gives veldt, not desert; mountain, swamp and jungle are marked as rolling again',
      verifications: [
        { spec: 'The table is for c3r6 and the seat that throws, with no face marked yet', check: async () => {
          const table = page.getByTestId('terrain-table');
          await expect(table).toHaveAttribute('data-hex', 'c3r6');
          await expect(table).toHaveAttribute('data-seat', 'bottom-1');
          await expect(table).toHaveAttribute('data-rolled', '');
          await expect(table).toHaveAttribute('data-live', 'true');
          await expect(page.locator('[data-testid^="terrain-row-"][data-chosen="true"]')).toHaveCount(0);
          await expect(page.getByTestId('terrain-table-mixed')).toHaveCount(0);
        } },
        { spec: 'Its rows read 1 to 6: veldt (no desert next to jungle), mountain, swamp, jungle, veldt, lake', check: async () => {
          const rows = await page.locator('[data-testid="terrain-table-first"] li .what').allTextContents();
          expect(rows.map((r) => r.trim())).toEqual(['Veldt (no desert next to jungle)', 'Mountain', 'Swamp', 'Jungle', 'Veldt', 'Lake']);
          for (const face of [2, 3, 4]) await expect(page.getByTestId(`terrain-row-again-${face}`)).toBeVisible();
          for (const face of [1, 5, 6]) await expect(page.getByTestId(`terrain-row-again-${face}`)).toHaveCount(0);
        } },
        { spec: 'It stands near its hex, inside the screen, and the ask at the edge is clear of both the table and the hex', check: async () => {
          const table = (await page.getByTestId('terrain-table').boundingBox())!;
          const hex = (await page.getByTestId('hex-c3r6').boundingBox())!;
          const gap = Math.max(hex.x - (table.x + table.width), table.x - (hex.x + hex.width));
          expect(gap).toBeGreaterThanOrEqual(0);
          expect(gap).toBeLessThan(hex.width * 1.5);
          expect(table.x).toBeGreaterThanOrEqual(0);
          expect(table.y).toBeGreaterThanOrEqual(0);
          const panel = (await page.getByTestId('dice-edge-bottom-1').boundingBox())!;
          for (const box of [table, hex]) {
            const apart = box.x >= panel.x + panel.width || box.x + box.width <= panel.x || box.y >= panel.y + panel.height || box.y + box.height <= panel.y;
            expect(apart).toBe(true);
          }
          await expect(page.getByTestId('dice-ask-bottom-1')).toContainText('Terrain in the new hex: Roll a D6');
        } }
      ]
    });

    await page.getByTestId('die-face-2-bottom-1').click();
    await expect(page.getByTestId('terrain-table-mixed')).toBeVisible();

    await steps.step('rolls-again', {
      description: 'The die is a 2: the mountain\'s row is marked and the others stand back. A mountain rolls again for jungle, so a second table opens beside the first: a 4 puts jungle on the mountain, anything else leaves it bare',
      verifications: [
        { spec: 'Row 2 is the one marked, and the table still waits for a die', check: async () => {
          await expect(page.getByTestId('terrain-table')).toHaveAttribute('data-rolled', '2');
          await expect(page.getByTestId('terrain-table')).toHaveAttribute('data-live', 'true');
          await expect(page.getByTestId('terrain-row-2')).toHaveAttribute('data-chosen', 'true');
          await expect(page.locator('[data-testid^="terrain-row-"][data-chosen="true"]')).toHaveCount(1);
          await expect(page.getByTestId('terrain-row-5')).toHaveCSS('opacity', '0.45');
        } },
        { spec: 'The second table asks "Jungle too?" and reads mountain on every face but 4, mountain with jungle', check: async () => {
          await expect(page.locator('[data-testid="terrain-table-mixed"] .heading')).toHaveText('Jungle too? Roll a D6');
          const rows = await page.locator('[data-testid="terrain-table-mixed"] li .what').allTextContents();
          expect(rows).toEqual(['Mountain', 'Mountain', 'Mountain', 'Jungle with mountain', 'Mountain', 'Mountain']);
          await expect(page.locator('[data-testid^="terrain-mixed-row-"][data-chosen="true"]')).toHaveCount(0);
          await expect(page.getByTestId('dice-ask-bottom-1')).toContainText('Jungle too? Roll a D6');
        } }
      ]
    });

    await page.getByTestId('die-face-4-bottom-1').click();
    await expect(page.getByTestId('terrain-mixed-row-4')).toHaveAttribute('data-chosen', 'true');

    await steps.step('decided', {
      description: 'The second die is a 4: jungle with mountain. Both tables stay a moment with what was thrown marked (held here), while the table goes on to whatever the hex asks next',
      verifications: [
        { spec: 'Both rows thrown are marked and the table waits for no more dice', check: async () => {
          await expect(page.getByTestId('terrain-table')).toHaveAttribute('data-live', 'false');
          await expect(page.getByTestId('terrain-row-2')).toHaveAttribute('data-chosen', 'true');
          await expect(page.getByTestId('terrain-table-mixed')).toHaveAttribute('data-rolled', '4');
          await expect(page.getByTestId('terrain-mixed-row-4')).toHaveAttribute('data-terrain', 'jungle-mountain');
        } }
      ]
    });

    await next(page);
    await expect(page.getByTestId('terrain-table')).toHaveCount(0);

    await steps.step('table-gone', {
      description: 'Its moment over, the table is gone and the board is as before; c3r6 is jungle with mountain, and the step goes on with whatever the hex asks next',
      verifications: [
        { spec: 'No table stands; the terrain\'s line tells jungle with mountain from the two dice thrown on the tables', check: async () => {
          await expect(page.getByTestId('terrain-table')).toHaveCount(0);
          const s = await state(page);
          const lines = [...(s.awaiting?.sofar ?? []), ...s.turn!.log];
          const line = lines.find((r) => r.kind === 'terrain' && r.hex === 'c3r6')!;
          expect(line.outcome).toMatch(/^mapped jungle mountain:/);
          expect(line.rolls.filter((r) => r.label === 'random terrain' || r.label === 'jungle composite').map((r) => r.value)).toEqual([2, 4]);
          expect(s.diagnostics).toEqual([]);
        } }
      ]
    });

    steps.generateDocs();
  });
});
