// Migrace projektu 53 → 54 (pokyn uživatele 2026-11-30 – pásek se zadává výškou spodní hrany na líci sloupku
// od podlahy a úhlem): uložené umístění pásku `arm` (vzdálenost spoje s vaznicí) se nahradí `footHeight`.
// Geometrie pásku se nemění: začátek osy leží na líci sloupku, spodní hrana je o půl výšky průřezu kolmo níž.
type Obj = Record<string, unknown>;

const r1 = (v: number) => Math.round(v * 10) / 10;
const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

function migrateBrace(data: Obj, el: Obj): Obj {
  const place = el['place'] as Obj | undefined;
  if (el['category'] !== 'beam' || place?.['kind'] !== 'brace' || place['footHeight'] !== undefined)
    return el;
  const storeys = (data['storeys'] ?? {}) as Record<string, Obj>;
  const types = (data['beamTypes'] ?? {}) as Record<string, Obj>;
  const elements = (data['elements'] ?? {}) as Record<string, Obj>;
  const post = elements[String(place['postId'])];
  const elev = (id: unknown) => num(storeys[String(id)]?.['elevation']);
  const h = num(types[String(el['typeId'])]?.['height'], 100);
  const a = (num(place['angle'], 45) * Math.PI) / 180;
  const z = num((el['start'] as Obj | undefined)?.['z']) + elev(el['storeyId']) - elev(post?.['storeyId']);
  const { arm: _arm, ...rest } = place;
  return { ...el, place: { ...rest, footHeight: r1(z - h / 2 / Math.cos(a)) } };
}

export function projectV53toV54(data: Obj): Obj {
  const elements = (data['elements'] ?? {}) as Record<string, Obj>;
  const out = Object.fromEntries(Object.entries(elements).map(([k, el]) => [k, migrateBrace(data, el)]));
  return { ...data, elements: out };
}
