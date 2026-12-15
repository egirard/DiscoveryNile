import { test, expect, type Page } from '@playwright/test';
import { TestStepHelper } from '../helpers/test-step-helper';
import { takeCards } from '../helpers/cards';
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

// Two canoes paddled by fourteen bearers, seven a canoe, as in scenario 039.
const CANOES = { canoes: 2, bearers: 14, askaris: 4, food: 60, gifts: 20 };
/** Let the last result's column go, as the next result would. */
const boxNext = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event('roll-box:next')));
const apart = (a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) => a.x >= b.x + b.width || a.x + a.width <= b.x || a.y >= b.y + b.height || a.y + a.height <= b.y;

test.describe('055 - Every ask of a turn in the box', () => {
  test('the dice of a turn that are not for a new hex have the box too: the evening\'s hunt stands beside the hex the expedition camps in, its six faces and what each bags, and keeps the die thrown', async ({ page }, testInfo) => {
    const steps = new TestStepHelper(page, testInfo);
    steps.setMetadata(
      'Every ask of a turn in the box',
      'The box beside the hex is not only for the step into a new hex and the meeting with its natives (prompt 114): every ask of a turn thrown while the expedition is in a hex opens its column there, beside the hex the expedition stands in. Here the turn ends on the Niger and the evening\'s hunt is asked for: the box lists the six faces of the hunt\'s die with what each would bag, and the die thrown, keeps its row marked. The dice of a disaster card and of the sick are shown the same way (scenarios 051 and 047). The direction dice stay on the board, and a roll thrown in Europe, for first player, has no hex to stand beside. The box can be dragged aside to see the board it covers (prompt 129), and a tap that does not drag it goes through to the board.'
    );

    // The setting of scenario 053 (seed 60): canoes up the Niger from Brass to c2r6, physical dice switched on there.
    await page.goto('/table/?new=1&gameId=ABCDE&seed=60&dice=6,6,6,6,1,1,1,1&roll-box=300');
    await commission(page, 'bottom-1');
    await commission(page, 'top-1');
    await page.getByTestId('start-game').click();
    await takeCards(page);
    await page.getByTestId('sail-bottom-1').click();
    await page.getByTestId('choose-port-brass').click();
    await passTurn(page);
    await passTurn(page);
    await passTurn(page);
    await expect(page.getByTestId('board-token-bottom-1')).toHaveAttribute('data-hex', 'c2r8');
    await outfit(page, 'bottom-1', CANOES);
    await page.getByTestId('move-target-c2r7').click();
    await page.getByTestId('move-target-c2r6').click();
    await expect(page.getByTestId('board-token-bottom-1')).toHaveAttribute('data-hex', 'c2r6');
    await page.getByTestId('options-se').click();
    await page.getByTestId('dice-mode-real').click();
    await page.getByTestId('options-close').click();
    await passTurn(page);
    await expect(page.getByTestId('dice-ask-bottom-1')).toContainText('Hunt: Roll a D6');
    await expect(page.getByTestId('roll-box')).toBeVisible();

    await steps.step('hunt-asked', {
      description: 'The turn ends at c2r6 and the hunt is asked for. The box stands beside the hex the expedition camps in, with the hunt\'s six faces and what each would bag',
      verifications: [
        { spec: 'The box is beside the expedition\'s own hex, for the seat that throws, with the hunt as its one column', check: async () => {
          const s = await state(page);
          expect(s.awaiting!.event.type).toBe('turn/ended');
          const box = page.getByTestId('roll-box');
          await expect(box).toHaveAttribute('data-hex', 'c2r6');
          await expect(box).toHaveAttribute('data-seat', 'bottom-1');
          await expect(box).toHaveAttribute('data-columns', '1');
          await expect(page.getByTestId('roll-box-heading-0')).toHaveText('Hunt: Roll a D6');
          await expect(page.locator('[data-testid="roll-box-col-0"] li')).toHaveCount(6);
          await expect(page.locator('[data-testid^="roll-row-0-"][data-chosen="true"]')).toHaveCount(0);
        } },
        { spec: 'The ask at the edge is still there to throw for, clear of the box and of the hex', check: async () => {
          const panel = (await page.getByTestId('dice-edge-bottom-1').boundingBox())!;
          expect(apart((await page.getByTestId('roll-box').boundingBox())!, panel)).toBe(true);
          expect(apart((await page.getByTestId('hex-c2r6').boundingBox())!, panel)).toBe(true);
        } }
      ]
    });

    await page.getByTestId('die-face-1-bottom-1').click();
    await expect(page.getByTestId('roll-row-0-1')).toHaveAttribute('data-chosen', 'true');
    // Its time as the news over (four seconds at the table, 0.3 s here), the column stays, dimmed (prompt 116).
    await expect(page.getByTestId('roll-box-col-0')).toHaveAttribute('data-past', 'true');
    await expect(page.getByTestId('roll-box-col-0')).toHaveCSS('opacity', '0.6');

    await steps.step('hunt-thrown', {
      description: 'The die is a 1. The hunt\'s column keeps it, the row thrown marked, and after its moment as the news it stays, dimmed, until the next result takes its place',
      verifications: [
        { spec: 'Row 1 is the one marked and nothing more is asked', check: async () => {
          await expect(page.getByTestId('roll-box-col-0')).toHaveAttribute('data-rolled', '1');
          await expect(page.locator('[data-testid^="roll-row-0-"][data-chosen="true"]')).toHaveCount(1);
          const s = await state(page);
          expect(s.awaiting).toBeNull();
          expect(s.diagnostics).toEqual([]);
        } }
      ]
    });

    // The result at the edge read, the box is dragged by its title (prompt 129) to the far side of the table.
    await page.getByTestId('dice-result-ok-bottom-1').click();
    await expect(page.getByTestId('dice-result-scrim')).toHaveCount(0);
    const home = (await page.getByTestId('roll-box').boundingBox())!;
    const title = (await page.getByTestId('roll-box-heading-0').boundingBox())!;
    const grip = { x: title.x + title.width / 2, y: title.y + title.height / 2 };
    await page.mouse.move(grip.x, grip.y);
    await page.mouse.down();
    await page.mouse.move(grip.x + 250, grip.y - 150, { steps: 4 });
    await page.mouse.move(grip.x + 500, grip.y - 300, { steps: 4 });
    await page.mouse.up();

    await steps.step('box-moved-aside', {
      description: 'The box is dragged away from the hexes it covered, by any part of it that is not a choice, and stays where it was put',
      verifications: [
        { spec: 'The box stands where it was dragged, its size and its result as they were, wholly on the table, and the game has not changed', check: async () => {
          const box = page.getByTestId('roll-box');
          await expect(box).toHaveAttribute('data-moved', 'true');
          const b = (await box.boundingBox())!;
          expect(Math.abs(b.x - (home.x + 500))).toBeLessThan(1.5);
          expect(Math.abs(b.y - (home.y - 300))).toBeLessThan(1.5);
          expect(Math.abs(b.width - home.width)).toBeLessThan(1);
          await expect(page.getByTestId('roll-box-col-0')).toHaveAttribute('data-rolled', '1');
          expect((await state(page)).diagnostics).toEqual([]);
        } },
        { spec: 'A tap on the box that does not drag it reaches the hex beneath', check: async () => {
          const b = (await page.getByTestId('roll-box').boundingBox())!;
          await page.evaluate(() => {
            const w = window as unknown as { tapped: string[] };
            w.tapped = [];
            document.addEventListener('click', (e) => w.tapped.push((e.target as Element).closest('[data-testid^="hex-"], [data-testid="roll-box"]')?.getAttribute('data-testid') ?? ''), { capture: true });
          });
          await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
          const tapped = await page.evaluate(() => (window as unknown as { tapped: string[] }).tapped);
          expect(tapped[0]).toBe('roll-box');
          expect(tapped[1]).toMatch(/^hex-c\d+r\d+$/);
          await expect(page.getByTestId('roll-box')).toBeVisible();
        } }
      ]
    });

    await boxNext(page);
    await expect(page.getByTestId('roll-box')).toHaveCount(0);

    steps.generateDocs();
  });
});
