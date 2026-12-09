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
const events = (page: Page) => page.evaluate(() => window.__TABLETOP__!.getEvents().map((e) => e.type));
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

test.describe('057 - Leaving port with nothing', () => {
  test('a step out of port with nothing bought is asked about first, at the player\'s edge: cancel leads back to the chart, proceed takes the step', async ({ page }, testInfo) => {
    const steps = new TestStepHelper(page, testInfo);
    steps.setMetadata(
      'Leaving port with nothing',
      'Done closes the outfitting chart at one tap, so a chart can be closed with nothing bought. The step out of port is then asked about before it is taken (prompt 120): "Leave Mombasa with nothing?" at the player\'s edge, the table still behind it, with two answers. Cancel leaves the expedition in port and opens the chart again; proceed takes the step as it was tapped, the explorer alone and empty-handed. An expedition with anything bought is never asked: its step is taken at once, as in every other scenario.'
    );

    // Seed 24 (scenario 052): bottom-1 holds a free ticket to Mombasa; the hex west of it, c24r12, is blank.
    await page.goto('/table/?new=1&gameId=ABCDE&seed=24&dice=6,6,6,6,1,1,1,1');
    await commission(page, 'bottom-1');
    await commission(page, 'top-1');
    await page.getByTestId('start-game').click();
    await takeCards(page);
    expect((await state(page)).turn!.current).toBe('bottom-1');
    await page.getByTestId('sail-bottom-1').click();
    const booking = (await events(page)).length;
    await page.getByTestId('destination-mombasa-bottom-1').click();
    await faceDisasterIfDrawn(page, booking);
    await passTurn(page);
    await passTurn(page);
    await passTurn(page);
    await expect(page.getByTestId('board-token-bottom-1')).toHaveAttribute('data-hex', 'c25r12');
    await expect(page.getByTestId('expedition-chart-bottom-1')).toBeVisible();
    // Done, with nothing bought.
    await page.getByTestId('confirm-outfit-bottom-1').click();
    await expect(page.getByTestId('outfit-panel-bottom-1')).toHaveCount(0);
    const before = (await events(page)).length;
    await page.getByTestId('move-target-c24r12').click();

    await steps.step('asked-first', {
      description: 'The chart was closed with nothing bought and the hex west of Mombasa is tapped. The step is not taken: the edge asks "Leave Mombasa with nothing?", with Cancel and Proceed, the table still behind it',
      verifications: [
        { spec: 'The question stands at the bottom edge with its two answers', check: async () => {
          await expect(page.getByTestId('leave-port-bottom-1')).toBeVisible();
          await expect(page.getByTestId('leave-port-bottom-1')).toContainText('Leave Mombasa with nothing?');
          await expect(page.getByTestId('leave-port-why-bottom-1')).toHaveText('The expedition has not been outfitted: no men, no food, no gifts. Once out of port nothing more can be bought.');
          await expect(page.getByTestId('leave-port-cancel-bottom-1')).toHaveText('Cancel');
          await expect(page.getByTestId('leave-port-proceed-bottom-1')).toHaveText('Proceed');
        } },
        { spec: 'Nothing has moved: the expedition is in port and no step is recorded', check: async () => {
          expect((await events(page)).length).toBe(before);
          await expect(page.getByTestId('board-token-bottom-1')).toHaveAttribute('data-hex', 'c25r12');
          expect((await state(page)).diagnostics).toEqual([]);
        } }
      ]
    });

    await page.getByTestId('leave-port-cancel-bottom-1').click();

    await steps.step('cancelled', {
      description: 'Cancel: the question goes, the expedition stays in Mombasa and the chart is open again with the whole budget to spend',
      verifications: [
        { spec: 'The chart is back, nothing bought, the budget whole', check: async () => {
          await expect(page.getByTestId('leave-port-bottom-1')).toHaveCount(0);
          await expect(page.getByTestId('expedition-chart-bottom-1')).toBeVisible();
          await expect(page.getByTestId('count-bearers-bottom-1')).toHaveText('0');
          const budget = (await state(page)).explorers.find((e) => e.seat === 'bottom-1')!.outfit!.budget;
          await expect(page.getByTestId('chart-budget-bottom-1')).toHaveText(`$${budget}`);
          expect((await events(page)).filter((t) => t === 'expedition/moved')).toEqual([]);
        } }
      ]
    });

    // Done again with nothing, and the hex tapped again: this time the player proceeds.
    await page.getByTestId('confirm-outfit-bottom-1').click();
    await page.getByTestId('move-target-c24r12').click();
    await expect(page.getByTestId('leave-port-bottom-1')).toBeVisible();
    await page.getByTestId('leave-port-proceed-bottom-1').click();

    await steps.step('proceeded', {
      description: 'Asked again, the player proceeds: the question goes and the step into c24r12 is taken as it was tapped, the explorer alone',
      verifications: [
        { spec: 'The step is recorded and the question is gone', check: async () => {
          await expect(page.getByTestId('leave-port-bottom-1')).toHaveCount(0);
          expect((await events(page)).filter((t) => t === 'expedition/moved')).toHaveLength(1);
          const s = await state(page);
          expect(s.turn!.moved).toBe(true);
          expect(s.diagnostics).toEqual([]);
        } },
        { spec: 'The chart can no longer be come back to', check: async () => {
          await expect(page.getByTestId('outfit-again-bottom-1')).toHaveCount(0);
        } }
      ]
    });

    steps.generateDocs();
  });
});
