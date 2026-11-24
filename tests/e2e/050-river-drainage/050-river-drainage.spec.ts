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
/** What the table asks bottom-1 for now, the words before the hint. */
const asked = async (page: Page) => ((await page.getByTestId('dice-ask-bottom-1').textContent()) ?? '').split(';')[0];
/** Tap a face for the die asked for, and wait for the ask to change. */
async function roll(page: Page, face: number) {
  const ask = page.getByTestId('dice-ask-bottom-1');
  const text = (await ask.textContent()) ?? '';
  await page.getByTestId(`die-face-${face}-bottom-1`).click();
  await expect(ask).not.toHaveText(text, { timeout: 5000 }).catch(() => {});
}
/** Answer whatever is asked with the faces given by what it is for (first match), until nothing is asked. */
async function answerAll(page: Page, faces: [RegExp, number][], answered: string[] = []) {
  for (let i = 0; i < 30; i++) {
    const ok = page.getByTestId('dice-result-ok-bottom-1');
    if (await ok.count()) { await ok.click(); continue; }
    if (!(await page.getByTestId('dice-ask-bottom-1').count())) return answered;
    const what = await asked(page);
    const face = faces.find(([re]) => re.test(what))?.[1] ?? 6;
    answered.push(`${what} -> ${face}`);
    await roll(page, face);
  }
  return answered;
}

