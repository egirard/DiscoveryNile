import { test, expect, type Page } from '@playwright/test';
import { TestStepHelper } from '../helpers/test-step-helper';

async function commission(page: Page, seat: string) {
  await page.getByTestId(`seat-join-${seat}`).click();
  await page.getByTestId(`commission-${seat}`).click();
  await expect(page.getByTestId(`explorer-token-${seat}`)).toBeVisible();
}
const state = (page: Page) => page.evaluate(() => window.__TABLETOP__!.getState());

test.describe('056 - A new game is a new table', () => {
  test('a game ended from the options leaves nothing of itself on the table: the cards still on their way are gone with it, every seat is free and no hex is mapped', async ({ page }, testInfo) => {
    const steps = new TestStepHelper(page, testInfo);
    steps.setMetadata(
      'A new game is a new table',
      'Ending the game from the options clears the table for a new one (prompt 115), and nothing of the game before is left lying on it (prompt 116): a card that was still on its way to a seat, or waiting face down at one, went on lying in its place on the new table, turned over at a tap and vanished. Here the game is ended while the opening deal is still in flight (held by the scenario), and the table that follows has no card on it.'
    );

    await page.goto('/table/?new=1&gameId=ABCDE&seed=863&card-flight=hold:0.47');
    await commission(page, 'bottom-1');
    await commission(page, 'top-1');
    await page.getByTestId('start-game').click();
    const lying = page.locator('[data-testid^="card-flight-"], [data-testid^="card-waiting-"], [data-testid^="europe-card-"]');
    await expect(page.getByTestId('card-flight-bottom-1').first()).toBeVisible();

    await steps.step('cards-on-their-way', {
      description: 'The game has started and the hands are being dealt: the cards are held in flight between the deck and the seats',
      verifications: [
        { spec: 'Cards are in flight to both seats and the game is running', check: async () => {
          expect(await lying.count()).toBeGreaterThan(1);
          expect((await state(page)).turn).not.toBeNull();
        } }
      ]
    });

    await page.getByTestId('options-se').click();
    await page.getByTestId('end-game').click();
    await page.getByTestId('end-game-yes').click();
    await expect(page.locator('[data-testid^="seat-join-"]').first()).toBeVisible();

    await steps.step('new-table', {
      description: 'The players end the game from the options. The table is cleared, and the cards that were on their way are gone with the game: nothing lies at any seat',
      verifications: [
        { spec: 'No card of the game before is left on the table: none in flight, none waiting face down, none in a row, none turning', check: async () => {
          await expect(lying).toHaveCount(0);
          await expect(page.locator('[data-testid^="card-turning-"]')).toHaveCount(0);
        } },
        { spec: 'The table is the one a new game opens on: every seat to be taken, no explorer, nothing mapped', check: async () => {
          const s = await state(page);
          expect(s.turn).toBeNull();
          expect(s.explorers).toEqual([]);
          expect(s.map).toEqual({});
          expect(s.games).toBe(1);
          await expect(page.locator('[data-testid^="seat-join-"]')).toHaveCount(s.seats.length);
          expect(s.diagnostics).toEqual([]);
        } }
      ]
    });

    steps.generateDocs();
  });
});
