import { test, expect, type Page } from '@playwright/test';
import { TestStepHelper } from '../helpers/test-step-helper';

async function commission(page: Page, seat: string) {
  await page.getByTestId(`seat-join-${seat}`).click();
  await page.getByTestId(`commission-${seat}`).click();
  await expect(page.getByTestId(`explorer-token-${seat}`)).toBeVisible();
}
const state = (page: Page) => page.evaluate(() => window.__TABLETOP__!.getState());
/** Let a card held in its turning over (`?card-turn=hold:<t>`) finish. */
const turned = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event('card-turn:next')));

test.describe('059 - The hands dealt are face up', () => {
  test('as the game starts the hands dealt turn up by themselves when they land: only the new card, the first turn\'s draw, lies face down', async ({ page }, testInfo) => {
    const steps = new TestStepHelper(page, testInfo);
    steps.setMetadata(
      'The hands dealt are face up',
      'When the game starts every seat is dealt its hand, and the first player is dealt one card more, the draw of the first turn. Only that new card is kept face down (prompt 120). The hands fly from the deck and, landed, turn over by themselves into the hand shown under the roll for first player: no pile waits face down for a tap. The first turn\'s card lies face down in its player\'s row until it is turned, as every card dealt on a turn in Europe does (scenario 049). A disaster card drawn in Africa still waits face down on the turn record for its player\'s tap.'
    );

    // Seed 863: bottom-1 wins the roll for first player (6,6,6,6 against 1,1,1,1). The cards fly in earnest (60 ms);
    // a card turning over is held part-way to be looked at, and the card dealt in Europe is held face down.
    await page.goto('/table/?new=1&gameId=ABCDE&seed=863&dice=6,6,6,6,1,1,1,1&first-player-pause=hold&card-flight=60&card-turn=hold:0.6&card-flip=hold');
    await commission(page, 'bottom-1');
    await commission(page, 'top-1');
    await page.getByTestId('start-game').click();
    await expect(page.getByTestId('card-turning-top-1')).toBeVisible();

    await steps.step('turning-up-by-themselves', {
      description: 'The game starts and the hands are dealt. top-1\'s five cards have flown to its turn record and, untouched, are turning over into the hand shown under its roll (held here part-way). No pile lies face down waiting for a tap',
      verifications: [
        { spec: 'The hand dealt to top-1 is turning over without a tap', check: async () => {
          await expect(page.getByTestId('card-turning-top-1')).toHaveAttribute('data-hold', '0.6');
          await expect(page.locator('[data-testid^="card-waiting-"]')).toHaveCount(0);
          await expect(page.locator('[data-testid^="card-flight-"]')).toHaveCount(0);
        } },
        { spec: 'Nobody has tapped anything: the game has only been started', check: async () => {
          const types = await page.evaluate(() => window.__TABLETOP__!.getEvents().map((e) => e.type));
          expect(types.at(-1)).toBe('game/started');
          expect((await state(page)).starting).toBe('bottom-1');
        } }
      ]
    });

    await turned(page);
    await expect(page.locator('[data-testid^="card-turning-"]')).toHaveCount(0);
    const s = await state(page);
    const first = s.explorers.find((e) => e.seat === 'bottom-1')!;
    const draw = first.hand.at(-1)!;

    await steps.step('only-the-new-card-face-down', {
      description: 'Both hands are shown in full under the rolls for first player, face up. One card on the table is face down: the first player\'s sixth, the draw of the first turn, in the hand at its rail',
      verifications: [
        { spec: 'Each seat\'s five cards dealt are shown face up under its roll', check: async () => {
          for (const seat of ['bottom-1', 'top-1']) {
            await expect(page.getByTestId(`donations-${seat}`)).toBeVisible();
            await expect(page.getByTestId(`donations-${seat}`).locator('[data-testid^="donation-"]')).toHaveCount(5);
          }
        } },
        { spec: 'The only card face down is the first player\'s new one', check: async () => {
          expect(first.hand).toHaveLength(6);
          await expect(page.locator('[data-face="down"]')).toHaveCount(1);
          await expect(page.getByTestId(`card-${draw}-bottom-1`)).toHaveAttribute('data-face', 'down');
          await expect(page.locator('[data-testid^="card-waiting-"]')).toHaveCount(0);
          expect((await state(page)).diagnostics).toEqual([]);
        } }
      ]
    });

    steps.generateDocs();
  });
});
