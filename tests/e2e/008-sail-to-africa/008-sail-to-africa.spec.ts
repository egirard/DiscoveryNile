import { test, expect, type Page } from '@playwright/test';
import { TestStepHelper } from '../helpers/test-step-helper';
import { takeCards } from '../helpers/cards';
import { faceDisasterIfDrawn } from '../helpers/turn';

const TICKETS: Record<number, string> = { 2: 'mombasa', 15: 'capetown', 22: 'lourenco-marques', 30: 'quilimane', 31: 'calabar', 32: 'kilwa', 33: 'luanda', 34: 'benguela', 35: 'port-elizabeth', 36: 'zanzibar', 39: 'durban', 43: 'brass' };
const PORT_NAME: Record<string, string> = { khartoum: 'Khartoum', mombasa: 'Mombasa', zanzibar: 'Zanzibar', kilwa: 'Kilwa', quilimane: 'Quilimane', 'lourenco-marques': 'Lourenço Marques', durban: 'Durban', 'port-elizabeth': 'Port Elizabeth', capetown: 'Capetown', benguela: 'Benguela', luanda: 'Luanda', calabar: 'Calabar', brass: 'Brass' };
const PORT_HEX: Record<string, string> = { khartoum: 'c20r1', mombasa: 'c25r12', zanzibar: 'c23r15', kilwa: 'c23r18', quilimane: 'c21r25', 'lourenco-marques': 'c18r31', durban: 'c17r34', 'port-elizabeth': 'c14r36', capetown: 'c10r36', benguela: 'c7r21', luanda: 'c7r19', calabar: 'c4r8', brass: 'c2r8' };

async function commission(page: Page, seat: string) {
  await page.getByTestId(`seat-join-${seat}`).click();
  await page.getByTestId(`commission-${seat}`).click();
  await expect(page.getByTestId(`explorer-token-${seat}`)).toBeVisible();
}
const state = (page: Page) => page.evaluate(() => window.__TABLETOP__!.getState());
/** The two seconds of the telling pass (the scenario holds it): the sailing then ends the seat's turn by itself (prompt 106). */
async function sailingTold(page: Page, seat: string) {
  const before = await page.evaluate(() => window.__TABLETOP__!.getEvents().length);
  await page.evaluate(() => window.dispatchEvent(new Event('sail-notice:next')));
  await faceDisasterIfDrawn(page, before);
  await expect(page.getByTestId(`turn-marker-${seat}`)).toHaveAttribute('data-current', 'false');
}

