import { expect, type Page } from '@playwright/test';

/**
 * End the seat's turn from the rail and, when the next turn opens on its disaster card (phase `disaster`,
 * PROMPTS.md prompt 34), read it for that seat so the scenario goes on as it did when the card applied itself.
 * The end-turn event is waited for by the event count, so the next turn's phase is read, not guessed.
 */
export async function endTurnFromRail(page: Page, seat: string) {
  const before = await page.evaluate(() => window.__TABLETOP__!.getEvents().length);
  await pressEndTurn(page, seat);
  await faceDisasterIfDrawn(page, before);
}

/**
 * Tap the control that ends the seat's turn and confirm when it asks: with something left to do in Africa the arrow
 * asks for confirmation; with nothing left the control is a check mark that ends the turn at once (prompt 46), and
 * in Europe the hourglass in the seat's panel waits at one tap (prompt 105).
 */
export async function pressEndTurn(page: Page, seat: string) {
  const end = page.getByTestId(`end-turn-${seat}`);
  const icon = await end.getAttribute('data-icon');
  await end.click();
  if (icon === 'next') await page.getByTestId(`confirm-end-turn-${seat}`).click();
}

/** Once more events than `after` are in: if the turn stands at its disaster card, apply it. */
export async function faceDisasterIfDrawn(page: Page, after: number) {
  await expect.poll(() => page.evaluate(() => window.__TABLETOP__!.getEvents().length)).toBeGreaterThan(after);
  const turn = await page.evaluate(() => {
    const t = window.__TABLETOP__!.getState().turn;
    return t ? { phase: t.phase, current: t.current } : null;
  });
  if (turn?.phase !== 'disaster') return;
  // With one player the hunt's result lingers at the same seat and the card waits for it (prompt 64): carry on first.
  const result = page.getByTestId(`dice-result-ok-${turn.current}`);
  if (await result.count()) await result.click();
  await page.getByTestId(`face-disaster-${turn.current}`).click();
  await expect(page.getByTestId(`face-disaster-${turn.current}`)).toHaveCount(0);
}

/**
 * A turn begun in a hex with natives is free to leave it (PROMPTS.md, prompt 77): the scenario remains instead, by
 * the rail's end-turn control, and the policy panel opens before the turn can end.
 */
export async function remainAmongNatives(page: Page, seat: string) {
  await expect(page.getByTestId(`policy-panel-${seat}`)).toHaveCount(0);
  await pressEndTurn(page, seat);
  await expect(page.getByTestId(`policy-panel-${seat}`)).toBeVisible();
}
