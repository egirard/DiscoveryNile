import { test, expect, type Page } from '@playwright/test';
import { TestStepHelper } from '../helpers/test-step-helper';
import { endTurnFromRail } from '../helpers/turn';
import { takeCards } from '../helpers/cards';

async function commission(page: Page, seat: string) {
  await page.getByTestId(`seat-join-${seat}`).click();
  await page.getByTestId(`commission-${seat}`).click();
  await expect(page.getByTestId(`explorer-token-${seat}`)).toBeVisible();
}
const state = (page: Page) => page.evaluate(() => window.__TABLETOP__!.getState());
const centre = async (page: Page, id: string, nth = 0) => {
  const b = (await page.getByTestId(id).nth(nth).boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width, h: b.height };
};
/** Let a card held in its turning over (`?card-turn=hold:<t>`) finish. */
const turned = (page: Page) => page.evaluate(() => window.dispatchEvent(new Event('card-turn:next')));
/** Turn over the card lying face down on the seat's turn record, and take the card it shows. */
async function turnOverAndTake(page: Page, seat: string) {
  await page.getByTestId(`card-waiting-${seat}`).click();
  await expect(page.getByTestId(`card-turning-${seat}`)).toBeVisible();
  await turned(page);
  await expect(page.getByTestId(`card-turning-${seat}`)).toHaveCount(0);
  await page.getByTestId(`take-cards-${seat}`).click();
  await expect(page.getByTestId(`take-cards-${seat}`)).toHaveCount(0);
}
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
  await page.getByTestId(`confirm-outfit-yes-${seat}`).click();
  await expect(page.getByTestId(`chart-summary-${seat}`)).toBeVisible();
}

