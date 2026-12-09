import { test, expect, type Page } from '@playwright/test';
import { TestStepHelper } from '../helpers/test-step-helper';
import { endTurnFromRail } from '../helpers/turn';

async function commission(page: Page, seat: string) {
  await page.getByTestId(`seat-join-${seat}`).click();
  await page.getByTestId(`commission-${seat}`).click();
  await expect(page.getByTestId(`explorer-token-${seat}`)).toBeVisible();
}

const state = (page: Page) => page.evaluate(() => window.__TABLETOP__!.getState());

async function endTurn(page: Page, seat: string) {
  await endTurnFromRail(page, seat);
  await expect(page.getByTestId(`turn-marker-${seat}`)).toHaveAttribute('data-current', 'false');
}
/** The two seconds a card dealt lies face down are held in this scenario (`?card-flip=hold`): this lets them pass. */
async function twoSecondsPass(page: Page, seat: string) {
  await expect(page.locator(`[data-testid="europe-row-${seat}"] [data-face="down"]`)).toHaveCount(1);
  await page.evaluate(() => window.dispatchEvent(new Event('card-flip:next')));
  await expect(page.getByTestId(`europe-turn-${seat}`)).toHaveAttribute('data-stage', 'ready');
}
const dollars = (texts: string[]) => texts.reduce((sum, t) => sum + Number(t.replace('$', '')), 0);

