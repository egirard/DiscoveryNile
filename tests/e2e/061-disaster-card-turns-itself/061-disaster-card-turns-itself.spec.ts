import { test, expect, type Page } from '@playwright/test';
import { TestStepHelper } from '../helpers/test-step-helper';
import { takeCards } from '../helpers/cards';
import { endTurnFromRail, pressEndTurn } from '../helpers/turn';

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

test.describe('061 - A disaster card turns itself over', () => {
  test('the hunt\'s result leaves the box beside the hex as the next disaster card is drawn, and the card lying face down turns over by itself', async ({ page }, testInfo) => {
    const steps = new TestStepHelper(page, testInfo);
    steps.setMetadata(
      'A disaster card turns itself over',
      'When a turn in the field ends, the hunt\'s die is kept in the box beside the hex. It is read with the result at the player\'s edge, and once the next disaster card is drawn it is over: the column goes as the card leaves the deck (prompt 127). The card lands face down on its player\'s turn record and turns over by itself after five seconds; a tap turns it sooner. The five seconds are held here with `?card-reveal=hold` and let pass with `card-reveal:next`; a second card is then left to its own time, shortened to 300 ms.'
    );

    // The setting of scenario 042 (seed 863, one explorer, camped south of Kilwa), with the cards flying.
    await page.goto('/table/?new=1&gameId=ABCDE&seed=863&dice=6,6,6,6');
    await commission(page, 'bottom-1');
    await page.getByTestId('start-game').click();
    await takeCards(page);
    await page.getByTestId('sail-bottom-1').click();
    await page.getByTestId('choose-port-kilwa').click();
    await passTurn(page);
    await passTurn(page); // round 2: bottom-1 lands at Kilwa and that turn is skipped
    await outfit(page, 'bottom-1', { askaris: 1, bearers: 5, food: 40 });
    await page.getByTestId('move-target-c23r19').click();
    await expect(page.getByTestId('board-token-bottom-1')).toHaveAttribute('data-hex', 'c23r19');
    await page.goto('/table/?gameId=ABCDE&card-flight=60&roll-box=300&card-reveal=hold');
    await page.getByTestId('options-se').click();
    await page.getByTestId('dice-mode-real').click();
    await page.getByTestId('options-close').click();
    await pressEndTurn(page, 'bottom-1');
    await expect(page.getByTestId('dice-ask-bottom-1')).toContainText('Hunt: Roll a D6');
    await page.getByTestId('die-face-4-bottom-1').click();
    await expect(page.getByTestId('dice-result-bottom-1')).toBeVisible();
    await expect(page.getByTestId('roll-box-col-0')).toHaveAttribute('data-past', 'true');
    await expect(page.getByTestId('roll-box-col-0')).toHaveCSS('opacity', '0.6');

    await steps.step('hunt-read', {
      description: 'The turn has ended and the hunt\'s die is in: its result stands at the edge and its column in the box beside the hex. The next turn\'s disaster card waits in the deck until the result has been read',
      verifications: [
        { spec: 'The hunt\'s column keeps the die, and no card is in the air or on the turn record', check: async () => {
          await expect(page.getByTestId('roll-box-heading-0')).toHaveText('Hunt: Roll a D6');
          await expect(page.getByTestId('roll-box-col-0')).toHaveAttribute('data-rolled', '4');
          await expect(page.locator('[data-testid^="card-flight-"]')).toHaveCount(0);
          await expect(page.locator('[data-testid^="card-waiting-"]')).toHaveCount(0);
          expect((await state(page)).turn).toMatchObject({ current: 'bottom-1', phase: 'disaster' });
        } }
      ]
    });

    await page.getByTestId('dice-result-ok-bottom-1').click();
    await expect(page.getByTestId('card-waiting-bottom-1')).toBeVisible();

    await steps.step('hunt-gone-card-drawn', {
      description: 'The result read, the disaster card is drawn: it lies face down on the turn record, and nothing of the hunt is left at the edge or beside the hex',
      verifications: [
        { spec: 'The box and the result are gone; one card lies face down and what it says is not shown', check: async () => {
          await expect(page.getByTestId('roll-box')).toHaveCount(0);
          await expect(page.getByTestId('dice-result-bottom-1')).toHaveCount(0);
          await expect(page.getByTestId('card-waiting-bottom-1')).toHaveAttribute('data-turning', 'false');
          await expect(page.getByTestId('disaster-panel-bottom-1')).toBeHidden();
        } }
      ]
    });

    const drawn = (await events(page)).length;
    await page.evaluate(() => window.dispatchEvent(new Event('card-reveal:next')));
    await expect(page.getByTestId('disaster-panel-bottom-1')).toBeVisible();

    await steps.step('turned-by-itself', {
      description: 'Its five seconds over, the card has turned over with no tap and is shown at the edge, where it stays until the player applies it',
      verifications: [
        { spec: 'The disaster card stands at the edge with its control, no card lies face down, and the game has not moved on', check: async () => {
          await expect(page.locator('[data-testid^="card-waiting-"]')).toHaveCount(0);
          await expect(page.locator('[data-testid^="card-turning-"]')).toHaveCount(0);
          await expect(page.getByTestId('face-disaster-bottom-1')).toBeVisible();
          expect((await events(page)).length).toBe(drawn);
          const s = await state(page);
          expect(s.turn).toMatchObject({ current: 'bottom-1', phase: 'disaster' });
          expect(s.diagnostics).toEqual([]);
        } }
      ]
    });

    // The next evening's card is left to its own time, with neither a tap nor the event.
    await page.getByTestId('face-disaster-bottom-1').click();
    await expect.poll(async () => (await state(page)).turn!.phase).toBe('act');
    await page.goto('/table/?gameId=ABCDE&card-flight=60&roll-box=300&card-reveal=300');
    await pressEndTurn(page, 'bottom-1');
    await page.getByTestId('die-face-4-bottom-1').click();
    await page.getByTestId('dice-result-ok-bottom-1').click();
    await expect(page.getByTestId('disaster-panel-bottom-1')).toBeVisible();
    await expect(page.getByTestId('roll-box')).toHaveCount(0);
    expect((await state(page)).diagnostics).toEqual([]);

    steps.generateDocs();
  });
});