test.describe('049 - Cards drawn', () => {
  test('the deck lies on the table as a deck of cards; a card drawn flies from it face down to its player\'s turn record, waits there, and turns over at a tap; it does not fly while the last turn\'s hunt still stands', async ({ page }, testInfo) => {
    const steps = new TestStepHelper(page, testInfo);
    steps.setMetadata(
      'Cards drawn',
      'The deck is a deck of cards (prompts 95 and 100): a card\'s size, face down, its back the whole card of static/DisasterCard.webp, lying a quarter turn round beside the board and as thick as it is deep in cards. No number stands on it, since nothing in the game turns on how many are left, and the discards are not shown at all. A card drawn flies from the deck to the player who drew it: along an arc, lifted off the table and turning to face that player, face down, to land on that player\'s turn record. There it lies until the player taps it; then it turns over, its words on the hidden side coming round to be read, travelling and growing as it turns into the panel that shows the card at the edge (prompt 102). A draw does not fly while the last turn\'s result, its hunt, still stands at an edge: it waits until that is dismissed. The scenarios\' build has no flight, so every other scenario sees the cards at once; this one stops the cards in the air (`?card-flight=hold:0.47`) and then lets them fly (`?card-flight=60`), holding each card part-way through its turning over (`?card-turn=hold:0.7`).'
    );

    // Seed 863 as scenario 038: bottom-1 first, with the fare to Mombasa.
    await page.goto('/table/?new=1&gameId=ABCDE&seed=863&dice=6,6,6,6,1,1,1,1&first-player-pause=hold&card-flight=hold:0.47');
    await commission(page, 'bottom-1');
    await commission(page, 'top-1');
    await page.getByTestId('start-game').click();
    await expect(page.getByTestId('deck')).toBeVisible();
    await expect(page.getByTestId('card-flight-bottom-1').first()).toBeVisible();

    await steps.step('cards-in-the-air', {
      description: 'The game starts and the hands are dealt: from the deck at the north-east of the board, lying on its end, the cards fly to both seats, each stopped here not quite half-way: off the straight line, larger for being lifted, turning toward the seat it flies to, and face down. The hands dealt are not yet shown at the edges',
      verifications: [
        { spec: 'The deck is a card lying a quarter turn round (three touch targets long, a card\'s shape on its end), shows the back from DisasterCard.webp, no number and no discard pile; its thickness stands for the cards left', check: async () => {
          const s = await state(page);
          const deck = page.getByTestId('deck');
          await expect(deck).toHaveAttribute('data-count', String(s.deck!.draw.length));
          await expect(deck).toHaveAttribute('data-edges', String(Math.min(12, Math.ceil(s.deck!.draw.length / 5))));
          await expect(deck).toHaveAttribute('data-turn', '90');
          await expect(deck).toHaveText('');
          await expect(page.getByTestId('deck-discard')).toHaveCount(0);
          const target = await page.getByTestId('table').evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue('--target')));
          const box = (await deck.boundingBox())!;
          expect(Math.abs(box.height - 3 * target)).toBeLessThan(1);
          expect(Math.abs(box.height / box.width - 825 / 565)).toBeLessThan(0.02);
          expect(await page.getByTestId('deck-top').locator('.back').evaluate((el) => getComputedStyle(el).backgroundImage)).toContain('DisasterCard.webp');
          // The back drawn is turned with the deck: its box on the page is taller than wide.
          const back = (await page.getByTestId('deck-top').locator('.back').boundingBox())!;
          expect(back.height).toBeGreaterThan(back.width * 1.3);
          expect(await page.evaluate(async () => { const i = new Image(); i.src = '/DisasterCard.webp'; await i.decode(); return [i.naturalWidth, i.naturalHeight]; })).toEqual([1024, 765]);
        } },
        { spec: 'A card flies for each card dealt, a sixth to the first player for his turn\'s draw, every one stopped at the same moment of its flight and none turned over', check: async () => {
          const s = await state(page);
          for (const seat of ['bottom-1', 'top-1']) {
            const dealt = s.explorers.find((e) => e.seat === seat)!.unseen.length;
            expect(dealt).toBe(seat === s.starting ? 6 : 5);
            await expect(page.getByTestId(`card-flight-${seat}`)).toHaveCount(dealt);
            await expect(page.getByTestId(`card-flight-${seat}`).first()).toHaveAttribute('data-t', '0.47');
            await expect(page.getByTestId(`card-flight-${seat}`).first().locator('.back')).toBeVisible();
          }
          await expect(page.locator('[data-testid^="card-waiting-"]')).toHaveCount(0);
        } },
        { spec: 'A flying card has left the deck, is larger than the deck\'s cards (lifted), and is turning from the deck\'s quarter turn to its player\'s facing', check: async () => {
          const deck = await centre(page, 'deck');
          for (const seat of ['bottom-1', 'top-1']) {
            const card = await centre(page, `card-flight-${seat}`);
            expect(Math.hypot(card.x - deck.x, card.y - deck.y)).toBeGreaterThan(60);
            expect(Math.max(card.w, card.h)).toBeGreaterThan(deck.h * 1.15);
          }
          // From 90° toward 0° for the bottom seat, toward 180° for the top one.
          const turn = async (seat: string) => Number(await page.getByTestId(`card-flight-${seat}`).first().getAttribute('data-turn'));
          expect(await turn('bottom-1')).toBeGreaterThan(20);
          expect(await turn('bottom-1')).toBeLessThan(80);
          expect(await turn('top-1')).toBeGreaterThan(100);
          expect(await turn('top-1')).toBeLessThan(160);
        } },
        { spec: 'The hands dealt wait unseen at the edges', check: async () => {
          for (const seat of ['bottom-1', 'top-1']) await expect(page.getByTestId(`donations-${seat}`)).toBeHidden();
        } }
      ]
    });

    // The table loaded again with the cards flying in earnest (60 ms): cards drawn before the table looked do not fly
    // again, so the hands are shown at the edges and taken. bottom-1 books passage to Mombasa and ends the turn;
    // top-1's turn opens in Europe with a card drawn.
    await page.goto('/table/?gameId=ABCDE&card-flight=60&card-turn=hold:0.7');
    await expect(page.getByTestId('donations-bottom-1')).toBeVisible();
    await expect(page.locator('[data-testid^="card-flight-"]')).toHaveCount(0);
    await takeCards(page);
    expect((await state(page)).turn!.current).toBe('bottom-1');
    await page.getByTestId('sail-bottom-1').click();
    await page.getByTestId('choose-port-mombasa').click();
    await page.getByTestId('confirm-sail-bottom-1').click();
    await passTurn(page);
    await expect(page.getByTestId('card-waiting-top-1')).toBeVisible();

    await steps.step('face-down-on-the-turn-record', {
      description: 'top-1\'s turn opens with a card drawn: it has flown from the deck and lies face down on top-1\'s turn record at the rail, turned to that player. The card itself is not shown yet',
      verifications: [
        { spec: 'One card lies face down at top-1\'s rail, on the turn record, and nothing is in the air', check: async () => {
          await expect(page.locator('[data-testid^="card-flight-"]')).toHaveCount(0);
          await expect(page.locator('[data-testid^="card-waiting-"]')).toHaveCount(1);
          const card = page.getByTestId('card-waiting-top-1');
          await expect(card).toHaveAttribute('data-count', '1');
          await expect(card).toHaveAttribute('aria-label', 'A card drawn, face down: tap to turn it over');
          await expect(card).toHaveCSS('rotate', '180deg');
          const c = await centre(page, 'card-waiting-top-1');
          const record = await centre(page, 'roll-log-top-1');
          expect(Math.abs(c.x - record.x)).toBeLessThan(3);
          expect(Math.abs(c.y - record.y)).toBeLessThan(3);
        } },
        { spec: 'The card drawn is in the hand by the rules, and waits unseen at the edge until the card is turned', check: async () => {
          const s = await state(page);
          expect(s.turn!.current).toBe('top-1');
          expect(s.explorers.find((e) => e.seat === 'top-1')!.unseen).toHaveLength(1);
          await expect(page.getByTestId('donations-top-1')).toBeHidden();
        } }
      ]
    });

    await page.getByTestId('card-waiting-top-1').click();
    await expect(page.getByTestId('card-turning-top-1')).toBeVisible();

    await steps.step('turning-over', {
      description: 'top-1 taps the card and it turns over (prompt 102), held here seven tenths of the way: what the card says is on its hidden side, read as it comes round, and as it turns the card travels from the turn record and grows toward the panel that will show it',
      verifications: [
        { spec: 'The face-down card has given way to the card turning, held at 0.7 of its turn; its hidden side carries the panel\'s own words', check: async () => {
          await expect(page.getByTestId('card-waiting-top-1')).toHaveCount(0);
          await expect(page.getByTestId('card-turning-top-1')).toHaveAttribute('data-hold', '0.7');
          const words = ((await page.getByTestId('donations-top-1').textContent()) ?? '').trim();
          expect(words.length).toBeGreaterThan(0);
          expect(((await page.getByTestId('card-face-top-1').textContent()) ?? '').trim()).toBe(words);
        } },
        { spec: 'The turning card is on its way from the turn record to the panel\'s place, bigger than the card and not yet the panel\'s size; the panel itself is not shown yet', check: async () => {
          const card = await centre(page, 'card-turning-top-1');
          const record = await centre(page, 'roll-log-top-1');
          const panel = await centre(page, 'donations-edge-top-1');
          const between = (v: number, a: number, b: number) => v > Math.min(a, b) - 1 && v < Math.max(a, b) + 1;
          expect(between(card.y, record.y, panel.y)).toBe(true);
          expect(Math.abs(card.y - record.y)).toBeGreaterThan(Math.abs(card.y - panel.y));
          await expect(page.getByTestId('donations-top-1')).toBeHidden();
        } }
      ]
    });

    await turned(page);
    await expect(page.getByTestId('card-turning-top-1')).toHaveCount(0);
    await expect(page.getByTestId('donations-top-1')).toBeVisible();

    await steps.step('turned-over', {
      description: 'The turn done, the card drawn is shown in full at top-1\'s edge, to be taken as before',
      verifications: [
        { spec: 'The face-down card is gone and the donation is shown at the edge with its control to take it', check: async () => {
          await expect(page.locator('[data-testid^="card-waiting-"]')).toHaveCount(0);
          await expect(page.locator('[data-testid^="card-turning-"]')).toHaveCount(0);
          await expect(page.getByTestId('donations-top-1')).toHaveAttribute('data-count', '1');
          await expect(page.getByTestId('take-cards-top-1')).toBeVisible();
        } }
      ]
    });

    // On to Africa: bottom-1 lands at Mombasa and outfits; physical dice on, so the evening's hunt is asked for and
    // its result stands at the edge until dismissed. One printed hex north, and the turn is ended.
    await page.getByTestId('take-cards-top-1').click();
    await passTurn(page); // top-1; round 2: bottom-1 lands and that turn is skipped
    await turnOverAndTake(page, 'top-1');
    await passTurn(page);
    await outfit(page, 'bottom-1', { askaris: 5, bearers: 6, food: 60 });
    await page.getByTestId('options-se').click();
    await page.getByTestId('dice-mode-real').click();
    await page.getByTestId('options-close').click();
    await page.getByTestId('move-target-c25r11').click();
    await expect(page.getByTestId('board-token-bottom-1')).toHaveAttribute('data-hex', 'c25r11');
    await endTurnFromRail(page, 'bottom-1');
    await expect(page.getByTestId('dice-ask-bottom-1')).toContainText('Hunt: Roll a D6');
    await page.getByTestId('die-face-4-bottom-1').click();
    await expect(page.getByTestId('dice-result-bottom-1')).toBeVisible();
    await expect.poll(async () => (await state(page)).turn!.current).toBe('top-1');

    await steps.step('draw-waits-for-the-hunt', {
      description: 'bottom-1\'s turn has ended with its hunt, whose result still stands at bottom-1\'s edge. top-1\'s turn has begun and its card is drawn, but nothing flies yet: the draw waits until the hunt\'s result is dismissed',
      verifications: [
        { spec: 'The hunt\'s result stands; it is top-1\'s turn with a card drawn; no card is in the air or lying face down, and the card is not shown', check: async () => {
          await expect(page.getByTestId('dice-result-bottom-1')).toBeVisible();
          const s = await state(page);
          expect(s.turn!.current).toBe('top-1');
          expect(s.explorers.find((e) => e.seat === 'top-1')!.unseen).toHaveLength(1);
          await expect(page.locator('[data-testid^="card-flight-"]')).toHaveCount(0);
          await expect(page.locator('[data-testid^="card-waiting-"]')).toHaveCount(0);
          await expect(page.getByTestId('donations-top-1')).toBeHidden();
        } }
      ]
    });

    await page.getByTestId('dice-result-ok-bottom-1').click();
    await expect(page.getByTestId('card-waiting-top-1')).toBeVisible();

    await steps.step('flies-once-dismissed', {
      description: 'The hunt\'s result is dismissed, and now the card flies: it lies face down on top-1\'s turn record, waiting to be turned over',
      verifications: [
        { spec: 'The result is gone, and top-1\'s card lies face down at the rail', check: async () => {
          await expect(page.getByTestId('dice-result-bottom-1')).toHaveCount(0);
          await expect(page.getByTestId('card-waiting-top-1')).toHaveAttribute('data-count', '1');
          await expect(page.getByTestId('donations-top-1')).toBeHidden();
          expect((await state(page)).diagnostics).toEqual([]);
        } }
      ]
    });

    steps.generateDocs();
  });
});
