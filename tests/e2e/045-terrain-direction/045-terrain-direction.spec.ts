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

test.describe('045 - The terrain\'s direction on the board', () => {
  test('each direction die is played out on the board: the ways are numbered on the neighbours, the digit glows, then the neighbour that way glows green and its terrain is copied, or glows red and the panel says to roll again; a river\'s direction is numbered and glows the same', async ({ page }, testInfo) => {
    const steps = new TestStepHelper(page, testInfo);
    steps.setMetadata(
      'The terrain\'s direction on the board',
      'A blank hex takes its terrain from the neighbour in a direction rolled (rules §7.3). After the die the board plays it out (prompt 68): the digit rolled glows on the compass in the sea off Capetown, then the neighbour that way glows, then its terrain is copied into the hex explored. A neighbour with nothing mapped glows red and fades, and as it fades the dice panel says "Hex in direction 2 is empty; roll again". Each phase stands for 700 ms at the table; this scenario holds each and steps it on. The table is held but not dimmed while the board shows it; the dicecam\'s picture stands down, faint, and the dice panel stays to be read (prompt 108), clear of the hexes being shown.'
    );

    // The setting of scenario 043 (seed 60, canoes up the Niger from Brass, physical dice): the blank hex c3r6 up the Benue
    // has blank hexes in directions 1 and 2 and printed jungle in directions 3 to 6. The lost check a 6; the direction a 2
    // (c4r6, empty), then, once more, a 5 (c2r6, jungle).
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
    await expect(page.getByTestId('compass-rolled')).toHaveCount(0); // the lost check plays nothing
    await expect(page.getByTestId('directions-around')).toBeVisible();

    await steps.step('ways-numbered', {
      description: 'The table asks for the die that picks the neighbour to copy, and the board numbers the six hexes around c3r6 as the die will name them (prompt 96): a dark disc and its number on each neighbour, faded in. The board is not dimmed while they are read, and the ask stands clear of them',
      verifications: [
        { spec: 'The die has its column in the box beside the hex (prompt 116): the jungle to copy in directions 3 to 6, and nothing to copy in 1 and 2, whose numbers on the board are barred', check: async () => {
          await expect(page.getByTestId('roll-box-col-0')).toHaveAttribute('data-ask', 'Terrain in the new hex: Roll a D6 for the neighbour to copy');
          await expect(page.locator('[data-testid="roll-box-col-0"] li .what')).toHaveText(['Nothing to copy', 'Nothing to copy', 'Jungle', 'Jungle', 'Jungle', 'Jungle']);
          for (const d of [1, 2]) {
            await expect(page.getByTestId(`around-${d}`)).toHaveAttribute('data-valid', 'false');
            await expect(page.getByTestId(`way-bar-${d}`)).toBeVisible();
            await expect(page.getByTestId(`roll-row-0-${d}`)).toHaveAttribute('data-invalid', 'true');
          }
          for (const d of [3, 4, 5, 6]) {
            await expect(page.getByTestId(`around-${d}`)).toHaveAttribute('data-valid', 'true');
            await expect(page.getByTestId(`way-bar-${d}`)).toHaveCount(0);
          }
          const box = (await page.getByTestId('roll-box').boundingBox())!;
          for (const d of [1, 2, 3, 4, 5, 6]) {
            const way = (await page.getByTestId(`around-${d}`).boundingBox())!;
            expect(box.x >= way.x + way.width || box.x + box.width <= way.x || box.y >= way.y + way.height || box.y + box.height <= way.y, `the box is clear of number ${d}`).toBe(true);
          }
        } },
        { spec: 'Six numbers lie on the six neighbours of c3r6, each on the hex in its direction; none is marked as thrown', check: async () => {
          const around = page.getByTestId('directions-around');
          await expect(around).toHaveAttribute('data-hex', 'c3r6');
          await expect(around).toHaveAttribute('data-rolled', '');
          await expect(around).toHaveAttribute('data-leaving', 'false');
          const neighbours: Record<number, string> = { 1: 'c3r5', 2: 'c4r6', 3: 'c3r7', 4: 'c2r7', 5: 'c2r6', 6: 'c2r5' };
          for (const [d, hex] of Object.entries(neighbours)) {
            const badge = page.getByTestId(`around-${d}`);
            await expect(badge).toHaveText(d);
            await expect(badge).toHaveAttribute('data-hex', hex);
            const b = (await badge.boundingBox())!;
            const h = (await page.getByTestId(`hex-${hex}`).boundingBox())!;
            expect(Math.abs(b.x + b.width / 2 - (h.x + h.width / 2)), `number ${d} on ${hex}`).toBeLessThan(2);
            expect(Math.abs(b.y + b.height / 2 - (h.y + h.height / 2)), `number ${d} on ${hex}`).toBeLessThan(2);
          }
        } },
        { spec: 'The board is not dimmed, and the dice panel does not lie over the numbers', check: async () => {
          await expect(page.getByTestId('dice-scrim')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
          const panel = (await page.getByTestId('dice-edge-bottom-1').boundingBox())!;
          for (let d = 1; d <= 6; d++) {
            const b = (await page.getByTestId(`around-${d}`).boundingBox())!;
            const apart = b.x + b.width <= panel.x || panel.x + panel.width <= b.x || b.y + b.height <= panel.y || panel.y + panel.height <= b.y;
            expect(apart, `number ${d} clear of the panel`).toBe(true);
          }
        } }
      ]
    });

    await page.getByTestId('die-face-2-bottom-1').click();
    await expect(page.getByTestId('compass-rolled')).toHaveAttribute('data-direction', '2');

    await steps.step('digit-glows', {
      description: 'The direction die is a 2: the 2 on the compass in the sea off Capetown glows, and the table, still held for the next die, is not dimmed while the board shows what the die meant',
      verifications: [
        { spec: 'Only the compass shows the roll yet: the 2 glows, no hex glows, and the panel does not yet say the hex is empty', check: async () => {
          await expect(page.getByTestId('compass-2')).toHaveAttribute('data-rolled', 'true');
          await expect(page.getByTestId('compass-5')).toHaveAttribute('data-rolled', 'false');
          // Of the numbers around the hex, the 2 is marked as the one thrown (prompt 96).
          await expect(page.getByTestId('directions-around')).toHaveAttribute('data-rolled', '2');
          await expect(page.getByTestId('directions-around')).toHaveAttribute('data-leaving', 'false');
          await expect(page.getByTestId('around-2')).toHaveClass(/rolled/);
          await expect(page.getByTestId('around-5')).not.toHaveClass(/rolled/);
          await expect(page.getByTestId('terrain-reveal')).toHaveCount(0);
          await expect(page.getByTestId('dice-note-bottom-1')).toHaveCount(0);
          await expect(page.getByTestId('dice-ask-bottom-1')).toContainText('Roll a D6 again');
          await expect(page.getByTestId('dice-scrim')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
          // The dicecam's picture stands down so the board can be watched; the dice panel stays to be read (prompt 108).
          await expect(page.getByTestId('dice-edge-bottom-1')).toHaveAttribute('data-faded', 'false');
          await expect(page.getByTestId('dicecam-place')).toHaveAttribute('data-faded', 'true');
        } }
      ]
    });

    await next(page);
    await expect(page.getByTestId('terrain-reveal')).toHaveAttribute('data-phase', 'hex');

    await steps.step('neighbour-glows', {
      description: 'Then the hex in direction 2 from the hex being explored glows: c4r6, east of c3r6. Nothing is mapped there, so it glows red (prompt 96), and the numbers around the hex fade out as it does (held still here, they are dimmed)',
      verifications: [
        { spec: 'The glow lies on c4r6, the neighbour of c3r6 in direction 2, and the digit still glows', check: async () => {
          const reveal = page.getByTestId('terrain-reveal');
          await expect(reveal).toHaveAttribute('data-hex', 'c3r6');
          await expect(reveal).toHaveAttribute('data-neighbour', 'c4r6');
          await expect(reveal).toHaveAttribute('data-direction', '2');
          await expect(page.getByTestId('reveal-neighbour')).toBeVisible();
          await expect(page.getByTestId('reveal-neighbour')).toHaveAttribute('data-valid', 'false');
          await expect(page.getByTestId('reveal-neighbour')).toHaveCSS('stroke', 'rgb(214, 48, 49)');
          await expect(page.getByTestId('directions-around')).toHaveAttribute('data-leaving', 'true');
          await expect(page.getByTestId('compass-2')).toHaveAttribute('data-rolled', 'true');
          const glow = (await page.getByTestId('reveal-neighbour').boundingBox())!;
          const hex = (await page.getByTestId('hex-c4r6').boundingBox())!;
          expect(Math.abs(glow.x + glow.width / 2 - (hex.x + hex.width / 2))).toBeLessThan(2);
          expect(Math.abs(glow.y + glow.height / 2 - (hex.y + hex.height / 2))).toBeLessThan(2);
        } }
      ]
    });

    await next(page);
    await expect(page.getByTestId('terrain-reveal')).toHaveAttribute('data-phase', 'empty');

    await steps.step('empty-glows-red', {
      description: 'The red glow on c4r6 fades (held still here, it stands); the numbers have gone, and the hex explored is still blank',
      verifications: [
        { spec: 'The reveal says empty, the glow is red, and c3r6 has no terrain yet', check: async () => {
          await expect(page.getByTestId('terrain-reveal')).toHaveAttribute('data-terrain', 'empty');
          await expect(page.getByTestId('directions-around')).toHaveCount(0);
          await expect(page.getByTestId('reveal-neighbour')).toHaveCSS('stroke', 'rgb(214, 48, 49)');
          await expect(page.getByTestId('hex-c3r6')).toHaveAttribute('data-terrain', 'blank');
          await expect(page.getByTestId('dice-note-bottom-1')).toHaveCount(0);
        } }
      ]
    });

    await next(page);
    await expect(page.getByTestId('terrain-reveal')).toHaveCount(0);

    await steps.step('roll-again', {
      description: 'As the red glow goes, the dice panel says "Hex in direction 2 is empty; roll again" above the ask for the direction once more, and the six ways are numbered on the board again',
      verifications: [
        { spec: 'The note stands in the panel above the ask; the compass is quiet; the first direction die is among the throws so far', check: async () => {
          await expect(page.getByTestId('dice-note-bottom-1')).toHaveText('Hex in direction 2 is empty; roll again');
          const note = (await page.getByTestId('dice-note-bottom-1').boundingBox())!;
          const ask = (await page.getByTestId('dice-ask-bottom-1').boundingBox())!;
          expect(note.y).toBeLessThan(ask.y);
          await expect(page.getByTestId('compass-rolled')).toHaveCount(0);
          await expect(page.getByTestId('dice-edge-bottom-1')).toHaveAttribute('data-faded', 'false');
          // The die is asked for again, so the ways are numbered again and the board stays undimmed (prompt 96).
          await expect(page.getByTestId('directions-around')).toHaveAttribute('data-rolled', '');
          await expect(page.getByTestId('directions-around')).toHaveAttribute('data-leaving', 'false');
          await expect(page.getByTestId('dice-scrim')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
          const s = await state(page);
          expect(s.awaiting!.rolled.map((r) => r.values)).toEqual([[6], [2]]);
          expect(s.diagnostics).toEqual([]);
        } }
      ]
    });

    await page.getByTestId('die-face-5-bottom-1').click();
    await expect(page.getByTestId('compass-rolled')).toHaveAttribute('data-direction', '5');
    await expect(page.getByTestId('dice-note-bottom-1')).toHaveCount(0);
    await next(page);
    await expect(page.getByTestId('terrain-reveal')).toHaveAttribute('data-neighbour', 'c2r6');
    // Jungle is mapped in c2r6: the hex the die points at glows green (prompt 96).
    await expect(page.getByTestId('reveal-neighbour')).toHaveAttribute('data-valid', 'true');
    await expect(page.getByTestId('reveal-neighbour')).toHaveCSS('stroke', 'rgb(46, 174, 96)');
    await next(page);
    await expect(page.getByTestId('terrain-reveal')).toHaveAttribute('data-phase', 'copy');

    await steps.step('terrain-copied', {
      description: 'The second direction die is a 5: the 5 glowed, then c2r6, the jungle on the Niger the expedition came from, and its jungle is copied into c3r6, which glows as it takes it',
      verifications: [
        { spec: 'The reveal copies jungle from c2r6; c3r6 is drawn as jungle though the step still waits for its other dice', check: async () => {
          const reveal = page.getByTestId('terrain-reveal');
          await expect(reveal).toHaveAttribute('data-terrain', 'jungle');
          await expect(reveal).toHaveAttribute('data-neighbour', 'c2r6');
          await expect(page.getByTestId('reveal-copied')).toBeVisible();
          await expect(page.getByTestId('compass-5')).toHaveAttribute('data-rolled', 'true');
          await expect(page.getByTestId('hex-c3r6')).toHaveAttribute('data-terrain', 'jungle');
          await expect(page.getByTestId('terrain-c3r6')).toHaveAttribute('data-terrain', 'jungle');
          const s = await state(page);
          expect(s.awaiting).not.toBeNull();
          expect(s.map['c3r6']).toBeUndefined();
        } }
      ]
    });

    await next(page);
    await expect(page.getByTestId('terrain-reveal')).toHaveCount(0);
    await expect(page.getByTestId('hex-c3r6')).toHaveAttribute('data-terrain', 'jungle'); // kept while the step waits for the river's dice
    // The Benue runs out of c3r6 into the Niger, which drains 5 hexes of its 6 as printed (prompt 99): the river may
    // not rise here, so it branches, and the next die is where its first branch comes from: the same numbers.
    await expect(page.getByTestId('dice-ask-bottom-1')).toContainText('Where does the river come from? Roll a D6 for its first branch');
    await expect(page.getByTestId('directions-around')).toHaveAttribute('data-hex', 'c3r6');

    await steps.step('river-ways-numbered', {
      description: 'The next die is a river\'s: where the Benue comes from (its first branch: the Niger is a hex short of its number, so the river may not rise here). The board numbers the six hexes around c3r6 in the same way while it is asked for; the jungle just copied is drawn in the hex',
      verifications: [
        { spec: 'The six numbers are back on the neighbours, none thrown yet, and the board is not dimmed', check: async () => {
          await expect(page.getByTestId('directions-around')).toHaveAttribute('data-rolled', '');
          await expect(page.locator('[data-testid^="around-"]')).toHaveCount(6);
          await expect(page.getByTestId('dice-scrim')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
          await expect(page.getByTestId('terrain-reveal')).toHaveCount(0);
        } }
      ]
    });

    await page.getByTestId('die-face-1-bottom-1').click();
    await expect(page.getByTestId('directions-around')).toHaveAttribute('data-rolled', '1');
    await next(page);
    await expect(page.getByTestId('terrain-reveal')).toHaveAttribute('data-phase', 'hex');

    await steps.step('river-way-glows-green', {
      description: 'The river\'s die is a 1: the 1 among the numbers was marked, and now c3r5, the unexplored hex north-east of c3r6, glows green as the numbers fade: the river can come from there. Nothing is copied for a river\'s die',
      verifications: [
        { spec: 'The glow lies on c3r5, green, for a river\'s die; the numbers are leaving', check: async () => {
          const reveal = page.getByTestId('terrain-reveal');
          await expect(reveal).toHaveAttribute('data-neighbour', 'c3r5');
          await expect(reveal).toHaveAttribute('data-direction', '1');
          await expect(page.getByTestId('reveal-neighbour')).toHaveAttribute('data-valid', 'true');
          await expect(page.getByTestId('reveal-neighbour')).toHaveCSS('stroke', 'rgb(46, 174, 96)');
          await expect(page.getByTestId('reveal-copied')).toHaveCount(0);
          await expect(page.getByTestId('directions-around')).toHaveAttribute('data-leaving', 'true');
          const glow = (await page.getByTestId('reveal-neighbour').boundingBox())!;
          const hex = (await page.getByTestId('hex-c3r5').boundingBox())!;
          expect(Math.abs(glow.x + glow.width / 2 - (hex.x + hex.width / 2))).toBeLessThan(2);
          expect(Math.abs(glow.y + glow.height / 2 - (hex.y + hex.height / 2))).toBeLessThan(2);
        } }
      ]
    });

    await next(page);
    await expect(page.getByTestId('terrain-reveal')).toHaveCount(0);
    // The second branch: a 1 again, the same way, so the two are one river. Its die is played out as the first's was.
    await expect(page.getByTestId('dice-ask-bottom-1')).toContainText('second branch');
    await page.getByTestId('die-face-1-bottom-1').click();
    await expect(page.getByTestId('directions-around')).toHaveAttribute('data-rolled', '1');
    await next(page);
    await expect(page.getByTestId('reveal-neighbour')).toHaveAttribute('data-valid', 'true');
    await next(page);
    await expect(page.getByTestId('terrain-reveal')).toHaveCount(0);
    const rest = await answerAsks(page);
    expect(rest.length).toBeGreaterThan(0);
    await expect(page.getByTestId('dice-result-bottom-1')).toBeVisible();
    await expect(page.getByTestId('compass-rolled')).toHaveCount(0);
    const s = await state(page);
    expect(s.map['c3r6']).toMatchObject({ terrain: 'jungle' });
    expect(s.turn!.log.find((l) => l.kind === 'terrain')!.outcome).toBe('mapped jungle: nothing mapped in direction 2, rolled again; jungle copied from the neighbour in direction 5');

    // The table loaded again (prompt 101): the game is shown as it stands, and no die rolled before is played out
    // again. Held as this scenario holds it, a reveal begun here would stand for ever.
    await page.reload();
    await expect(page.getByTestId('board-token-bottom-1')).toBeVisible();
    await expect.poll(async () => (await state(page)).map['c3r6']?.terrain).toBe('jungle');

    await steps.step('loaded-again-nothing-replayed', {
      description: 'The page is loaded again. The board shows the game as it stands: the hex explored has its jungle, and none of the dice rolled before the reload is played out a second time',
      verifications: [
        { spec: 'No reveal is playing, no way is numbered and no digit glows; the hex explored is drawn with its terrain', check: async () => {
          await expect(page.getByTestId('terrain-reveal')).toHaveCount(0);
          await expect(page.getByTestId('directions-around')).toHaveCount(0);
          await expect(page.getByTestId('compass-rolled')).toHaveCount(0);
          await expect(page.getByTestId('reveal-neighbour')).toHaveCount(0);
          await expect(page.getByTestId('reveal-copied')).toHaveCount(0);
          expect((await state(page)).map['c3r6']).toMatchObject({ terrain: 'jungle' });
        } },
        { spec: 'No card flies or lies face down', check: async () => {
          await expect(page.locator('[data-testid^="card-flight-"]')).toHaveCount(0);
          await expect(page.locator('[data-testid^="card-waiting-"]')).toHaveCount(0);
        } }
      ]
    });

    steps.generateDocs();
  });
});
