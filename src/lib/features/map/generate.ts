// Exploration rules as pure functions over the serialisable PRNG: the lost check (rules §7.2)
// and basic terrain generation (rules §7.3). Every roll is returned so the table can show it.
import { type DieSource, d6, type RngState } from '$lib/game/random';
import { needText } from '$features/dice/prompt';
import { DIRECTIONS, neighbour, type Direction, type HexId } from './hex';
import { hexAt, isLand, type Terrain } from './manifest';

export interface Roll {
  label: string;
  value: number;
  /** The throw the die came from when it was rolled at the table (PROMPTS.md, prompt 37): tap the die to set its face. */
  from?: DieSource;
}

export interface Modifier {
  label: string;
  value: number;
}

/** What is known about a hex for generation: pre-printed or already generated terrain. */
export type TerrainLookup = (id: HexId) => Terrain | null | undefined;

export const basicOf = (t: Terrain): 'desert' | 'mountain' | 'swamp' | 'jungle' | 'veldt' | 'lake' =>
  t === 'jungle-swamp' || t === 'jungle-mountain' ? 'jungle' : t;
export const hasPart = (t: Terrain | null | undefined, part: 'jungle' | 'swamp' | 'mountain' | 'desert' | 'lake' | 'veldt'): boolean =>
  !!t && (t === part || t.split('-').includes(part));

// ---- Becoming lost -------------------------------------------------------------------------

export interface LostCheckInput {
  /** Terrain of the hex being left. */
  from: Terrain | null;
  /** Following a river out of the hex: which way. */
  river: 'downstream' | 'upstream' | null;
  /** A guide hired in the hex being left (never lost), or in a hex adjacent to it (+1). */
  guide: 'home' | 'adjacent' | null;
  /** The explorer is sick, wounded or starving (−1). */
  ailing: boolean;
}

export interface LostCheckResult {
  lost: boolean;
  /** No roll was needed: following a river downstream, or a guide from this very hex. */
  automatic: boolean;
  /** What the die had to show: "2+", "any", "none" (the log's note, prompt 20). */
  needed: string;
  rolls: Roll[];
  modifiers: Modifier[];
  total: number;
}

export function terrainLostModifier(from: Terrain | null): Modifier {
  if (hasPart(from, 'jungle') && (hasPart(from, 'swamp') || hasPart(from, 'mountain'))) return { label: 'leaving jungle with swamp or mountain', value: -5 };
  if (hasPart(from, 'jungle')) return { label: 'leaving jungle', value: -3 };
  if (hasPart(from, 'swamp') || hasPart(from, 'mountain')) return { label: `leaving ${from!}`, value: -2 };
  return { label: `leaving ${from ?? 'open country'}`, value: -1 };
}

/** A number as the table writes it: a true minus sign before a negative, "−1". */
export const num = (n: number): string => (n < 0 ? `−${Math.abs(n)}` : `${n}`);

/** A modifier as the table writes it, the number first so a label ending in a number cannot run into it: "−1 leaving veldt". */
export const modifierText = (m: Modifier): string => `${m.value > 0 ? '+' : m.value < 0 ? '−' : ''}${m.value === 0 ? '' : `${Math.abs(m.value)} `}${m.label}`;

/** A modifier with its reason, as an ask or a result notes it: "−1 for leaving veldt". */
export const modifierFor = (m: Modifier): string => `${m.value > 0 ? '+' : m.value < 0 ? '−' : ''}${Math.abs(m.value)} for ${m.label}`;

/** A terrain in the table's words: "jungle with mountain". */
export const terrainName = (t: string | null | undefined): string => (t ?? '').replace(/-/g, ' with ');

/** The first letter a capital: an outcome opens its half of the line. */
export const capital = (s: string): string => s.replace(/^./, (c) => c.toUpperCase());

/** The lost check's hint: the face that finds the way, and what moves it. */
export function lostHint(modifiers: Modifier[]): string {
  const bonus = modifiers.reduce((a, m) => a + m.value, 0);
  const need = 1 - bonus;
  const why = modifiers.filter((m) => m.value).map(modifierFor).join(', ');
  return `${need <= 1 ? 'any roll finds the way' : need > 6 ? 'no roll finds the way' : `${need}+ finds the way`}${why ? ` (${why})` : ''}`;
}