test.describe('008 - Sail to Africa', () => {
  test('the current explorer taps the ship, then a destination by name or a port on the map; the passage is booked at once, the sailing is told and ends the turn, a turn is skipped at sea and the explorer lands', async ({ page }, testInfo) => {
    const steps = new TestStepHelper(page, testInfo);
    steps.setMetadata(
      'Sail to Africa',
      'In Europe the current seat\'s panel offers the ship beside the hourglass. A tap on it lists where the hand may sail (prompt 105): each port a free ticket is held for ("Zanzibar: Free") and "Elsewhere: $500", greyed when the money raised does not cover the fare; the thirteen ports on the map become a chooser as well, the free ports marked there too. A destination tapped in the list, or a port tapped on the map, books the passage at once; "Elsewhere" only says the port is to be picked on the map. The sailing is then told at the seat\'s edge ("The explorer sets sail for Zanzibar"; a player who gave a name is named) for two seconds, and when it has been told the turn ends by itself: no control at the rail ends it, only the undo stands there meanwhile (prompt 106). The explorer skips a turn at sea and lands on the port hex.'
    );

    // The telling of the sailing is held (it fades after two seconds) so the scenario can look at it, and the table
    // ends the turn after it as it does in play (the E2E build otherwise leaves every turn to the control).
    await page.goto('/table/?new=1&gameId=ABCDE&seed=1234&sail-notice=hold&auto-end=1');
    await commission(page, 'bottom-1');
    await commission(page, 'top-1');
    await page.getByTestId('start-game').click();
    await takeCards(page); // the hand dealt to the seat not on turn waits in full at its edge (prompt 44)
    const s0 = await state(page);
    const first = s0.turn!.current;
    const second = first === 'bottom-1' ? 'top-1' : 'bottom-1';
    const hand = s0.explorers.find((e) => e.seat === first)!.hand;
    const tickets = hand.map((id) => TICKETS[Number(id.replace('card-', ''))]).filter(Boolean);
    const ticketPort = tickets[0] ?? null;
    const cash = (await page.locator(`[data-testid^="card-"][data-testid$="-${first}"][data-kind="money"] .amount`).allTextContents()).reduce((a, t) => a + Number(t.replace('$', '')), 0);

    await page.getByTestId(`sail-${first}`).click();

    await steps.step('destinations', {
      description: 'The ship lists where the hand may sail: free to each port a ticket is held for, and elsewhere for $500, greyed here because only $400 was raised; the ports on the map are a chooser too, the free ones marked; the "✕" would stay in Europe',
      verifications: [
        { spec: 'The panel lists a destination for each free ticket, by the port\'s name, and Elsewhere for the fare', check: async () => {
          expect(tickets.length, 'seed 1234 deals the first player free tickets').toBeGreaterThan(0);
          await expect(page.getByTestId(`europe-turn-${first}`)).toHaveAttribute('data-stage', 'sailing');
          const names = await page.locator(`[data-testid="destinations-${first}"] button`).allTextContents();
          expect(names).toEqual([...tickets.map((t) => `${PORT_NAME[t]}: Free`), 'Elsewhere: $500']);
          await expect(page.getByTestId(`destination-elsewhere-${first}`)).toHaveAttribute('aria-disabled', String(cash < 500));
        } },
        { spec: 'All thirteen ports became choosable on the map; a port a ticket is held for shows the ticket there as well, another the fare or that it cannot be afforded', check: async () => {
          await expect(page.locator('[data-testid^="choose-port-"]')).toHaveCount(13);
          for (const t of tickets) await expect(page.getByTestId(`port-${t}`)).toHaveAttribute('data-fare', 'ticket');
          const other = tickets.includes('mombasa') ? 'kilwa' : 'mombasa';
          await expect(page.getByTestId(`port-${other}`)).toHaveAttribute('data-fare', cash >= 500 ? 'cash' : 'none');
          await expect(page.getByTestId(`choose-port-${other}`)).toHaveAttribute('aria-label', cash >= 500 ? /for \$500$/ : /cannot afford/);
        } },
        { spec: 'The "✕" stands where the ship and the hourglass stood; nothing is booked yet', check: async () => {
          await expect(page.getByTestId(`cancel-sail-${first}`)).toBeVisible();
          await expect(page.locator('[data-testid^="end-turn-"]')).toHaveCount(0);
          await expect(page.getByTestId(`explorer-token-${first}`)).toHaveAttribute('data-location', 'europe');
        } }
      ]
    });

    await page.getByTestId(`destination-${ticketPort}-${first}`).click();

    await steps.step('booked-by-name', {
      description: 'The free destination is tapped in the list: the passage is booked at once with the ticket, the sailing is told at the seat\'s edge, the explorer is at sea and the hand became the budget',
      verifications: [
        { spec: 'The sailing is told: the seat was taken at the table and gave no name, so its explorer is named', check: async () => {
          await expect(page.getByTestId(`sail-notice-${first}`)).toHaveText(`The explorer sets sail for ${PORT_NAME[ticketPort!]}`);
        } },
        { spec: 'The rail token shows the explorer at sea and the budget equals the money raised (no fare with a ticket)', check: async () => {
          await expect(page.getByTestId(`explorer-token-${first}`)).toHaveAttribute('data-location', 'voyage');
          await expect(page.getByTestId(`at-sea-${first}`)).toBeVisible();
          await expect(page.getByTestId(`money-${first}`)).toHaveText(`$${cash}`);
          await expect(page.getByTestId(`hand-${first}`)).toHaveAttribute('data-count', '0');
        } },
        { spec: 'The chooser and the panel are closed, and the hand went to the discard pile', check: async () => {
          await expect(page.locator('[data-testid^="choose-port-"]')).toHaveCount(0);
          await expect(page.getByTestId(`europe-turn-${first}`)).toHaveCount(0);
          const s = await state(page);
          expect(s.explorers.find((e) => e.seat === first)!.location).toEqual({ kind: 'voyage', port: ticketPort });
          expect(s.deck!.discard).toEqual(expect.arrayContaining(hand));
          expect(s.diagnostics).toEqual([]);
        } },
        { spec: 'While the sailing is told the turn is still the seat\'s, but no control ends it: the rail keeps only the undo', check: async () => {
          await expect(page.getByTestId(`turn-marker-${first}`)).toHaveAttribute('data-current', 'true');
          await expect(page.locator('[data-testid^="end-turn-"]')).toHaveCount(0);
          await expect(page.getByTestId(`undo-${first}`)).toBeVisible();
        } }
      ]
    });

    await sailingTold(page, first);

    await steps.step('turn-ended', {
      description: 'The telling has had its two seconds: it is gone and the turn ended by itself; the second player\'s turn is open in its panel',
      verifications: [
        { spec: 'The sailing is no longer told and the turn passed to the second seat without a tap', check: async () => {
          await expect(page.locator('[data-testid^="sail-notice-"]')).toHaveCount(0);
          await expect(page.getByTestId(`turn-marker-${second}`)).toHaveAttribute('data-current', 'true');
          await expect(page.getByTestId(`europe-turn-${second}`)).toBeVisible();
          const events = await page.evaluate(() => window.__TABLETOP__!.getEvents().map((e) => e.type));
          expect(events.filter((t) => t === 'turn/ended')).toHaveLength(1);
        } }
      ]
    });

    const s1 = await state(page);
    const secondCash = (await page.locator(`[data-testid^="card-"][data-testid$="-${second}"][data-kind="money"] .amount`).allTextContents()).reduce((a, t) => a + Number(t.replace('$', '')), 0);
    expect(s1.turn!.current).toBe(second);
    expect(secondCash, 'seed 1234 deals the second player the fare').toBeGreaterThanOrEqual(500);
    const secondTickets = s1.explorers.find((e) => e.seat === second)!.hand.map((id) => TICKETS[Number(id.replace('card-', ''))]).filter(Boolean);
    const paid = ['mombasa', 'kilwa', 'luanda'].find((p) => !secondTickets.includes(p))!;
    await page.getByTestId(`sail-${second}`).click();
    await page.getByTestId(`destination-elsewhere-${second}`).click();

    await steps.step('elsewhere', {
      description: 'The second player, with the fare in hand, taps the ship and then "Elsewhere: $500": nothing is booked yet, the panel asks for a port on the map, where every port can be afforded and the free ones keep their mark',
      verifications: [
        { spec: 'Elsewhere is marked as chosen and the panel asks for a port on the map; the explorer is still in Europe', check: async () => {
          await expect(page.getByTestId(`destination-elsewhere-${second}`)).toHaveAttribute('aria-pressed', 'true');
          await expect(page.getByTestId(`europe-heading-${second}`)).toHaveText('Tap a port on the map');
          await expect(page.getByTestId(`explorer-token-${second}`)).toHaveAttribute('data-location', 'europe');
        } },
        { spec: 'On the map the ports a ticket is held for are free and every other port is offered for the fare', check: async () => {
          for (const t of secondTickets) await expect(page.getByTestId(`port-${t}`)).toHaveAttribute('data-fare', 'ticket');
          await expect(page.locator('[data-testid^="port-"][data-fare="cash"]')).toHaveCount(13 - new Set(secondTickets).size);
          await expect(page.locator('[data-testid^="port-"][data-fare="none"]')).toHaveCount(0);
        } }
      ]
    });

    await page.getByTestId(`choose-port-${paid}`).click();

    await steps.step('booked-on-the-map', {
      description: 'A port is tapped on the map: the passage is booked there at once for $500, and the sailing is told at the second seat\'s edge',
      verifications: [
        { spec: 'The sailing is told with the port\'s name; the explorer is at sea with the money raised less the fare', check: async () => {
          await expect(page.getByTestId(`sail-notice-${second}`)).toHaveText(`The explorer sets sail for ${PORT_NAME[paid]}`);
          await expect(page.getByTestId(`explorer-token-${second}`)).toHaveAttribute('data-location', 'voyage');
          await expect(page.getByTestId(`money-${second}`)).toHaveText(`$${secondCash - 500}`);
          const s = await state(page);
          expect(s.explorers.find((e) => e.seat === second)!.location).toEqual({ kind: 'voyage', port: paid });
          expect(s.diagnostics).toEqual([]);
        } }
      ]
    });

    // The second sailing is told and ends its turn; the first explorer's turn was skipped at sea and it lands.
    await sailingTold(page, second);
    await expect(page.getByTestId(`board-token-${first}`)).toBeAttached();

    await steps.step('arrived', {
      description: 'After the skipped turn at sea the first explorer stands on the port hex; the telling of the sailing went with the turn it belonged to',
      verifications: [
        { spec: 'The board shows the explorer token on the chosen port hex and the rail token says in port', check: async () => {
          await expect(page.getByTestId(`board-token-${first}`)).toHaveAttribute('data-hex', PORT_HEX[ticketPort!]);
          await expect(page.getByTestId(`explorer-token-${first}`)).toHaveAttribute('data-location', 'port');
          await expect(page.getByTestId(`in-port-${first}`)).toBeVisible();
          const s = await state(page);
          expect(s.explorers.find((e) => e.seat === first)!.location).toEqual({ kind: 'port', port: ticketPort });
        } },
        { spec: 'No sailing is told any more', check: async () => {
          await expect(page.locator('[data-testid^="sail-notice-"]')).toHaveCount(0);
        } }
      ]
    });

    steps.generateDocs();
  });
});
