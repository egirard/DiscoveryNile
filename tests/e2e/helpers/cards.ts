import { expect, type Page } from '@playwright/test';

/**
 * Take the cards waiting in full at the edges of the seats not on turn (PROMPTS.md, prompt 44): the hand dealt as
 * the game begins. A scenario that is not about the cards takes them as a player would before going on, so the
 * panels do not stand over the board.
 */
export async function takeCards(page: Page) {
  const takes = page.locator('[data-testid^="take-cards-"]');
  // The seat whose turn it is in Europe has its hand in its own row (prompt 105) and nothing to take: with one
  // player there may be no panel at all, so wait for the turn rather than for a panel.
  await expect.poll(() => page.evaluate(() => Boolean(window.__TABLETOP__!.getState().turn))).toBe(true);
  for (;;) {
    if ((await takes.count()) === 0) break;
    const id = (await takes.first().getAttribute('data-testid'))!;
    await page.getByTestId(id).click();
    await expect(page.getByTestId(id)).toHaveCount(0);
  }
}