export function lostCheck(rng: RngState, input: LostCheckInput): { rng: RngState; result: LostCheckResult } {
  if (input.river === 'downstream') return { rng, result: { lost: false, automatic: true, needed: 'no roll', rolls: [], modifiers: [{ label: 'following the river downstream', value: 0 }], total: 1 } };
  if (input.guide === 'home') return { rng, result: { lost: false, automatic: true, needed: 'no roll', rolls: [], modifiers: [{ label: 'guide from this hex', value: 0 }], total: 1 } };
  const modifiers: Modifier[] = [input.river === 'upstream' ? { label: 'following the river upstream', value: -1 } : terrainLostModifier(input.from)];
  if (input.guide === 'adjacent') modifiers.push({ label: 'guide from a neighbouring hex', value: 1 });
  if (input.ailing) modifiers.push({ label: 'sick, wounded or starving', value: -1 });
  const bonus = modifiers.reduce((a, m) => a + m.value, 0);
  // Lost on a total of 0 or less: the die must reach 1 − the modifiers.
  const r = d6(rng, 'main', { what: 'Lost? Roll a D6', hint: lostHint(modifiers), label: 'Lost?', result: ([v]) => { const why = modifiers.filter((m) => m.value).map((m) => modifierFor(m).replace(' for leaving ', ' for ')).join(', '); return `${why ? `(${why}) ` : ''}=> ${v + bonus <= 0 ? 'Lost!' : 'Not lost'}`; } });
  const total = r.value + bonus;
  return { rng: r.state, result: { lost: total <= 0, automatic: false, needed: needText(1 - bonus), rolls: [{ label: 'lost check', value: r.value }], modifiers, total } };
}

// ---- Basic terrain -------------------------------------------------------------------------

export interface TerrainResult {
  terrain: Terrain;
  rolls: Roll[];
  /** Copied from the neighbour in this direction, or rolled on the random table. */
  copiedFrom: Direction | null;
  /** How the terrain came about, die by die (prompt 56): "nothing mapped in direction 6, rolled again; veldt copied from the neighbour in direction 2". */
  notes: string[];
}

const RANDOM_TABLE: Record<number, 'desert' | 'mountain' | 'swamp' | 'jungle' | 'veldt' | 'lake'> = { 1: 'desert', 2: 'mountain', 3: 'swamp', 4: 'jungle', 5: 'veldt', 6: 'lake' };

/** One face of a terrain table (prompt 108): what the die gives the hex, why it is not what the table prints, and whether another die follows. */
export interface TableRow {
  face: number;
  terrain: Terrain;
  note?: string;
  again?: true;
}
const besideJungle = (id: HexId, lookup: TerrainLookup, part: 'jungle' | 'desert'): boolean => DIRECTIONS.some((d) => { const n = neighbour(id, d); return isLand(n) && hasPart(lookup(n) ?? null, part); });

/** The random terrain table as it stands for a hex (rules §7.3): no desert beside jungle, no jungle beside desert; jungle, and swamp or mountain away from desert, roll again for a mixture. */
export function randomRows(id: HexId, lookup: TerrainLookup): TableRow[] {
  const anyJungle = besideJungle(id, lookup, 'jungle');
  const anyDesert = besideJungle(id, lookup, 'desert');
  return [1, 2, 3, 4, 5, 6].map((face) => {
    const printed = RANDOM_TABLE[face];
    if (printed === 'desert' && anyJungle) return { face, terrain: 'veldt', note: 'no desert next to jungle' };
    if (printed === 'jungle' && anyDesert) return { face, terrain: 'veldt', note: 'no jungle next to desert' };
    return { face, terrain: printed, ...(mixedRows(printed, anyDesert) ? { again: true as const } : {}) };
  });
}

/** The second die's table: what jungle hides (2 mountain, 3 swamp), or whether jungle grows in the swamp or on the mountain (4); null when no second die is rolled. */
export function mixedRows(basic: Terrain, anyDesert: boolean): TableRow[] | null {
  if (basic === 'jungle') return [1, 2, 3, 4, 5, 6].map((face) => ({ face, terrain: face === 2 ? 'jungle-mountain' : face === 3 ? 'jungle-swamp' : 'jungle' }));
  if ((basic === 'swamp' || basic === 'mountain') && !anyDesert) return [1, 2, 3, 4, 5, 6].map((face) => ({ face, terrain: face === 4 ? (basic === 'swamp' ? 'jungle-swamp' : 'jungle-mountain') : basic }));
  return null;
}
/** Whether desert lies beside a hex: the swamp and the mountain roll for jungle only away from it. */
export const desertBeside = (id: HexId, lookup: TerrainLookup): boolean => besideJungle(id, lookup, 'desert');

/**
 * Basic terrain for a blank hex (rules §7.3): copy a mapped neighbour in a rolled direction
 * (two tries), else the random table with its desert/jungle notes and the composite roll.
 */
