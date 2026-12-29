// Spojení nově spočítaných dílců společného dílu s dosavadními: id, materiál a úpravy zůstanou dílci, který leží
// na stejném místě, a zamčený dílec zůstane, jak je. Klíč `gen` počítá řady zleva doprava, takže po přidání řady
// před první se posune – proto se u víc řad rozhoduje podle polohy a klíč je až druhý.
import { boardBox } from '../cabinet/frame.ts';
import { nextBoardId } from '../cabinet/spaces.ts';
import type { Board } from '../cabinet/types.ts';
import type { GenBoard } from './run-boards.ts';

const isGen = (b: Board) => !!b.gen?.startsWith('shared:');

/** Tentýž dílec se může posunout o zapuštění nebo přesah, ne o hloubku skříně (mm). */
const SHIFT = 200;

const over = (u: number, du: number, v: number, dv: number) => Math.min(u + du, v + dv) - Math.max(u, v);

/** Leží dva dílce v téže čáře přes sebe (stejná rovina líce i výška)? */
export function sameLine(a: GenBoard, b: GenBoard): boolean {
  const [p, q] = [boardBox({ ...a, id: '' }), boardBox({ ...b, id: '' })];
  if (a.orientation !== b.orientation || over(p.z, p.dz, q.z, q.dz) <= 1) return false;
  const [dx, dy] = [over(p.x, p.dx, q.x, q.dx), over(p.y, p.dy, q.y, q.dy)];
  // Kus se zamčeným překrývá po délce víc než jen v rohu.
  const long = 2 * Math.max(a.thickness, b.thickness);
  return a.orientation === 'side' ? dx > 1 && dy > long : dy > 1 && dx > long;
}

/** Stejný klíč a skoro stejná rovina: dílec téže řady, jen posunutý (zapuštění, odsazení, jiná délka). */
function sameRow(b: Board, g: GenBoard): boolean {
  if (b.gen !== g.gen || b.orientation !== g.orientation) return false;
  if (g.orientation === 'flat') return true;
  return Math.abs(g.orientation === 'side' ? b.x - g.x : b.y - g.y) <= SHIFT;
}

/** Nové dílce, které nahrazuje zamčený dílec `b`. */
function taken(b: Board, gens: readonly GenBoard[]): GenBoard[] {
  const line = gens.filter((g) => sameLine(b, g));
  // Zamčený a odsunutý dílec na své řadě: na ničem neleží, ale řada ho má.
  const own = gens.filter(
    (g) => sameRow(b, g) || (!line.length && b.gen === g.gen && b.orientation === g.orientation),
  );
  return [...line, ...own];
}

/** Stejný název až na stranu: po zrcadlení sestavy je z levého bočního soklu pravý (RD-106). */
const sameName = (a: string, b: string): boolean => {
  const base = (s: string) => s.replace(/ (levý|pravý)$/, '');
  return base(a) === base(b);
};

/** Dosavadní dílec ke každému novému: stejné místo, pak stejná řada (posunutá), nakonec jen klíč. */
function pairs(free: readonly Board[], gens: readonly GenBoard[]): Map<GenBoard, Board> {
  const out = new Map<GenBoard, Board>();
  const left = new Set(free);
  const pass = (fits: (b: Board, g: GenBoard) => boolean) => {
    for (const g of gens) {
      const b = out.has(g) ? undefined : [...left].find((x) => fits(x, g));
      if (!b) continue;
      out.set(g, b);
      left.delete(b);
    }
  };
  pass((b, g) => sameName(b.name, g.name) && sameLine(b, g));
  pass(sameRow);
  pass((b, g) => b.gen === g.gen);
  return out;
}

/** Klíč, který nemá žádný zamčený dílec (ten si svůj drží, i když se pořadí řad změnilo). */
function freeKey(gen: string | undefined, used: ReadonlySet<string | undefined>): string | undefined {
  let key = gen;
  for (let n = 2; key && used.has(key); n++) key = `${gen}.${n}`;
  return key;
}

const isFoamKey = (gen: string | undefined) => !!gen?.endsWith('-foam');

/** Materiál, který mají všechny dosavadní dílce dílu kromě pěny (dostane ho i nově přidaný kus). */
function commonMaterial(old: readonly Board[]): Board['materialId'] {
  const own = old.filter((b) => isGen(b) && !isFoamKey(b.gen));
  const first = own[0]?.materialId ?? null;
  return own.every((b) => (b.materialId ?? null) === first) ? first : null;
}

/** Nové dílce s id, materiálem a úpravami (výřezy, hrany) dosavadních dílců téhož místa. */
export function merged(old: readonly Board[], gens: readonly GenBoard[]): Board[] {
  const out: Board[] = old.filter((b) => !isGen(b) || b.locked);
  const locked = out.filter(isGen);
  const gone = new Set(locked.flatMap((b) => taken(b, gens)));
  const live = gens.filter((g) => !gone.has(g));
  const own = pairs(
    old.filter((b) => isGen(b) && !b.locked),
    live,
  );
  const used = new Set(locked.map((b) => b.gen));
  const common = commonMaterial(old);
  for (const g of live) {
    // Pokos je vždy podle dnešního rohu, z dosavadního dílce nezůstane.
    const { miter: _, ...prev } = own.get(g) ?? { miter: undefined };
    const id = own.get(g)?.id ?? nextBoardId([...old, ...out]);
    // Vlastní materiál dílce zůstane; bez něj platí materiál role (null by ji přebil „bez materiálu“).
    const was = own.get(g)?.materialId;
    const materialId = was ?? g.materialId ?? was;
    const added = !own.has(g) && common && !isFoamKey(g.gen) ? { materialId: common } : null;
    const gen = freeKey(g.gen, used);
    const next = { ...prev, ...g, id, ...(gen ? { gen } : {}) };
    const kept = materialId !== undefined && { materialId };
    out.push(own.has(g) ? { ...next, ...kept } : { ...next, ...added });
  }
  return out;
}