test.describe('007 - A turn in Europe', () => {
  test('a Europe turn shows the hand in a row with its worth, deals a card face down that turns up at a tap or by itself, then waits at one tap; a hand over the limit is trimmed first', async ({ page }, testInfo) => {
    const steps = new TestStepHelper(page, testInfo);
    steps.setMetadata(
      'A turn in Europe',
      'Each turn an explorer stays in Europe is played in a panel at the player\'s edge (prompt 105): the cards held lie in a single row with their worth in a circle at the bottom left. Expired free tickets are discarded; a hand above five is trimmed first, a tap a card; then one card is dealt face down at the end of the row. It turns up when tapped, or by itself after two seconds, and until then nothing on the table says what it is. With every card up the panel offers the ship (to sail) and the hourglass (to wait), and the hourglass ends the turn at a single tap.'
    );

    // The two seconds are held so the scenario can look at the card lying face down; `card-flip:next` lets them pass.
    await page.goto('/table/?new=1&gameId=ABCDE&seed=1234&card-flip=hold');
    await commission(page, 'bottom-1');
    await commission(page, 'top-1');
    await page.getByTestId('start-game').click();
    const s0 = await state(page);
    const first = s0.turn!.current;
    const second = first === 'bottom-1' ? 'top-1' : 'bottom-1';
    const drawn = s0.explorers.find((e) => e.seat === first)!.hand.at(-1)!;
    const row = page.getByTestId(`europe-row-${first}`);

    await steps.step('row-and-card-dealt-face-down', {
      description: 'The first player\'s turn begins: the five cards held lie in one row at the edge with their worth in a circle, and the turn\'s card is dealt face down at the end of the row; neither the rail nor the turn\'s record says what it is, and there is nothing to do but turn it',
      verifications: [
        { spec: 'The current seat holds six cards and the other five; the draw pile is 37', check: async () => {
          await expect(page.getByTestId(`hand-${first}`)).toHaveAttribute('data-count', '6');
          await expect(page.getByTestId(`hand-${second}`)).toHaveAttribute('data-count', '5');
          await expect(page.getByTestId('deck')).toHaveAttribute('data-count', '37');
        } },
        { spec: 'The panel holds the six cards in a single row: five face up, and the card just dealt, the last, face down', check: async () => {
          await expect(page.getByTestId(`europe-turn-${first}`)).toHaveAttribute('data-stage', 'dealt');
          await expect(page.getByTestId(`europe-turn-${first}`)).toHaveAttribute('data-count', '6');
          await expect(row.locator('[data-face="up"]')).toHaveCount(5);
          await expect(row.locator('[data-face="down"]')).toHaveCount(1);
          await expect(page.getByTestId(`europe-card-${drawn}-${first}`)).toHaveAttribute('data-face', 'down');
          const boxes = await row.locator('[data-testid^="europe-card-"]').evaluateAll((els) => els.map((el) => el.getBoundingClientRect()).map((r) => ({ x: r.left, y: r.top })));
          expect(new Set(boxes.map((b) => Math.round(b.y))).size).toBe(1);
          expect(new Set(boxes.map((b) => Math.round(b.x))).size).toBe(6);
        } },
        { spec: 'The circle tells the worth of the cards that are up, and the rail agrees: the card face down is not counted, shown or named', check: async () => {
          const up = dollars(await row.locator('[data-face="up"][data-kind="money"] .amount').allTextContents());
          await expect(page.getByTestId(`europe-total-${first}`)).toHaveText(`$${up}`);
          await expect(page.getByTestId(`money-${first}`)).toHaveText(`$${up}`);
          await expect(page.getByTestId(`card-${drawn}-${first}`)).toHaveAttribute('data-face', 'down');
          await expect(page.getByTestId(`action-note-${first}`)).toHaveText('a card is dealt, face down');
        } },
        { spec: 'Neither the ship nor the hourglass is offered yet, at the panel or at the rail, and no discard is asked', check: async () => {
          await expect(page.locator('[data-testid^="end-turn-"]')).toHaveCount(0);
          await expect(page.locator('[data-testid^="sail-"]')).toHaveCount(0);
          await expect(page.locator('[data-testid^="discard-prompt-"]')).toHaveCount(0);
        } },
        { spec: 'The other seat, not on turn, still has the hand it was dealt waiting in full at its edge, and the roll for first player as its latest line', check: async () => {
          await expect(page.getByTestId(`donations-${second}`)).toHaveAttribute('data-count', '5');
          await expect(page.locator('[data-testid^="europe-turn-"]:not([data-testid*="edge"])')).toHaveCount(1);
          await expect(page.getByTestId(`roll-first-player-${second}`)).toHaveAttribute('data-outcome', `${first} first`);
        } }
      ]
    });

    await page.getByTestId(`europe-card-${drawn}-${first}`).click();

    await steps.step('card-turned-up-by-a-tap', {
      description: 'The card is tapped and turns up; with every card exposed the panel offers the ship and the hourglass at its foot, and the circle counts the whole hand',
      verifications: [
        { spec: 'Every card of the row is face up and the card drawn is named in the turn\'s record', check: async () => {
          await expect(page.getByTestId(`europe-turn-${first}`)).toHaveAttribute('data-stage', 'ready');
          await expect(row.locator('[data-face="up"]')).toHaveCount(6);
          await expect(row.locator('[data-face="down"]')).toHaveCount(0);
          await expect(page.getByTestId(`action-note-${first}`)).toHaveText(/^drew /);
        } },
        { spec: 'The circle and the rail total the money of the six cards', check: async () => {
          const s = await state(page);
          const all = dollars(await page.locator(`[data-testid^="card-"][data-testid$="-${first}"][data-kind="money"] .amount`).allTextContents());
          expect(s.explorers.find((e) => e.seat === first)!.hand).toHaveLength(6);
          await expect(page.getByTestId(`europe-total-${first}`)).toHaveText(`$${all}`);
          await expect(page.getByTestId(`money-${first}`)).toHaveText(`$${all}`);
        } },
        { spec: 'The ship and the hourglass stand in the panel, below the row at its right, the circle at the far left; the rail offers neither', check: async () => {
          const panel = page.getByTestId(`europe-turn-${first}`);
          await expect(panel.getByTestId(`sail-${first}`)).toBeVisible();
          await expect(panel.getByTestId(`end-turn-${first}`)).toHaveAttribute('data-icon', 'hourglass');
          await expect(page.locator('[data-testid^="end-turn-"]')).toHaveCount(1);
          await expect(page.getByTestId(`turn-controls-${first}`).locator('button')).toHaveCount(0);
          const [r, w, t] = await Promise.all([row.boundingBox(), panel.getByTestId(`end-turn-${first}`).boundingBox(), page.getByTestId(`europe-total-${first}`).boundingBox()]);
          if (first === 'bottom-1') {
            expect(w!.y).toBeGreaterThanOrEqual(r!.y + r!.height - 1);
            expect(t!.x + t!.width).toBeLessThan(w!.x); // the worth at the far left, sail and wait at the right (prompt 120)
            expect(Math.abs(t!.x - r!.x)).toBeLessThan(2);
            expect(t!.y + t!.height).toBeGreaterThanOrEqual(w!.y + w!.height - 1);
          }
        } }
      ]
    });

    await page.getByTestId(`end-turn-${first}`).click();
    await expect(page.getByTestId(`turn-marker-${second}`)).toHaveAttribute('data-current', 'true');

    await steps.step('waited-at-one-tap', {
      description: 'One tap on the hourglass and the turn has passed, with no confirmation asked: the next player\'s hand lies in its row at the opposite edge, a card dealt face down at its end',
      verifications: [
        { spec: 'The second seat is current in round 1 and nothing asks to be confirmed', check: async () => {
          const s = await state(page);
          expect(s.turn).toMatchObject({ current: second, round: 1, phase: 'act' });
          await expect(page.locator('[data-testid^="confirm-end-turn-"]')).toHaveCount(0);
          await expect(page.getByTestId('deck')).toHaveAttribute('data-count', '36');
        } },
        { spec: 'Its panel has taken the place of the hand that waited at its edge: six cards, the last face down; the first seat\'s panel is gone', check: async () => {
          await expect(page.getByTestId(`europe-turn-${second}`)).toHaveAttribute('data-stage', 'dealt');
          await expect(page.getByTestId(`europe-turn-${second}`)).toHaveAttribute('data-count', '6');
          await expect(page.locator(`[data-testid="europe-row-${second}"] [data-face="down"]`)).toHaveCount(1);
          await expect(page.getByTestId(`donations-${second}`)).toHaveCount(0);
          await expect(page.getByTestId(`europe-turn-${first}`)).toHaveCount(0);
          await expect(page.locator('[data-testid^="roll-first-player-"]')).toHaveCount(0);
        } }
      ]
    });

    await twoSecondsPass(page, second);

    await steps.step('card-turns-up-by-itself', {
      description: 'The second player leaves the card alone: after its two seconds it turns up by itself, and the ship and the hourglass are offered',
      verifications: [
        { spec: 'No card is face down, the card is named in the record, and the hourglass stands in the second seat\'s panel', check: async () => {
          await expect(page.locator(`[data-testid="europe-row-${second}"] [data-face="down"]`)).toHaveCount(0);
          await expect(page.locator(`[data-testid="europe-row-${second}"] [data-face="up"]`)).toHaveCount(6);
          await expect(page.getByTestId(`action-note-${second}`)).toHaveText(/^drew /);
          await expect(page.getByTestId(`end-turn-${second}`)).toHaveAttribute('data-icon', 'hourglass');
          const events = await page.evaluate(() => window.__TABLETOP__!.getEvents().map((e) => e.type));
          expect(events.filter((t) => t === 'turn/ended')).toHaveLength(1);
        } }
      ]
    });

    const s1 = await state(page);
    const openingTickets = s1.explorers.find((e) => e.seat === first)!.hand.filter((id) => isTicket(id));
    await endTurn(page, second);

    await steps.step('ticket-expires', {
      description: 'Round two: the first player\'s unused free tickets from the deal were discarded before the turn\'s card was dealt, so the row is shorter',
      verifications: [
        { spec: 'It is round 2 at the first seat; the opening tickets are in the discard pile and neither in the hand nor in the row', check: async () => {
          const s = await state(page);
          expect(s.turn).toMatchObject({ current: first, round: 2 });
          expect(openingTickets.length).toBeGreaterThan(0);
          for (const id of openingTickets) {
            expect(s.deck!.discard).toContain(id);
            await expect(page.getByTestId(`card-${id}-${first}`)).toHaveCount(0);
            await expect(page.getByTestId(`europe-card-${id}-${first}`)).toHaveCount(0);
          }
          await expect(page.getByTestId(`europe-turn-${first}`)).toHaveAttribute('data-count', String(s.explorers.find((e) => e.seat === first)!.hand.length));
          // The discards are not shown on the table (prompt 95): they go back under the deck.
          await expect(page.getByTestId('deck-discard')).toHaveCount(0);
        } }
      ]
    });

    // Keep taking turns until a hand exceeds the limit at the start of a turn (bounded; deterministic for the seed).
    for (let i = 0; i < 12; i++) {
      const s = await state(page);
      if (s.turn!.phase === 'discard') break;
      await twoSecondsPass(page, s.turn!.current);
      await endTurn(page, s.turn!.current);
    }
    const sd = await state(page);
    expect(sd.turn!.phase).toBe('discard');
    const seat = sd.turn!.current;
    const over = sd.explorers.find((e) => e.seat === seat)!.hand;

    await steps.step('hand-limit', {
      description: 'A seat starts its turn with six cards: the panel asks for one to be discarded, a single tap on a card of the row, before the turn\'s card is dealt',
      verifications: [
        { spec: 'The panel says how many to discard, every card of the row is a control, and nothing is dealt yet', check: async () => {
          expect(over.length).toBe(6);
          await expect(page.getByTestId(`europe-turn-${seat}`)).toHaveAttribute('data-stage', 'discard');
          await expect(page.getByTestId(`europe-heading-${seat}`)).toHaveText('Over five cards: tap one to discard');
          await expect(page.locator(`[data-testid="europe-row-${seat}"] button[data-face="up"]`)).toHaveCount(6);
          await expect(page.locator(`[data-testid="europe-row-${seat}"] [data-face="down"]`)).toHaveCount(0);
        } },
        { spec: 'The rail shows the discard prompt, and neither the ship nor the hourglass is offered', check: async () => {
          await expect(page.getByTestId(`discard-prompt-${seat}`)).toBeVisible();
          await expect(page.locator('[data-testid^="end-turn-"]')).toHaveCount(0);
          await expect(page.locator('[data-testid^="sail-"]')).toHaveCount(0);
        } }
      ]
    });

    await page.getByTestId(`europe-card-${over[0]}-${seat}`).click();
    await expect(page.getByTestId(`europe-turn-${seat}`)).toHaveAttribute('data-stage', 'dealt');

    await steps.step('discarded-and-dealt', {
      description: 'One tap: the card went to the discard pile and the turn\'s card is dealt face down into the row at once',
      verifications: [
        { spec: 'The chosen card is gone from the row and the hand, which is back to six with the new card face down at its end', check: async () => {
          await expect(page.getByTestId(`europe-card-${over[0]}-${seat}`)).toHaveCount(0);
          await expect(page.getByTestId(`card-${over[0]}-${seat}`)).toHaveCount(0);
          await expect(page.getByTestId(`hand-${seat}`)).toHaveAttribute('data-count', '6');
          await expect(page.locator(`[data-testid="europe-row-${seat}"] [data-face="down"]`)).toHaveCount(1);
          const s = await state(page);
          expect(s.turn!.phase).toBe('act');
          expect(s.deck!.discard).toContain(over[0]);
          await expect(page.getByTestId(`europe-card-${s.explorers.find((e) => e.seat === seat)!.hand.at(-1)}-${seat}`)).toHaveAttribute('data-face', 'down');
          expect(s.diagnostics).toEqual([]);
        } }
      ]
    });

    await twoSecondsPass(page, seat);
    await expect(page.getByTestId(`end-turn-${seat}`)).toBeVisible();

    steps.generateDocs();
  });
});

function isTicket(id: string): boolean {
  // Ticket card numbers from the deck CSV (docs/rules-reference).
  return [2, 15, 22, 30, 31, 32, 33, 34, 35, 36, 39, 43].includes(Number(id.replace('card-', '')));
}