export function generateTerrain(rng: RngState, id: HexId, lookup: TerrainLookup): { rng: RngState; result: TerrainResult } {
  const rolls: Roll[] = [];
  const notes: string[] = [];
  const known = (d: Direction): Terrain | null => {
    const n = neighbour(id, d);
    if (!isLand(n)) return null;
    return lookup(n) ?? null;
  };
  for (let attempt = 1; attempt <= 2; attempt++) {
    const r = d6(rng, 'main', { what: attempt === 1 ? 'Terrain in the new hex: Roll a D6 for the neighbour to copy' : 'Terrain in the new hex: Roll a D6 again', label: (vs) => (vs.length > 1 ? 'Directions' : 'Direction'), join: ([v]) => attempt === 2 && !known(v as Direction), result: (vs) => { const there = known(vs.at(-1) as Direction); return vs.length > 1 ? 'are empty.' : there ? `contains ${terrainName(there)}.` : attempt === 1 ? 'is empty. Roll a D6 again.' : 'is empty too.'; } });
    rng = r.state;
    rolls.push({ label: `direction (try ${attempt})`, value: r.value });
    const t = known(r.value as Direction);
    if (t) {
      notes.push(`${t} copied from the neighbour in direction ${r.value}`);
      return { rng, result: { terrain: t, rolls, copiedFrom: r.value as Direction, notes } };
    }
    notes.push(attempt === 1 ? `nothing mapped in direction ${r.value}, rolled again` : `nothing mapped in direction ${r.value} either`);
  }
  const neighboursKnown = DIRECTIONS.map(known);
  const anyJungle = neighboursKnown.some((t) => hasPart(t, 'jungle'));
  const anyDesert = neighboursKnown.some((t) => hasPart(t, 'desert'));
  const r = d6(rng, 'main', { what: 'Terrain in the new hex: Roll a D6', hint: `1 desert${anyJungle ? '*' : ''}, 2 mountain, 3 swamp, 4 jungle${anyDesert ? '*' : ''}, 5 veldt, 6 lake${anyJungle ? '\n* No desert next to jungle: veldt instead' : ''}${anyDesert ? '\n* No jungle next to desert: veldt instead' : ''}`, label: 'Random terrain', result: ([v]) => (RANDOM_TABLE[v] === 'desert' && anyJungle ? '=> Veldt (no desert next to jungle)' : RANDOM_TABLE[v] === 'jungle' && anyDesert ? '=> Veldt (no jungle next to desert)' : `=> ${capital(RANDOM_TABLE[v])}`) });
  rng = r.state;
  rolls.push({ label: 'random terrain', value: r.value });
  let basic = RANDOM_TABLE[r.value];
  const rolled = basic;
  if (basic === 'desert' && anyJungle) basic = 'veldt'; // note A
  if (basic === 'jungle' && anyDesert) basic = 'veldt'; // note B
  notes.push(basic === rolled ? `${r.value} on the table: ${basic}` : `${r.value} on the table: ${rolled}, but veldt beside ${rolled === 'desert' ? 'jungle' : 'desert'}`);
  let terrain: Terrain = basic;
  if (basic === 'jungle') {
    const c = d6(rng, 'main', { what: 'Jungle alone? Roll a D6', hint: '2 adds mountain, 3 adds swamp', label: 'Mixed?', result: ([v]) => (v === 3 ? '=> Jungle with swamp' : v === 2 ? '=> Jungle with mountain' : '=> Jungle alone') });
    rng = c.state;
    rolls.push({ label: 'jungle composite', value: c.value });
    if (c.value === 3) terrain = 'jungle-swamp';
    if (c.value === 2) terrain = 'jungle-mountain';
    notes.push(c.value === 3 ? '3: swamp in the jungle' : c.value === 2 ? '2: mountain in the jungle' : `${c.value}: the jungle hides nothing`);
  } else if ((basic === 'swamp' || basic === 'mountain') && !anyDesert) {
    const c = d6(rng, 'main', { what: 'Jungle too? Roll a D6', hint: `4 adds jungle to the ${basic}`, label: 'Mixed?', result: ([v]) => (v === 4 ? `=> ${capital(basic)} with jungle` : `=> ${capital(basic)} alone`) });
    rng = c.state;
    rolls.push({ label: 'jungle composite', value: c.value });
    if (c.value === 4) terrain = basic === 'swamp' ? 'jungle-swamp' : 'jungle-mountain';
    notes.push(c.value === 4 ? `4: jungle in the ${basic}` : `${c.value}: no jungle in the ${basic}`);
  }
  return { rng, result: { terrain, rolls, copiedFrom: null, notes } };
}

/** Terrain of a hex: generated if known, else pre-printed. */
export function terrainLookup(generated: Record<string, { terrain: Terrain } | undefined>): TerrainLookup {
  return (id) => generated[id]?.terrain ?? hexAt(id)?.terrain ?? null;
}

/** Can an expedition on foot stand in this terrain? (rules §7.1) */
export function passableOnFoot(t: Terrain | null): boolean {
  return !(t === 'lake' || t === 'swamp' || t === 'jungle-swamp');
}
