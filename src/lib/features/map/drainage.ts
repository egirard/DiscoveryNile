// The Drainage Basin Rule's bookkeeping (Rules: Drainage Basin Rule; PROMPTS.md, prompts 97 and 98). A number is
// printed at the mouth of each river: at least that many hexes of river, swamp, jungle-swamp or lake should be
// connected to the mouth. This module counts them, as pure functions of what is mapped: for every numbered river the
// hexes connected to its mouth, whether an end of it still waits on unexplored country, and which lakes and swamps
// must have a river carried on across a hex beside them.
import { DIRECTIONS, neighbour, opposite, type Direction, type HexId } from './hex';
import { RIVERS, hexAt, isLand, type Terrain } from './manifest';
import { isWater, printedCourse, type RiverCourse } from './rivers';

/** What is mapped in play, as the game keeps it: a hex's terrain and its river. */
export type Mapped = Record<string, { terrain: Terrain; river: RiverCourse | null } | undefined>;

export interface Basin {
  /** The numbered river: its id and name in the manifest. */
  river: string;
  name: string;
  /** The number at the mouth. */
  need: number;
  /** Hexes of river, swamp, jungle-swamp and lake connected to the mouth, with the river's hexes beyond the board's edge. */
  have: number;
  hexes: Set<HexId>;
  /** An end of the system still waits for the hex it continues into: a river coming from unexplored country, or a printed end. */
  open: boolean;
  /**
   * Lake, swamp and jungle-swamp hexes the river must be carried on from (the rule's second part): the number is not
   * reached, every end of the system lies in water, and one to six unexplored hexes lie beside that water. Whoever
   * maps one of those hexes finds the river flowing out of it into the water.
   */
  forcing: Set<HexId>;
}

const terrainAt = (map: Mapped, id: HexId): Terrain | null => map[id]?.terrain ?? hexAt(id)?.terrain ?? null;
const courseAt = (map: Mapped, id: HexId): RiverCourse | null => (map[id] ? map[id]!.river : printedCourse(id));
/** Mapped in play or printed: something is known of the hex. */
const known = (map: Mapped, id: HexId): boolean => Boolean(map[id]) || Boolean(hexAt(id)?.terrain) || printedCourse(id) !== null;
const around = (id: HexId): { d: Direction; n: HexId }[] => DIRECTIONS.map((d) => ({ d, n: neighbour(id, d) })).filter((x) => isLand(x.n));

/** The lakes and swamps among `hexes` gathered into bodies of water: hexes that touch are one body. */
function bodies(map: Mapped, hexes: Iterable<HexId>): HexId[][] {
  const water = new Set([...hexes].filter((h) => isWater(terrainAt(map, h))));
  const out: HexId[][] = [];
  for (const start of water) {
    if (out.some((b) => b.includes(start))) continue;
    const body = [start];
    for (let i = 0; i < body.length; i++) for (const { n } of around(body[i])) if (water.has(n) && !body.includes(n)) body.push(n);
    out.push(body);
  }
  return out;
}
/** A river is known to run into the body: a hex beside it whose river leaves toward it. */
const fedByRiver = (map: Mapped, body: HexId[]): boolean => body.some((h) => around(h).some(({ d, n }) => !isWater(terrainAt(map, n)) && courseAt(map, n)?.out === opposite(d)));
/** A river is known to run out of the body: a hex beside it whose river comes from it. */
const drainedByRiver = (map: Mapped, body: HexId[]): boolean => body.some((h) => around(h).some(({ d, n }) => !isWater(terrainAt(map, n)) && Boolean(courseAt(map, n)?.in.includes(opposite(d)))));
/** The unexplored hexes beside a body of water. */
const unexploredBeside = (map: Mapped, body: HexId[]): Set<HexId> => new Set(body.flatMap((h) => around(h).map((x) => x.n)).filter((n) => !known(map, n)));
/** One to six unexplored hexes: the rule carries the river on; with more, exploring goes on until six are left. */
const FEW = 6;

/** Every numbered river's basin as the map stands. */
export function basins(map: Mapped): Basin[] {
  return RIVERS.filter((r) => r.drainage !== undefined && r.path.length > 0).map((r) => {
    const hexes = new Set<HexId>();
    let open = false;
    const queue: HexId[] = [r.path.find((h) => isLand(h))!];
    hexes.add(queue[0]);
    const add = (h: HexId) => { if (!hexes.has(h)) { hexes.add(h); queue.push(h); } };
    for (let i = 0; i < queue.length; i++) {
      const h = queue[i];
      const here = isWater(terrainAt(map, h));
      const course = courseAt(map, h);
      for (const { d, n } of around(h)) {
        // Upstream of a lake or swamp: the rest of the body, and any river that runs into it.
        if (here && isWater(terrainAt(map, n))) add(n);
        // A river that leaves its hex toward this one joins here, whatever this hex is.
        if (!isWater(terrainAt(map, n)) && courseAt(map, n)?.out === opposite(d)) add(n);
        // Where this hex's river comes from: water, or a hex still unexplored.
        if (!here && course?.in.includes(d)) {
          if (isWater(terrainAt(map, n))) add(n);
          else if (!known(map, n)) open = true;
        }
      }
      // A printed river's last hex waits for its continuation until a hex is mapped running into it.
      if (!map[h] && RIVERS.some((p) => p.path.at(-1) === h && !p.continuesOffMap) && !around(h).some(({ d, n }) => courseAt(map, n)?.out === opposite(d) || (course?.in.includes(d) ?? false))) open = true;
    }
    // The hexes beyond the board's edge count for the rivers that run off it (the tributaries that join among them).
    const beyond = RIVERS.filter((p) => p.offMapHexes && p.path.some((h) => hexes.has(h))).reduce((sum, p) => sum + (p.offMapHexes ?? 0), 0);
    const have = hexes.size + beyond;
    const forcing = new Set<HexId>();
    if (have < r.drainage! && !open) {
      const ends = bodies(map, hexes).filter((b) => !fedByRiver(map, b));
      const beside = new Set(ends.flatMap((b) => [...unexploredBeside(map, b)]));
      if (beside.size >= 1 && beside.size <= FEW) for (const b of ends) for (const h of b) forcing.add(h);
    }
    return { river: r.id, name: r.name, need: r.drainage!, have, hexes, open, forcing };
  });
}

/**
 * Lakes and swamps a river runs into and none runs out of, outside every numbered basin (the rule's "a river is
 * known to flow into a lake, swamp or jungle-swamp out of which no rivers are known to flow"): with one to six
 * unexplored hexes beside the water, whoever maps one of them finds the river flowing on through it.
 */
export function spilling(map: Mapped, numbered: Basin[] = basins(map)): Set<HexId> {
  const inBasin = (h: HexId) => numbered.some((b) => b.hexes.has(h));
  // Only water mapped in play can be such a body: the printed lakes and swamps have their printed rivers.
  const mapped = Object.keys(map).filter((h): h is HexId => isLand(h));
  const out = new Set<HexId>();
  for (const body of bodies(map, mapped)) {
    if (body.some(inBasin) || !fedByRiver(map, body) || drainedByRiver(map, body)) continue;
    const beside = unexploredBeside(map, body).size;
    if (beside >= 1 && beside <= FEW) for (const h of body) out.add(h);
  }
  return out;
}

/** For the board (prompt 98): each numbered river's number and the hexes counted toward it so far. */
export function drainageCounts(map: Mapped): Record<string, { need: number; have: number }> {
  return Object.fromEntries(basins(map).map((b) => [b.river, { need: b.need, have: b.have }]));
}
