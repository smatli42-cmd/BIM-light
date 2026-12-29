// Úpravy částí základového pasu jako parametry příkazu footingType.update (posílá celý seznam částí shora dolů).
// Čisté funkce bez rozhraní.
import {
  FOOTING_SAMPLE,
  footingSampleHeight,
  widthOf,
  type FootingPart,
  type FootingProfile,
  type FootingType,
  type FootingWidth,
} from '@bim-light/core';

/** Část bez id = nová (id jí dá příkaz). */
export type PartDraft = Omit<FootingPart, 'id'> & { readonly id?: string };

/** Šířka nosné vrstvy, na které editor ukazuje míry (vzorová stěna v náhledu). */
export const HOST = FOOTING_SAMPLE.host;
export const partWidth = (p: Pick<FootingPart, 'width'>): number => widthOf(p.width, HOST);

/** Výška části ve vzoru v náhledu; zbytek je to, co zbude po pevných částech. */
export function sampleHeight(t: FootingType, i: number): number {
  const h = t.parts[i]?.height ?? 0;
  if (h !== 'rest') return h;
  return footingSampleHeight(t) - t.parts.reduce((s, p) => s + (p.height === 'rest' ? 0 : p.height), 0);
}

/** Nejširší část – ta, kterou typ stojí na zemi a podle které se jmenuje. */
export const mainPart = (t: FootingType): number =>
  t.parts.reduce((best, p, i) => (partWidth(p) > partWidth(t.parts[best] ?? p) ? i : best), 0);

/** Změna části; undefined = pole, které nový tvar nemá, zmizí. */
export type PartPatch = { readonly [K in keyof FootingPart]?: FootingPart[K] | undefined };

const known = (x: PartPatch): PartDraft =>
  Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined)) as unknown as PartDraft;

export const patched = (t: FootingType, i: number, patch: PartPatch): PartDraft[] =>
  t.parts.map((p, n) => (n === i ? known({ ...p, ...patch }) : p));

/** Přesune část `from` na místo `to` (shora dolů); null = zůstane. */
export function moved(t: FootingType, from: number, to: number): PartDraft[] | null {
  const part = t.parts[from];
  if (!part || to === from || to < 0 || to >= t.parts.length) return null;
  const rest = t.parts.filter((_, i) => i !== from);
  return [...rest.slice(0, to), part, ...rest.slice(to)];
}

/** Kam patří část `from` puštěná do mezery `slot` výpisu (0 = nad první). */
export const dropIndex = (from: number, slot: number): number => (slot > from ? slot - 1 : slot);

const inserted = (t: FootingType, at: number, part: PartDraft): PartDraft[] => [
  ...t.parts.slice(0, at),
  part,
  ...t.parts.slice(at),
];

/** Kopie pod vybranou částí; zbytek výšky smí mít jen jedna, kopie proto dostane výšku z náhledu. */
export function withCopy(t: FootingType, i: number): PartDraft[] {
  const from = t.parts[i];
  if (!from) return [...t.parts];
  const { id: _id, module: _m, ...part } = from;
  return inserted(t, i + 1, { ...part, height: sampleHeight(t, i) });
}

/** Nová část pod vybranou: podkladní vrstva 100 mm stejné šířky a materiálu. */
export function withNew(t: FootingType, i: number): PartDraft[] {
  const near = t.parts[i] ?? t.parts.at(-1);
  if (!near) return [];
  return inserted(t, (t.parts.indexOf(near) || 0) + 1, {
    name: 'Podkladní vrstva',
    materialId: near.materialId,
    profile: 'rect',
    width: near.width,
    height: 100,
  });
}

export const without = (t: FootingType, i: number): PartDraft[] => t.parts.filter((_, n) => n !== i);

/** Přepnutí šířky; výsledná šířka na vzorové stěně zůstane stejná. */
export function switchedWidth(w: FootingWidth, to: 'host' | 'fixed'): FootingWidth {
  const now = widthOf(w, HOST);
  if (to === 'fixed') return 'fixed' in w ? w : { fixed: now };
  if (!('fixed' in w)) return w;
  const over = (now - HOST) / 2;
  return { from: 'host', left: over, right: over, min: Math.min(now, 500) };
}

/** Zkosení na polovinu výšky části; část se zbytkem výšky dostane jednu tvárnici. */
export const slopeFor = (height: FootingPart['height']): number =>
  height === 'rest' ? 250 : Math.round(height / 100) * 50 || height;

/** Tvar části; nahoře je o 150 mm na každé straně užší. */
export function reshaped(p: FootingPart, profile: FootingProfile): PartPatch {
  const slope = profile === 'taper' ? { taperHeight: p.taperHeight ?? slopeFor(p.height) } : null;
  return {
    profile,
    ...(p.taperHeight && !slope && { taperHeight: undefined }),
    ...slope,
    ...(profile !== 'rect' && !p.topWidth && { topWidth: narrower(p) }),
  };
}

function narrower(p: FootingPart): FootingWidth {
  const now = widthOf(p.width, HOST);
  const less = Math.min(150, Math.max(0, Math.floor(now / 4)));
  return 'fixed' in p.width
    ? { fixed: now - 2 * less }
    : {
        from: 'host',
        left: (now - HOST) / 2 - less,
        right: (now - HOST) / 2 - less,
        min: Math.max(1, Math.min(p.width.min, now) - 2 * less),
      };
}

/** Zbytek výšky vyplní část `to` (−1 = žádná); dosavadní dostane pevnou výšku z náhledu, modul jde s ním. */
export function restTo(t: FootingType, to: number): PartDraft[] {
  const from = t.parts.findIndex((p) => p.height === 'rest');
  const module = t.parts[from]?.module;
  return t.parts.map((p, i): PartDraft => {
    const { module: _m, ...part } = p;
    if (i === to) return { ...part, height: 'rest', ...(module && { module }) };
    return i === from ? { ...part, height: sampleHeight(t, i) } : p;
  });
}

/** Výška spodní pevné části, když modul zůstane prázdný (0): zbytek se nedělí na tvárnice. */
export function withModule(t: FootingType, i: number, module: number): PartDraft[] {
  return t.parts.map((p, n): PartDraft => {
    if (n !== i) return p;
    const { module: _m, ...part } = p;
    return module !== 0 ? { ...part, module } : part;
  });
}
