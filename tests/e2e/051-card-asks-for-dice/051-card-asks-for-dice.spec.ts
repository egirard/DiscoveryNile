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

test.describe('051 - A card that asks for dice', () => {
  test('a disaster card applied makes way for the dice it asks for: the rhino\'s charge is shot at with nothing lying over the ask', async ({ page }, testInfo) => {
    const steps = new TestStepHelper(page, testInfo);
    steps.setMetadata(
      'A card that asks for dice',
      'A disaster card is read in full at the player\'s edge before it applies. Some cards then ask for dice: card 23, a rhino charging, is shot at by the explorer and each askari, a die a shot, charge after charge. With physical dice the game stands at the card until those dice are in, and the card used to stay where it was, over the dice asked for (prompt 110). Applied, the card now makes way: the ask stands alone at the edge, and when the last die is in the turn goes on.'
    );

    // Seed 194: bottom-1 holds a free ticket to Kilwa, marches one hex to c23r19, and the card of its next turn is 23.
    // The hunt's die is scripted (4); physical dice are switched on once the march is made.
    await page.goto('/table/?new=1&gameId=ABCDE&seed=194&dice=6,6,6,6,1,1,1,1&dice-hunting=4,4,4,4');
    await commission(page, 'bottom-1');
    await commission(page, 'top-1');
    await page.getByTestId('start-game').click();
    await takeCards(page);
    expect((await state(page)).turn!.current).toBe('bottom-1');
    await page.getByTestId('sail-bottom-1').click();
    await page.getByTestId('destination-kilwa-bottom-1').click();
    await passTurn(page);
    await passTurn(page);
    await passTurn(page);
    await expect(page.getByTestId('board-token-bottom-1')).toHaveAttribute('data-hex', 'c23r18');
    await outfit(page, 'bottom-1', { askaris: 2, bearers: 8, food: 60 });
    await page.getByTestId('move-target-c23r19').click();
    await expect(page.getByTestId('board-token-bottom-1')).toHaveAttribute('data-hex', 'c23r19');
    await page.getByTestId('options-se').click();
    await page.getByTestId('dice-mode-real').click();
    await expect(page.getByTestId('dice-mode-real')).toHaveAttribute('aria-checked', 'true');
    await page.getByTestId('options-close').click();
    await pressEndTurn(page, 'bottom-1');
    await expect(page.getByTestId('turn-marker-top-1')).toHaveAttribute('data-current', 'true');
    const s = await state(page);
    if (s.turn!.phase === 'discard') await page.getByTestId(`europe-card-${s.explorers.find((e) => e.seat === 'top-1')!.hand[0]}-top-1`).click();
    await pressEndTurn(page, 'top-1');
    await expect(page.getByTestId('disaster-panel-bottom-1')).toBeVisible();

    await steps.step('card-read', {
      description: 'The turn opens on card 23: a rhino charges. The card is read in full at the edge, over the held table, with the control that applies it',
      verifications: [
        { spec: 'The card shown is 23 and it applies where the expedition is camped; no dice are asked for yet', check: async () => {
          await expect(page.getByTestId('disaster-number-bottom-1')).toHaveText('23');
          await expect(page.getByTestId('disaster-panel-bottom-1')).toHaveAttribute('data-applies', 'true');
          await expect(page.getByTestId('dice-ask-bottom-1')).toHaveCount(0);
          expect((await state(page)).turn).toMatchObject({ current: 'bottom-1', phase: 'disaster' });
        } }
      ]
    });

    await page.getByTestId('face-disaster-bottom-1').click();
    await expect(page.getByTestId('dice-ask-bottom-1')).toBeVisible();

    await steps.step('dice-asked', {
      description: 'The card is applied and asks for its first die, the explorer\'s shot at the charging rhino. The card has made way: the ask stands alone at the edge, nothing over it',
      verifications: [
        { spec: 'The shot has its column in the box beside the expedition\'s hex (prompt 114): six faces, only a 6 a kill', check: async () => {
          await expect(page.getByTestId('roll-box')).toHaveAttribute('data-columns', '1');
          await expect(page.getByTestId('roll-box-heading-0')).toContainText('shoots at the charge');
          await expect(page.locator('[data-testid="roll-box-col-0"] li .what')).toHaveText(['A miss', 'A miss', 'A miss', 'A miss', 'A miss', 'A kill']);
        } },
        { spec: 'The explorer\'s shot is asked for, and the game still stands at the card until the dice are in', check: async () => {
          await expect(page.getByTestId('dice-ask-bottom-1')).toContainText('The explorer shoots at the charge 1: Roll a D6');
          const s = await state(page);
          expect(s.turn).toMatchObject({ current: 'bottom-1', phase: 'disaster' });
          expect(s.awaiting).toMatchObject({ seat: 'bottom-1', count: 1 });
          expect(s.awaiting!.event.type).toBe('disaster/faced');
        } },
        { spec: 'The card and its scrim are gone, and the ask is what a tap at its place reaches', check: async () => {
          await expect(page.getByTestId('disaster-panel-bottom-1')).toHaveCount(0);
          await expect(page.getByTestId('disaster-scrim')).toHaveCount(0);
          const box = (await page.getByTestId('dice-ask-bottom-1').boundingBox())!;
          const top = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('[data-testid^="dice-edge-"]')?.getAttribute('data-testid') ?? null, { x: box.x + box.width / 2, y: box.y + box.height / 2 });
          expect(top).toBe('dice-edge-bottom-1');
        } }
      ]
    });

    await page.getByTestId('die-face-1-bottom-1').click();
    await expect(page.getByTestId('dice-ask-bottom-1')).toContainText('An askari shoots');

    await steps.step('shots', {
      description: 'The explorer misses (1): the first askari\'s shot is asked for, the shot so far read back in the panel, and still no card lies over it',
      verifications: [
        { spec: 'One die is in for the card and the next is asked for', check: async () => {
          const a = (await state(page)).awaiting!;
          expect(a.rolled.map((r) => r.values)).toEqual([[1]]);
          await expect(page.getByTestId('disaster-panel-bottom-1')).toHaveCount(0);
        } }
      ]
    });

    await page.getByTestId('die-face-6-bottom-1').click();
    await expect.poll(async () => (await state(page)).turn!.phase).toBe('act');

    await steps.step('rhino-shot', {
      description: 'The first askari\'s 6 kills the rhino on its first charge. The rhino dead, the second askari does not shoot (prompt 119): no more dice are asked for, the card is done with, nobody is lost, and the turn goes on',
      verifications: [
        { spec: 'The game is past the card with nothing awaited, and the expedition is whole', check: async () => {
          const s = await state(page);
          expect(s.awaiting).toBeNull();
          expect(s.turn).toMatchObject({ current: 'bottom-1', phase: 'act' });
          expect(s.explorers.find((e) => e.seat === 'bottom-1')!.chart).toMatchObject({ askaris: 2, bearers: 8 });
          expect(s.turn!.log.find((r) => r.kind === 'disaster')!.outcome).toContain('the rhino is shot on charge 1');
          // Two askaris and the explorer could shoot; only two dice were thrown, the kill the last of them.
          expect(s.turn!.log.find((r) => r.kind === 'disaster')!.rolls.map((r) => r.value)).toEqual([1, 6]);
          expect(s.diagnostics).toEqual([]);
        } },
        { spec: 'No card and no scrim of it are on the table', check: async () => {
          await expect(page.getByTestId('disaster-panel-bottom-1')).toHaveCount(0);
          await expect(page.getByTestId('disaster-scrim')).toHaveCount(0);
        } }
      ]
    });

    steps.generateDocs();
  });
});
