import { test, expect, type Page } from '@playwright/test';
import { TestStepHelper } from '../helpers/test-step-helper';
import { takeCards } from '../helpers/cards';
import { endTurnFromRail, faceDisasterIfDrawn } from '../helpers/turn';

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
    await page.getByTestId(`europe-card-${hand[0]}-${seat}`).click();
  }
  await endTurnFromRail(page, seat);
}

test.describe('060 - Ending the game while dice are asked for', () => {
  test('"End this game" works while the table waits for a throw: the throw is abandoned and the table cleared', async ({ page }, testInfo) => {
    const steps = new TestStepHelper(page, testInfo);
    steps.setMetadata(
      'Ending the game while dice are asked for',
      'While the table waits for physical dice nothing but the throw is taken: every other action is refused until the dice are in. Ending the game from the options is the exception (prompt 124). Before, "End this game" tapped while a die was asked for did nothing at all, and the ask stayed. Now the throw is abandoned with what it was for, the game ends, and the table is cleared as it is when a game is ended at any other moment (scenario 035).'
    );

    // Seed 24 (scenario 057): bottom-1 lands at Mombasa and outfits; physical dice are switched on, and the step west
    // into the blank hex c24r12 asks for the lost check.
    await page.goto('/table/?new=1&gameId=ABCDE&seed=24&dice=6,6,6,6,1,1,1,1');
    await commission(page, 'bottom-1');
    await commission(page, 'top-1');
    await page.getByTestId('start-game').click();
    await takeCards(page);
    await page.getByTestId('sail-bottom-1').click();
    const booking = await page.evaluate(() => window.__TABLETOP__!.getEvents().length);
    await page.getByTestId('destination-mombasa-bottom-1').click();
    await faceDisasterIfDrawn(page, booking);
    await passTurn(page);
    await passTurn(page);
    await passTurn(page);
    await expect(page.getByTestId('expedition-chart-bottom-1')).toBeVisible();
    await page.getByTestId('chart-step-10-bottom-1').click();
    await page.getByTestId('buy-bearers-bottom-1').click();
    await page.getByTestId('buy-food-bottom-1').click();
    await page.getByTestId('confirm-outfit-bottom-1').click();
    await page.getByTestId('options-se').click();
    await page.getByTestId('dice-mode-real').click();
    await page.getByTestId('options-close').click();
    await page.getByTestId('move-target-c24r12').click();
    await expect(page.getByTestId('dice-ask-bottom-1')).toContainText('Lost? Roll a D6');

    await steps.step('dice-asked', {
      description: 'The expedition steps out of Mombasa with physical dice: the table asks for the lost check and takes nothing else until it is thrown',
      verifications: [
        { spec: 'A throw is awaited for the step', check: async () => {
          const s = await state(page);
          expect(s.awaiting).not.toBeNull();
          expect(s.awaiting!.event.type).toBe('expedition/moved');
        } }
      ]
    });

    await page.getByTestId('options-se').click();
    await page.getByTestId('end-game').click();
    await page.getByTestId('end-game-yes').click();
    await expect(page.locator('[data-testid^="seat-join-"]').first()).toBeVisible();

    await steps.step('ended-all-the-same', {
      description: 'The players end the game from the options. The ask is gone with the game and the table is the one a new game opens on',
      verifications: [
        { spec: 'No throw is awaited and nothing was refused', check: async () => {
          const s = await state(page);
          expect(s.awaiting).toBeNull();
          expect(s.diagnostics).toEqual([]);
          await expect(page.locator('[data-testid^="dice-ask-"]')).toHaveCount(0);
        } },
        { spec: 'Every seat is free, no explorer, nothing mapped', check: async () => {
          const s = await state(page);
          expect(s.turn).toBeNull();
          expect(s.explorers).toEqual([]);
          expect(s.map).toEqual({});
          expect(s.games).toBe(1);
          await expect(page.locator('[data-testid^="seat-join-"]')).toHaveCount(s.seats.length);
        } }
      ]
    });

    steps.generateDocs();
  });
});
