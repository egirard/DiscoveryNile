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

test.describe('052 - In port', () => {
  test('an expedition turned back into its port is asked at its edge, by two icons, whether to sail to Europe or remain; the sailing home is told and ends the turn', async ({ page }, testInfo) => {
    const steps = new TestStepHelper(page, testInfo);
    steps.setMetadata(
      'In port',
      'An expedition that steps out of its port into country it cannot cross on foot (a lake, a swamp, a jungle swamp) is turned back, and stands in port with nowhere to go this turn. The table then asks at the player\'s edge what a port is for (prompt 109): "In port:" and two icons, the ship that dismisses the expedition and sails home to Europe, and the hourglass that remains, ending the turn. Sailing home is told like the sailing out, "The explorer sets sail for Europe", and when it has been told the turn ends by itself (prompt 106).'
    );

    // Seed 24: bottom-1 holds a free ticket to Mombasa. The hex west of it, c24r12, is blank with nothing mapped the
    // ways the dice point (1, then 6), and the terrain table gives jungle (4) hiding a swamp (3): impassable on foot.
    // The telling of a sailing is held to be looked at, and the turn ends after it as at the table.
    await page.goto('/table/?new=1&gameId=ABCDE&seed=24&dice=6,6,6,6,1,1,1,1&sail-notice=hold&auto-end=1');
    await commission(page, 'bottom-1');
    await commission(page, 'top-1');
    await page.getByTestId('start-game').click();
    await takeCards(page);
    expect((await state(page)).turn!.current).toBe('bottom-1');
    await page.getByTestId('sail-bottom-1').click();
    const booking = (await events(page)).length;
    await page.getByTestId('destination-mombasa-bottom-1').click();
    await page.evaluate(() => window.dispatchEvent(new Event('sail-notice:next')));
    await faceDisasterIfDrawn(page, booking + 1);
    await passTurn(page);
    await passTurn(page);
    await expect(page.getByTestId('board-token-bottom-1')).toHaveAttribute('data-hex', 'c25r12');
    await outfit(page, 'bottom-1', { askaris: 2, bearers: 8, food: 60 });

    await steps.step('outfitted-in-port', {
      description: 'The expedition is outfitted at Mombasa with its movement before it: the edge prompts for a hex to move into, as anywhere, and the ship home is at the rail',
      verifications: [
        { spec: 'The prompt to move stands at the edge; the prompt in port does not, while there is a hex to step into', check: async () => {
          await expect(page.getByTestId('move-prompt-bottom-1')).toBeVisible();
          await expect(page.getByTestId('port-prompt-bottom-1')).toHaveCount(0);
          await expect(page.getByTestId('sail-home-bottom-1')).toBeVisible();
        } }
      ]
    });

    await page.getByTestId('move-target-c24r12').click();
    await expect(page.getByTestId('port-prompt-bottom-1')).toBeVisible();

    await steps.step('in-port', {
      description: 'The step west finds a jungle swamp, which cannot be crossed on foot: the expedition is turned back to Mombasa. The edge now asks "In port:" with two icons: the ship to dismiss the expedition and sail to Europe, the hourglass to remain',
      verifications: [
        { spec: 'The hex is mapped jungle with swamp and the expedition stands in port again, its move spent', check: async () => {
          await expect(page.getByTestId('hex-c24r12')).toHaveAttribute('data-terrain', 'jungle-swamp');
          await expect(page.getByTestId('board-token-bottom-1')).toHaveAttribute('data-hex', 'c25r12');
          const s = await state(page);
          expect(s.turn!.log.map((r) => r.kind)).toContain('turned-back');
          expect(s.explorers.find((e) => e.seat === 'bottom-1')!.location).toEqual({ kind: 'port', port: 'mombasa' });
          expect(s.diagnostics).toEqual([]);
        } },
        { spec: 'The prompt names the port for its controls and shows the two of them; no prompt to move stands, there being no hex to step into', check: async () => {
          await expect(page.getByTestId('port-prompt-bottom-1')).toHaveAttribute('data-port', 'Mombasa');
          await expect(page.getByTestId('port-prompt-text-bottom-1')).toHaveText('In port:');
          await expect(page.getByTestId('port-sail-bottom-1')).toHaveAttribute('aria-label', 'Dismiss the expedition and sail home to Europe');
          await expect(page.getByTestId('port-remain-bottom-1')).toHaveAttribute('aria-label', 'Remain in Mombasa: end the turn');
          await expect(page.getByTestId('move-prompt-bottom-1')).toHaveCount(0);
          await expect(page.locator('[data-testid^="move-target-"]')).toHaveCount(0);
        } },
        { spec: 'Each icon is a full touch target', check: async () => {
          for (const id of ['port-sail-bottom-1', 'port-remain-bottom-1']) {
            const box = (await page.getByTestId(id).boundingBox())!;
            expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
          }
        } }
      ]
    });

    const before = (await events(page)).length;
    await page.getByTestId('port-remain-bottom-1').click();
    await faceDisasterIfDrawn(page, before);
    await expect(page.getByTestId('turn-marker-top-1')).toHaveAttribute('data-current', 'true');

    await steps.step('remained', {
      description: 'The hourglass is tapped: the expedition remains in Mombasa and the turn ends, the evening\'s hunt and meal as on any day',
      verifications: [
        { spec: 'The turn passed to the next seat with the expedition still outfitted in port', check: async () => {
          const s = await state(page);
          const e = s.explorers.find((x) => x.seat === 'bottom-1')!;
          expect(e.location).toEqual({ kind: 'port', port: 'mombasa' });
          expect(e.chart).not.toBeNull();
          await expect(page.getByTestId('port-prompt-bottom-1')).toHaveCount(0);
        } }
      ]
    });

    await passTurn(page);
    await expect(page.getByTestId('turn-marker-bottom-1')).toHaveAttribute('data-current', 'true');
    const s1 = await state(page);
    if (s1.turn!.phase === 'disaster') await page.getByTestId('face-disaster-bottom-1').click();
    // A new day in port: the expedition may march again, and the ship home is still at the rail. It sails.
    await expect(page.getByTestId('move-prompt-bottom-1')).toBeVisible();
    await page.getByTestId('sail-home-bottom-1').click();
    await expect(page.getByTestId('sail-notice-bottom-1')).toBeVisible();

    await steps.step('sails-home', {
      description: 'Next turn the ship is tapped: the expedition is dismissed at Mombasa and the sailing home is told at the edge; no control ends the turn meanwhile, only the undo stands at the rail',
      verifications: [
        { spec: 'The sailing is told, the explorer is homeward bound without an expedition', check: async () => {
          await expect(page.getByTestId('sail-notice-bottom-1')).toHaveText('The explorer sets sail for Europe');
          const e = (await state(page)).explorers.find((x) => x.seat === 'bottom-1')!;
          expect(e.location).toEqual({ kind: 'homeward', port: 'mombasa' });
          expect(e.chart).toBeNull();
        } },
        { spec: 'The turn is still the seat\'s; the rail has the undo and nothing that ends the turn', check: async () => {
          await expect(page.getByTestId('turn-marker-bottom-1')).toHaveAttribute('data-current', 'true');
          await expect(page.getByTestId('end-turn-bottom-1')).toHaveCount(0);
          await expect(page.getByTestId('undo-bottom-1')).toBeVisible();
        } }
      ]
    });

    await page.evaluate(() => window.dispatchEvent(new Event('sail-notice:next')));
    await expect(page.getByTestId('turn-marker-top-1')).toHaveAttribute('data-current', 'true');

    await steps.step('turn-ended', {
      description: 'The sailing told, the turn ended by itself and the next seat plays',
      verifications: [
        { spec: 'No sailing is told any more and the turn is the other seat\'s, with no tap on an end-turn control', check: async () => {
          await expect(page.locator('[data-testid^="sail-notice-"]')).toHaveCount(0);
          expect((await state(page)).turn!.current).toBe('top-1');
          expect((await state(page)).diagnostics).toEqual([]);
        } }
      ]
    });

    steps.generateDocs();
  });
});
