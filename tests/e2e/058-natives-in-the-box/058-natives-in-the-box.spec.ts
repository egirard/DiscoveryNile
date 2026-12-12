import { test, expect, type Page } from '@playwright/test';
import { TestStepHelper } from '../helpers/test-step-helper';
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
  await expect(page.getByTestId(`chart-summary-${seat}`)).toBeVisible();
}
type Box = { x: number; y: number; width: number; height: number };
const apart = (a: Box, b: Box) => a.x >= b.x + b.width || a.x + a.width <= b.x || a.y >= b.y + b.height || a.y + a.height <= b.y;

test.describe('058 - A meeting with natives in the box', () => {
  test('the box beside the hex opens the meeting with how to approach, in brief, and every die of it says how many the natives are', async ({ page }, testInfo) => {
    const steps = new TestStepHelper(page, testInfo);
    steps.setMetadata(
      'A meeting with natives in the box',
      'The box beside the hex follows a meeting with natives from its first step (prompt 120). Before any die, it asks "How to approach?" with the five policies in brief, while the full list with what each policy means stands at the player\'s edge, where the choice is made. The policy chosen is marked in the box like a die\'s row, and each ask that follows has its column there: are they hostile, do they attack, and the rest of the fight. Every one of these columns says under its title how many the natives are, "Tribe 1: 12 warriors", so the player need not look for the tribe again while reckoning the dice.'
    );

    // Seed 18 (scenario 016): the step from Mombasa into c24r12 finds tribe 1 of 12 warriors with the table's own
    // dice. Physical dice are then switched on, so the dice of the meeting are asked for. The columns answered are
    // kept in the box (`roll-box=hold`) to be looked at.
    await page.goto('/table/?new=1&gameId=ABCDE&seed=18&dice=6,6,6,6,1,1,1,1,6,2,1,1&dice-natives=1,2,3,4,5&dice-hunting=1,1&roll-box=hold');
    await commission(page, 'bottom-1');
    await commission(page, 'top-1');
    await page.getByTestId('start-game').click();
    await page.getByTestId('sail-bottom-1').click();
    await page.getByTestId('choose-port-mombasa').click();
    await passTurn(page);
    await passTurn(page);
    await passTurn(page);
    await expect(page.getByTestId('board-token-bottom-1')).toHaveAttribute('data-hex', 'c25r12');
    await outfit(page, 'bottom-1', { askaris: 5, bearers: 6, food: 60 });
    await page.getByTestId('move-target-c24r12').click();
    await expect(page.getByTestId('board-token-bottom-1')).toHaveAttribute('data-hex', 'c24r12');
    await expect(page.getByTestId('policy-panel-bottom-1')).toBeVisible();
    await page.evaluate(() => window.dispatchEvent(new Event('roll-box:next'))); // the step's own columns are let go

    await steps.step('how-to-approach', {
      description: 'Tribe 1, of 12 warriors, is found in c24r12. The box beside the hex asks "How to approach?" with the five policies in brief and the size of the tribe; the full list, with what each policy means, is at the player\'s edge, and a tap on a policy in either place chooses it',
      verifications: [
        { spec: 'The box stands beside c24r12 with the question, the tribe\'s size and the five policies by number', check: async () => {
          await expect(page.getByTestId('roll-box')).toHaveAttribute('data-hex', 'c24r12');
          await expect(page.getByTestId('roll-box')).toHaveAttribute('data-columns', '1');
          await expect(page.getByTestId('roll-box-heading-0')).toHaveText('How to approach?');
          await expect(page.getByTestId('roll-box-group-0')).toHaveText('Tribe 1: 12 warriors');
          await expect(page.getByTestId('roll-box-hint-0')).toHaveText('tap one here, or at your edge');
          const brief = ['Defensive stand', 'Retreat', 'Show of force', 'Ignore them', 'Friendly approach'];
          for (const [i, text] of brief.entries()) await expect(page.getByTestId(`roll-row-0-${i + 1}`)).toHaveText(new RegExp(`^${i + 1}\\s*${text}\\s*$`));
          await expect(page.getByTestId('roll-box-col-0')).toHaveAttribute('data-choice', 'true');
        } },
        { spec: 'Each policy in the box is a control to tap, as large as a touch needs', check: async () => {
          for (const n of [1, 2, 3, 4, 5]) await expect(page.getByTestId(`roll-choice-0-${n}`)).toBeVisible();
          const row = (await page.getByTestId('roll-choice-0-3').boundingBox())!;
          expect(row.height).toBeGreaterThanOrEqual(44);
        } },
        { spec: 'The full list is at the edge, clear of the box, and the choice may be made there too', check: async () => {
          for (const n of [1, 2, 3, 4, 5]) await expect(page.getByTestId(`policy-${n}-bottom-1`)).toBeVisible();
          const box = (await page.getByTestId('roll-box').boundingBox())!;
          const panel = (await page.getByTestId('policy-panel-bottom-1').boundingBox())!;
          expect(apart(box, panel)).toBe(true);
        } }
      ]
    });

    // Physical dice from here: the dice of the meeting are asked for.
    await page.getByTestId('options-se').click();
    await page.getByTestId('dice-mode-real').click();
    await page.getByTestId('options-close').click();
    // The policy is tapped in the box itself (prompt 125).
    await page.getByTestId('roll-choice-0-3').click();
    await expect(page.getByTestId('dice-ask-bottom-1')).toContainText('Are they hostile?');
    const size = async (i: number) => { const b = (await page.getByTestId(`roll-box-col-${i}`).boundingBox())!; return { w: Math.round(b.width), h: Math.round(b.height) }; };
    const place = async (i: number) => { const b = (await page.getByTestId(`roll-box-col-${i}`).boundingBox())!; return { x: Math.round(b.x), y: Math.round(b.y) }; };
    const hostileAsked = { ...(await size(1)), ...(await place(1)) };

    await steps.step('are-they-hostile', {
      description: 'A show of force is tapped in the box: the policy is marked in its column, which stands back, and beside it the box asks "Are they hostile?" for three dice, the size of the tribe under the title',
      verifications: [
        { spec: 'The policy chosen is marked like a die\'s row, with no die drawn for it', check: async () => {
          await expect(page.getByTestId('roll-box')).toHaveAttribute('data-columns', '2');
          await expect(page.getByTestId('roll-box-heading-0')).toHaveText('How to approach?');
          await expect(page.getByTestId('roll-row-0-3')).toHaveAttribute('data-chosen', 'true');
          await expect(page.getByTestId('roll-row-0-5')).toHaveAttribute('data-chosen', 'false');
          await expect(page.getByTestId('roll-box-dice-0')).toHaveCount(0);
          await expect(page.getByTestId('roll-box-col-0')).toHaveAttribute('data-past', 'true');
        } },
        { spec: 'The ask in hand is whether they are hostile, and it says how many they are', check: async () => {
          await expect(page.getByTestId('roll-box-heading-1')).toHaveText(/^Are they hostile\?/);
          await expect(page.getByTestId('roll-box-group-1')).toHaveText('Tribe 1: 12 warriors');
          await expect(page.getByTestId('roll-box-col-1')).toHaveAttribute('data-live', 'true');
        } },
        { spec: 'The three dice to come have their places drawn already, and the policies can no longer be tapped', check: async () => {
          await expect(page.getByTestId('roll-box-awaited-1')).toHaveAttribute('data-count', '3');
          await expect(page.locator('[data-testid^="roll-choice-"]')).toHaveCount(0);
          expect(await size(0)).toEqual(await size(1));
        } }
      ]
    });

    // Three sixes: 18, over anything the modifiers allow. Hostile.
    await tap(page, 'die-face-6-bottom-1', 3);
    await expect(page.getByTestId('dice-ask-bottom-1')).toContainText('Do they attack?');

    await steps.step('do-they-attack', {
      description: 'Three sixes: hostile. The dice and what they came to stay in their column, and the box asks the next step of the meeting, "Do they attack?", again with the size of the tribe',
      verifications: [
        { spec: 'The hostility dice are kept with their verdict, the tribe\'s size still under the title', check: async () => {
          await expect(page.getByTestId('roll-box-heading-0')).toHaveText(/^Are they hostile\?/);
          await expect(page.getByTestId('roll-box-group-0')).toHaveText('Tribe 1: 12 warriors');
          await expect(page.getByTestId('roll-box-col-0')).toHaveAttribute('data-rolled', '6,6,6');
          await expect(page.getByTestId('roll-box-result-0')).toContainText('Hostile');
        } },
        { spec: 'The column answered is the size it was when asked, its dice in the places drawn for them, and the next ask stands where it stood', check: async () => {
          expect(await size(0)).toEqual({ w: hostileAsked.w, h: hostileAsked.h });
          expect(await size(1)).toEqual({ w: hostileAsked.w, h: hostileAsked.h });
          expect(await place(1)).toEqual({ x: hostileAsked.x, y: hostileAsked.y });
        } },
        { spec: 'The next ask of the meeting has its column, with the faces of its die and the size of the tribe', check: async () => {
          await expect(page.getByTestId('roll-box-heading-1')).toHaveText('Do they attack? Roll a D6');
          await expect(page.getByTestId('roll-box-group-1')).toHaveText('Tribe 1: 12 warriors');
          await expect(page.getByTestId('roll-row-1-6')).toBeVisible();
          expect((await state(page)).diagnostics).toEqual([]);
        } }
      ]
    });

    steps.generateDocs();
  });
});
