import { test, expect, type Page } from '@playwright/test';
import { TestStepHelper } from '../helpers/test-step-helper';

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

test.describe('049 - Cards drawn', () => {
  test('the deck lies on the table as a deck of cards, and a card drawn flies from it in an arc to the player who drew it, turning over on the way', async ({ page }, testInfo) => {
    const steps = new TestStepHelper(page, testInfo);
    steps.setMetadata(
      'Cards drawn',
      'The deck is a deck of cards (prompt 95): a card\'s size, face down, its back the card of static/DisasterCard.webp, as thick as it is deep in cards. No number stands on it, since nothing in the game turns on how many are left, and the discards are not shown at all. A card drawn flies from the deck to the player who drew it: along an arc, lifted off the table, turning to face that player and flipped face up through the middle of the flight; the cards it stands for are shown at that player\'s edge once it has landed. The scenario stops every card part-way through its flight (`?card-flight=hold:0.47`) to look at it; the scenarios\' build otherwise has no flight, so every other scenario sees the cards at once.'
    );

    await page.goto('/table/?new=1&gameId=ABCDE&seed=1234&first-player-pause=hold&card-flight=hold:0.47');
    await commission(page, 'bottom-1');
    await commission(page, 'top-1');
    await page.getByTestId('start-game').click();
    await expect(page.getByTestId('deck')).toBeVisible();
    await expect(page.getByTestId('card-flight-bottom-1').first()).toBeVisible();

    await steps.step('cards-in-the-air', {
      description: 'The game starts and five cards are dealt to each of the two explorers, and the first player draws his turn\'s card: from the deck at the north-east of the board the cards fly to both seats, each stopped here not quite half-way: off the straight line to its player, larger for being lifted, part turned toward the seat it flies to and beginning to turn over. The hands dealt are not yet shown at the edges',
      verifications: [
        { spec: 'The deck is a card\'s size (three touch targets wide, a card\'s shape), shows the back from DisasterCard.webp, no number and no discard pile; its thickness stands for the 37 cards left', check: async () => {
          const s = await state(page);
          const deck = page.getByTestId('deck');
          await expect(deck).toHaveAttribute('data-count', String(s.deck!.draw.length));
          await expect(deck).toHaveAttribute('data-edges', String(Math.min(12, Math.ceil(s.deck!.draw.length / 5))));
          await expect(deck).toHaveText('');
          await expect(page.getByTestId('deck-discard')).toHaveCount(0);
          const target = await page.getByTestId('table').evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue('--target')));
          const box = (await deck.boundingBox())!;
          expect(Math.abs(box.width - 3 * target)).toBeLessThan(1);
          expect(Math.abs(box.width / box.height - 801 / 541)).toBeLessThan(0.02);
          expect(await page.getByTestId('deck-top').locator('.back').evaluate((el) => getComputedStyle(el).backgroundImage)).toContain('DisasterCard.webp');
          expect(await page.evaluate(async () => { const i = new Image(); i.src = '/DisasterCard.webp'; await i.decode(); return [i.naturalWidth, i.naturalHeight]; })).toEqual([1024, 765]);
        } },
        { spec: 'A card flies for each card dealt, five to a seat and a sixth to the first player for his turn\'s draw, every one stopped at the same moment of its flight', check: async () => {
          const s = await state(page);
          for (const seat of ['bottom-1', 'top-1']) {
            const dealt = s.explorers.find((e) => e.seat === seat)!.unseen.length;
            expect(dealt).toBe(seat === s.starting ? 6 : 5);
            await expect(page.getByTestId(`card-flight-${seat}`)).toHaveCount(dealt);
            await expect(page.getByTestId(`card-flight-${seat}`).first()).toHaveAttribute('data-t', '0.47');
          }
        } },
        { spec: 'A flying card is between the deck and its player, off the straight line between them (an arc), larger than the deck\'s cards (lifted), and part turned over', check: async () => {
          const deck = await centre(page, 'deck');
          for (const seat of ['bottom-1', 'top-1']) {
            const card = await centre(page, `card-flight-${seat}`);
            // Where it will land: the middle of the cards waiting unseen at its player's edge.
            const to = await page.getByTestId(`donations-${seat}`).evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
            const line = { x: to.x - deck.x, y: to.y - deck.y };
            const length = Math.hypot(line.x, line.y);
            const along = ((card.x - deck.x) * line.x + (card.y - deck.y) * line.y) / (length * length);
            const off = Math.abs((card.x - deck.x) * line.y - (card.y - deck.y) * line.x) / length;
            // Part of the way along, and well off the straight line: the arc bows out by a fifth of its length.
            expect(along).toBeGreaterThan(0.25);
            expect(along).toBeLessThan(0.75);
            expect(off).toBeGreaterThan(length * 0.08);
            expect(Math.max(card.w, card.h)).toBeGreaterThan(deck.w * 1.15); // turned as it may be, its long side is longer
            const flip = Number(await page.getByTestId(`card-flight-${seat}`).first().getAttribute('data-flip'));
            expect(flip).toBeGreaterThan(20);
            expect(flip).toBeLessThan(90);
          }
          // The card to the top seat is turning to face it (toward 180°); the one to the bottom seat is not turned.
          expect(Math.abs(Number(await page.getByTestId('card-flight-top-1').first().getAttribute('data-turn')))).toBeGreaterThan(40);
          await expect(page.getByTestId('card-flight-bottom-1').first()).toHaveAttribute('data-turn', '0');
        } },
        { spec: 'The hands dealt wait unseen at the edges until the cards land', check: async () => {
          for (const seat of ['bottom-1', 'top-1']) await expect(page.getByTestId(`donations-${seat}`)).toBeHidden();
        } }
      ]
    });

    // The table loaded again, with flights as the scenarios' build has them (none): cards drawn before the table
    // looked do not fly again, and the hands are shown at the edges.
    await page.goto('/table/?gameId=ABCDE&first-player-pause=hold');
    await expect(page.getByTestId('donations-bottom-1')).toBeVisible();

    await steps.step('cards-landed', {
      description: 'The cards have landed: the hands dealt are shown in full at each seat\'s edge, face up and turned to their players, and nothing is in the air. The deck lies as it was',
      verifications: [
        { spec: 'No card is flying; both hands are shown at their edges, five cards and the first player\'s six', check: async () => {
          await expect(page.locator('[data-testid^="card-flight-"]')).toHaveCount(0);
          const s = await state(page);
          for (const seat of ['bottom-1', 'top-1']) {
            await expect(page.getByTestId(`donations-${seat}`)).toBeVisible();
            await expect(page.getByTestId(`donations-${seat}`)).toHaveAttribute('data-count', seat === s.starting ? '6' : '5');
          }
          await expect(page.getByTestId('deck')).toHaveAttribute('data-count', '37');
        } }
      ]
    });

    steps.generateDocs();
  });
});
