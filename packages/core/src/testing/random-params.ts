// Náhodné, ale opakovatelné parametry příkazu podle jeho schématu (revize 12-29): id z modelu (občas cizí nebo
// vymyšlené), body v obrysu domu, čísla v mezích. Jen pro testy – hledá příkaz, který spadne nebo poškodí model.
import type { JsonSchema } from '../commands/schema.ts';
import type { Model } from '../model/types.ts';

const NUMBERS = [0, 1, 10, 45, 90, 150, 300, 600, 900, 1200, 2000, 2700, 3000, 6000, -100, -1000, 0.5];

/** Druhy prvků uložené společně v `elements`. */
const KINDS = ['walls', 'slabs', 'roofs', 'beams'];

/** V domě není žádný prvek, který příkaz potřebuje. */
export class NothingToPick extends Error {}

/** Lineární kongruentní generátor: stejné semínko = stejná řada. */
export function randomSource(seed: number) {
  let s = seed;
  const next = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
  const pick = <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)] as T;
  return { next, pick };
}
export type RandomSource = ReturnType<typeof randomSource>;

interface Pool {
  /** Id podle části modelu nebo druhu prvku (malými písmeny, množné číslo: walls, storeys…). */
  readonly by: ReadonlyMap<string, readonly string[]>;
  readonly all: readonly string[];
  readonly box: { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number };
}

export function idPool(m: Model): Pool {
  // Prázdný seznam = takový prvek v domě není (příkaz pro něj nemá smysl zkoušet).
  const by = new Map<string, string[]>(KINDS.map((k) => [k, []]));
  const add = (key: string, id: string) => {
    const list = by.get(key);
    if (list) list.push(id);
    else by.set(key, [id]);
  };
  for (const [part, records] of Object.entries(m))
    if (records && typeof records === 'object' && !Array.isArray(records)) {
      by.set(part.toLowerCase(), []);
      for (const [id, r] of Object.entries(records as Record<string, { id?: string } | null>))
        if (r?.id === id) add(part.toLowerCase(), id);
    }
  for (const e of Object.values(m.elements)) add(`${e.category}s`, e.id);
  const pts = Object.values(m.elements).flatMap((e) =>
    e.category === 'wall' ? [e.path.start, e.path.end] : [],
  );
  const [xs, ys] = [pts.map((p) => p.x), pts.map((p) => p.y)];
  const box = pts.length
    ? { x0: Math.min(...xs) - 1000, y0: Math.min(...ys) - 1000, x1: Math.max(...xs), y1: Math.max(...ys) }
    : { x0: -2000, y0: -2000, x1: 8000, y1: 8000 };
  return { by, all: [...by.values()].flat(), box };
}

/** Id pro parametr `name` příkazu `command`: `typeId` u slab.create i slabType.update je typ desky. */
function idFor(name: string, p: Pool, r: RandomSource): string {
  const chance = r.next();
  if (chance < 0.05) return 'neni-v-modelu';
  if (chance < 0.1) return r.pick(p.all);
  const [command = '', field = ''] = name.split('/');
  const own = command.replace(/\..*/, '').toLowerCase();
  const base = field.replace(/Ids?$/, '').toLowerCase();
  const forms = [base, base === 'type' || base === 'id' ? own : '', base === 'type' ? `${own}type` : ''];
  const names = forms.flatMap((n) => [`${n}s`, `${n.replace(/y$/, 'ie')}s`]).reverse();
  const key =
    names.find((k) => p.by.has(k)) ?? [...p.by.keys()].find((k) => base.length > 3 && k.endsWith(`${base}s`));
  const list = p.by.get(key ?? (base === 'host' ? 'walls' : ''));
  if (list && !list.length) throw new NothingToPick(name);
  return r.pick(list ?? p.all);
}

function numberFor(s: JsonSchema, name: string, p: Pool, r: RandomSource): number {
  if (name.endsWith('/x')) return Math.round(p.box.x0 + r.next() * (p.box.x1 - p.box.x0));
  if (name.endsWith('/y')) return Math.round(p.box.y0 + r.next() * (p.box.y1 - p.box.y0));
  const fits = NUMBERS.filter(
    (n) =>
      n >= (s.minimum ?? -Infinity) &&
      n > (s.exclusiveMinimum ?? -Infinity) &&
      n <= (s.maximum ?? Infinity) &&
      (s.type === 'number' || Number.isInteger(n)),
  );
  return fits.length ? r.pick(fits) : (s.minimum ?? 1);
}

/** Hodnota podle schématu; `name` = příkaz/pole. Nepovinných polí se vyplní nejvýš třetina, v průměru do tří. */
export function randomValue(s: JsonSchema, name: string, p: Pool, r: RandomSource): unknown {
  if (s.enum) return r.pick(s.enum);
  if (s.oneOf) return randomValue(r.pick(s.oneOf), name, p, r);
  if (s.type === 'null') return null;
  if (s.type === 'boolean') return r.next() < 0.5;
  if (s.type === 'number' || s.type === 'integer') return numberFor(s, name, p, r);
  if (s.type === 'string') {
    if (s.description === 'GlobalId' || /Ids?$/.test(name)) return idFor(name, p, r);
    return s.pattern ? '#aabbcc' : r.pick(['A', 'Zkouška']);
  }
  if (s.type === 'array') {
    const n = Math.max(s.minItems ?? 0, Math.min(s.maxItems ?? 9, r.pick([1, 1, 2, 3, 4])));
    return Array.from({ length: n }, () => randomValue(s.items ?? {}, name, p, r));
  }
  const fields = Object.entries(s.properties ?? {});
  const chance = Math.min(0.35, 3 / fields.length);
  return Object.fromEntries(
    fields.flatMap(([k, v]) =>
      s.required?.includes(k) || r.next() < chance
        ? [[k, randomValue(v, `${name.split('/')[0]}/${k}`, p, r)]]
        : [],
    ),
  );
}
