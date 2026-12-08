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
/** Move the box on: the answer slides aside, then the next ask fades in (`?roll-box-slide=hold`). */
const slideNext = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event('roll-box-slide:next')));
type Box = { x: number; y: number; width: number; height: number };
const centre = (b: Box) => b.x + b.width / 2;

test.describe('054 - The box makes room for the next ask', () => {
  test('the ask in hand has the largest title, nearest the hex; dice that lead to another ask are shown in place, slide aside leaving a blank, and the next ask fades in there as the title before it fades back', async ({ page }, testInfo) => {
    const steps = new TestStepHelper(page, testInfo);
    steps.setMetadata(
      'The box makes room for the next ask',
      'The box beside the hex keeps the ask in hand in the column nearest the hex, under a title larger than anything else in the box (prompt 114). When its dice lead to another ask, three moments follow. First the dice and what they meant are shown where the ask stood, the next ask not yet in the box. Then that column slides to the side away from the hex, and the place it left stands blank. About a second later the next ask fades in there, and the title of the ask before it fades back to show it is no longer the one in hand. The scenario holds each moment (`?roll-box-slide=hold`) and moves the box on itself; at the table the moments pass by themselves.'
    );

    // The setting of scenario 053 (seed 60, canoes up the Niger from Brass, physical dice): the blank hex c3r6, the lost
    // check a 6, the directions a 2 and a 1, both empty, so the terrain table is rolled: a 2, mountain, which rolls again.
    await page.goto('/table/?new=1&gameId=ABCDE&seed=60&dice=6,6,6,6,1,1,1,1&terrain-reveal=hold&roll-box=hold&roll-box-slide=hold');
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
    await expect(page.getByTestId('directions-around')).toBeVisible();
    await page.evaluate(() => window.dispatchEvent(new Event('roll-box:next'))); // the lost check's four seconds pass
    for (const face of [2, 1]) {
      await page.getByTestId(`die-face-${face}-bottom-1`).click();
      await expect(page.getByTestId(`compass-${face}`)).toHaveAttribute('data-rolled', 'true');
      await next(page);
      await next(page);
      await next(page);
    }
    // The directions' columns are let go, and the box moved on to the ask now standing.
    await page.evaluate(() => window.dispatchEvent(new Event('roll-box:next')));
    await slideNext(page);
    await slideNext(page);
    await expect(page.getByTestId('roll-box-heading-0')).toHaveText('Terrain in the new hex: Roll a D6');
    await expect(page.getByTestId('roll-box')).toHaveAttribute('data-stage', 'settled');
    const hex = (await page.getByTestId('hex-c3r6').boundingBox())!;
    const far = (b: Box) => Math.abs(centre(b) - centre(hex));
    const asked = (await page.getByTestId('roll-box-col-0').boundingBox())!;

    await steps.step('ask-in-hand', {
      description: 'The terrain table is the ask in hand: one column beside the hex, its title the largest writing in the box',
      verifications: [
        { spec: 'The title is larger than the rows under it, and at full strength', check: async () => {
          const size = (id: string) => page.getByTestId(id).evaluate((n) => parseFloat(getComputedStyle(n).fontSize));
          expect(await size('roll-box-heading-0')).toBeGreaterThan(await size('roll-row-0-1'));
          await expect(page.getByTestId('roll-box-heading-0')).toHaveCSS('opacity', '1');
          await expect(page.getByTestId('roll-box-col-0')).toHaveAttribute('data-past', 'false');
        } }
      ]
    });

    await page.getByTestId('die-face-2-bottom-1').click();
    await expect(page.getByTestId('roll-box')).toHaveAttribute('data-stage', 'shown');

    await steps.step('answer-in-place', {
      description: 'The die is a 2, mountain, which rolls again for jungle. First the answer is shown where the ask stood: the row thrown marked, the next ask not yet in the box (it is already asked for at the player\'s edge)',
      verifications: [
        { spec: 'Still one column, the table, in the same place, its row 2 marked and its title at full strength', check: async () => {
          await expect(page.getByTestId('roll-box')).toHaveAttribute('data-columns', '1');
          await expect(page.getByTestId('roll-row-0-2')).toHaveAttribute('data-chosen', 'true');
          await expect(page.getByTestId('roll-box-heading-0')).toHaveCSS('opacity', '1');
          const now = (await page.getByTestId('roll-box-col-0').boundingBox())!;
          expect(Math.abs(now.x - asked.x)).toBeLessThan(2);
          await expect(page.getByTestId('dice-ask-bottom-1')).toContainText('Jungle too? Roll a D6');
        } }
      ]
    });

    await slideNext(page);
    await expect(page.getByTestId('roll-box')).toHaveAttribute('data-stage', 'slid');
    // The glide over: the column answered has come to rest.
    await expect.poll(async () => far((await page.getByTestId('roll-box-col-0').boundingBox())!) - far(asked)).toBeGreaterThan(asked.width * 0.5);
    await page.waitForTimeout(600);

    await steps.step('slid-aside', {
      description: 'Then the answer slides to the side away from the hex, and the place it left, nearest the hex, stands blank',
      verifications: [
        { spec: 'The table\'s column is further from the hex than it was, by about its own width', check: async () => {
          const now = (await page.getByTestId('roll-box-col-0').boundingBox())!;
          expect(far(now)).toBeGreaterThan(far(asked) + asked.width * 0.5);
        } },
        { spec: 'The place nearest the hex is kept for the next ask but shows nothing yet', check: async () => {
          await expect(page.getByTestId('roll-box')).toHaveAttribute('data-columns', '2');
          await expect(page.getByTestId('roll-box-col-1')).toHaveAttribute('data-blank', 'true');
          await expect(page.getByTestId('roll-box-col-1')).toHaveCSS('opacity', '0');
          const blank = (await page.getByTestId('roll-box-col-1').boundingBox())!;
          expect(far(blank)).toBeLessThan(far((await page.getByTestId('roll-box-col-0').boundingBox())!));
          await expect(page.getByTestId('roll-box-heading-0')).toHaveCSS('opacity', '1');
        } }
      ]
    });

    await slideNext(page);
    await expect(page.getByTestId('roll-box')).toHaveAttribute('data-stage', 'settled');
    await expect(page.getByTestId('roll-box-col-1')).toHaveCSS('opacity', '1');
    await expect(page.getByTestId('roll-box-heading-0')).toHaveCSS('opacity', '0.45');

    await steps.step('next-ask-in', {
      description: 'About a second later the next ask, "Jungle too?", has faded into the blank place, and the table\'s title has faded back: the ask in hand is the one nearest the hex with the plain title',
      verifications: [
        { spec: 'The new ask is in the column nearest the hex, at full strength, with its faces', check: async () => {
          await expect(page.getByTestId('roll-box-heading-1')).toHaveText('Jungle too? Roll a D6');
          await expect(page.getByTestId('roll-box-col-1')).toHaveAttribute('data-live', 'true');
          await expect(page.getByTestId('roll-box-col-1')).toHaveAttribute('data-blank', 'false');
          await expect(page.getByTestId('roll-box-heading-1')).toHaveCSS('opacity', '1');
          await expect(page.locator('[data-testid="roll-box-col-1"] li')).toHaveCount(6);
        } },
        { spec: 'The table keeps its marked row but its title is faded, no longer the ask in hand', check: async () => {
          await expect(page.getByTestId('roll-box-col-0')).toHaveAttribute('data-past', 'true');
          await expect(page.getByTestId('roll-row-0-2')).toHaveAttribute('data-chosen', 'true');
          expect((await state(page)).diagnostics).toEqual([]);
        } }
      ]
    });

    steps.generateDocs();
  });
});