test.describe('050 - River drainage', () => {
  test('a river short of the number at its mouth may not end in a new hex: it branches, one branch going on; a mouse on a river\'s name tells its count', async ({ page }, testInfo) => {
    const steps = new TestStepHelper(page, testInfo);
    steps.setMetadata(
      'River drainage',
      'The Drainage Basin Rule (prompt 97). A number is printed at the mouth of each river: at least that many hexes of river, swamp, jungle-swamp or lake should be connected to the mouth, and until they are the river may not end in a new hex while there is a hex beside it that it could come from. It branches in two instead: either branch may end, not both. The Orange is printed with 12 hexes of its 14 (the Vaal among them) and ends at c16r31; an expedition from Lourenço Marques maps c15r31 beyond it, the 13th. A mouse resting on a river\'s name brings up the number and the count so far (prompt 98), to check the rule\'s arithmetic by.'
    );

    // Seed 863 as scenarios 023 and 038: bottom-1 pays passage, here to Lourenço Marques, and outfits a party on foot.
    // Physical dice from the outfitting on, so every die of the step is tapped: the terrain copied from c16r31 (mountain),
    // then the river's branches.
    await page.goto('/table/?new=1&gameId=ABCDE&seed=863&dice=6,6,6,6,1,1,1,1&dice-hunting=1,1');
    await commission(page, 'bottom-1');
    await commission(page, 'top-1');
    await page.getByTestId('start-game').click();
    await takeCards(page);
    await page.getByTestId('label-river-orange').hover();
    await expect(page.getByTestId('drainage-popup-orange')).toBeVisible();
    // A tap pins the panel (a table has no hover), which also keeps it up for the picture, taken with the mouse away.
    await page.getByTestId('label-river-orange').click();

    await steps.step('count-on-hover', {
      description: 'The mouse rests on the Orange\'s name at its mouth: a small panel says the river must drain 14 hexes and that 12 are connected so far, the printed course with the Vaal. A tap on the name keeps the panel up, as here',
      verifications: [
        { spec: 'The popup tells the Orange\'s number and count, and goes when the mouse leaves', check: async () => {
          const popup = page.getByTestId('drainage-popup-orange');
          await expect(popup).toHaveText('Orange: must drain 14 hexes; 12 connected so far');
          await expect(popup).toHaveAttribute('data-need', '14');
          await expect(popup).toHaveAttribute('data-have', '12');
        } },
        { spec: 'Every numbered river tells its own: the Congo 3 of 25; the Nile and the Niger count the hexes printed on the board only, 12 and 5 (prompt 99)', check: async () => {
          for (const [river, words] of [['congo', 'Congo: must drain 25 hexes; 3 connected so far'], ['white-nile', 'White Nile: must drain 35 hexes; 12 connected so far'], ['niger', 'Niger: must drain 6 hexes; 5 connected so far']] as const) {
            await page.getByTestId(`label-river-${river}`).hover();
            await expect(page.getByTestId(`drainage-popup-${river}`)).toHaveText(words);
          }
          // The Orange's stays up, pinned by the tap, while the mouse is elsewhere.
          await page.mouse.move(5, 5);
          await expect(page.locator('[data-testid^="drainage-popup-"]')).toHaveCount(1);
          await expect(page.getByTestId('drainage-popup-orange')).toBeVisible();
        } }
      ]
    });

    // A second tap, on the number this time, puts it away.
    await page.getByTestId('drainage-orange').click();
    await page.mouse.move(5, 5);
    await expect(page.locator('[data-testid^="drainage-popup-"]')).toHaveCount(0);
    await page.getByTestId('sail-bottom-1').click();
    await page.getByTestId('choose-port-lourenco-marques').click();
    await page.getByTestId('confirm-sail-bottom-1').click();
    await passTurn(page);
    await passTurn(page);
    await passTurn(page);
    await outfit(page, 'bottom-1', { askaris: 5, bearers: 6, food: 60 });
    await page.getByTestId('options-se').click();
    await page.getByTestId('dice-mode-real').click();
    await page.getByTestId('options-close').click();
    // Two printed hexes west along the coast range to the Orange's last hex.
    await page.getByTestId('move-target-c17r31').click();
    await page.getByTestId('move-target-c16r31').click();
    await expect(page.getByTestId('board-token-bottom-1')).toHaveAttribute('data-hex', 'c16r31');
    await passTurn(page);
    await answerAll(page, [[/Hunt/, 4]]);
    await passTurn(page);
    await answerAll(page, []);
    expect((await state(page)).turn).toMatchObject({ current: 'bottom-1', round: 4, phase: 'act' });
    // West into the blank hex c15r31: not lost; the terrain copied from direction 2, c16r31's mountain; its height.
    await page.getByTestId('move-target-c15r31').click();
    await expect(page.getByTestId('dice-ask-bottom-1')).toContainText('Lost? Roll a D6');
    await roll(page, 6);
    await roll(page, 2);
    for (let i = 0; i < 3; i++) await roll(page, 6);
    await expect(page.getByTestId('dice-ask-bottom-1')).toContainText('first branch');

    await steps.step('may-not-end-so-it-branches', {
      description: 'c15r31 is mountain, and the Orange is known to flow out of it into c16r31. With this hex the river drains 13 hexes of its 14, so it may not rise here: the table says so and asks for a die for the first of two branches, the six ways numbered around the hex',
      verifications: [
        { spec: 'The ask is for the first branch and gives the count as its reason', check: async () => {
          const ask = page.getByTestId('dice-ask-bottom-1');
          await expect(ask).toContainText('Where does the river come from? Roll a D6 for its first branch');
          await expect(ask).toContainText('the Orange drains 13 of 14 hexes, so it branches');
          await expect(page.getByTestId('directions-around')).toHaveAttribute('data-hex', 'c15r31');
        } },
        { spec: 'The river known to flow out of the hex is drawn already, out to c16r31 in direction 2, before any of its dice (prompt 100)', check: async () => {
          const known = page.getByTestId('course-known-c15r31');
          await expect(known).toHaveAttribute('data-out', '2');
          await expect(known).toHaveAttribute('data-in', '');
          await expect(known.locator('.river')).toHaveCount(1);
        } },
        { spec: 'The hex is still held for its dice: nothing of its river is mapped yet', check: async () => {
          const s = await state(page);
          expect(s.map['c15r31']).toBeUndefined();
          expect(s.awaiting).not.toBeNull();
          expect(s.diagnostics).toEqual([]);
        } }
      ]
    });

    // A 2 points back at c16r31, where the river goes: nothing for it to come from, and this branch ends.
    await roll(page, 2);
    await expect(page.getByTestId('dice-ask-bottom-1')).toContainText('second branch');

    await steps.step('second-branch-may-not-end', {
      description: 'The first die is a 2, the way the river leaves: that branch ends. Both may not, so the second branch must find its way: the ask says a die that finds nothing is rolled again',
      verifications: [
        { spec: 'The second branch is asked for, with the rule that it may not end', check: async () => {
          const ask = page.getByTestId('dice-ask-bottom-1');
          await expect(ask).toContainText('Where does the river come from? Roll a D6 for its second branch');
          await expect(ask).toContainText('the first ended, so this one may not');
          await expect(page.getByTestId('dice-edge-bottom-1')).toContainText('Nothing in direction 2: this branch ends');
        } }
      ]
    });

    // A 2 again is refused and the die asked for once more; a 5 is unexplored country to the west.
    await roll(page, 2);
    await expect(page.getByTestId('dice-ask-bottom-1')).toContainText('second branch');
    await expect(page.getByTestId('dice-edge-bottom-1')).toContainText('Not in direction 2. Roll a D6 again.');
    await roll(page, 5);
    await expect(page.getByTestId('dice-ask-bottom-1')).toContainText('Any cataract?');
    // The branch found is drawn at once, while the cataract's die is still asked for (prompt 100).
    await expect(page.getByTestId('course-known-c15r31')).toHaveAttribute('data-in', '5');
    await expect(page.getByTestId('course-known-c15r31').locator('.river')).toHaveCount(2);
    await answerAll(page, [[/cataract/, 6], [/natives/, 6]]);
    await expect.poll(async () => (await state(page)).map['c15r31']?.terrain).toBe('mountain');
    await page.getByTestId('label-river-orange').click();
    await expect(page.getByTestId('drainage-popup-orange')).toBeVisible();

    await steps.step('river-carried-on', {
      description: 'The second branch comes from the unexplored hex to the west: the Orange is drawn through c15r31, in from direction 5 and out to c16r31, with no source\'s dot. The mouse on the river\'s name now reads 13 connected of 14',
      verifications: [
        { spec: 'The hex\'s river comes from direction 5 and leaves in direction 2; it is not a source; the river drawn while the hex was held has given way to the mapped one', check: async () => {
          await expect(page.getByTestId('course-known-c15r31')).toHaveCount(0);
          const s = await state(page);
          expect(s.map['c15r31']).toMatchObject({ terrain: 'mountain', river: { in: [5], out: 2, source: false } });
          await expect(page.getByTestId('course-c15r31')).toHaveAttribute('data-in', '5');
          await expect(page.getByTestId('course-c15r31')).toHaveAttribute('data-out', '2');
          await expect(page.getByTestId('course-c15r31')).toHaveAttribute('data-source', 'false');
        } },
        { spec: 'The line of the log gives the rule and what each branch did', check: async () => {
          const s = await state(page);
          const line = s.turn!.log.find((l) => l.kind === 'water' && l.hex === 'c15r31')!;
          expect(line.outcome).toContain('the Orange drains 13 of 14 hexes, so the river may not rise here and branches: the first branch ends (nothing in direction 2), the second comes from the unexplored hex in direction 5 (not 2)');
          expect(s.diagnostics).toEqual([]);
        } },
        { spec: 'The count on the river\'s name has gone up by the hex mapped', check: async () => {
          await expect(page.getByTestId('drainage-popup-orange')).toHaveText('Orange: must drain 14 hexes; 13 connected so far');
        } }
      ]
    });

    steps.generateDocs();
  });
});
