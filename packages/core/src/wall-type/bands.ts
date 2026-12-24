// Výškové pásy typu stěny (základ 10, docs/editor-typu-skladby.md): názvy, přidání, rozdělení, smazání, výška
// a ustoupení. Pásy jdou zdola nahoru, nejvyšší je hlavní: vyplní zbytek výšky a patří mu referenční čára.
import { bandRecess } from '../wall/layers.ts';
import type { HeightBand, LayerFunction, WallType } from './types.ts';

/** Výška nového pásu: obvyklý sokl (mm). */
export const DEFAULT_BAND_HEIGHT = 300;

const EPS = 0.001;
const round = (v: number) => Math.round(v * 1000) / 1000;

export const mainBandIndex = (t: WallType): number => t.bands.length - 1;

/** Hlavní (nejvyšší) pás typu. */
export const mainBandOf = (t: WallType): HeightBand => t.bands[mainBandIndex(t)] as HeightBand;

/** Název pásu: „Hlavní pás“, nejnižší „Sokl“, mezi nimi „Pás 2“… */
export function bandName(t: Pick<WallType, 'bands'>, i: number): string {
  if (i === t.bands.length - 1) return 'Hlavní pás';
  return i === 0 ? 'Sokl' : `Pás ${i + 1}`;
}

/** Kopie pásu s vlastní skladbou (úprava vrstev jednoho pásu nezmění druhý). */
const copyBand = ({ compositionId: _c, ...b }: HeightBand, height: number): HeightBand => ({ ...b, height });

const withBands = (t: WallType, bands: readonly HeightBand[]): WallType => ({ ...t, bands });

/** Nový pás těsně pod hlavním, se stejnými vrstvami; hlavní pás o něj ustoupí nahoru. */
export function addBand(t: WallType, height: number): WallType {
  const at = mainBandIndex(t);
  const main = t.bands[at] as HeightBand;
  return withBands(t, [...t.bands.slice(0, at), copyBand(main, height), main]);
}

/** Pás rozdělený na dva: spodní díl má výšku `lower`, horní zbytek (hlavní pás zůstane hlavním). */
export function splitBand(t: WallType, i: number, lower: number): WallType {
  const b = t.bands[i] as HeightBand;
  if (b.height === null) return addBand(t, lower);
  const upper = { ...b, height: round(b.height - lower) };
  return withBands(t, [...t.bands.slice(0, i), copyBand(b, lower), upper, ...t.bands.slice(i + 1)]);
}

/** Posun pásu; nula se neukládá. */
const withOffset = ({ offset: _o, ...b }: HeightBand, offset: number): HeightBand =>
  Math.abs(offset) < EPS ? b : { ...b, offset: round(offset) };

/**
 * Typ bez pásu `i`: jeho výšku převezme pás nad ním, takže pásy výš zůstanou na místě. Po smazání hlavního
 * pásu je hlavní ten pod ním a posuny ostatních se přepočítají k němu.
 */
export function removeBand(t: WallType, i: number): WallType {
  const gone = t.bands[i] as HeightBand;
  const rest = t.bands.filter((_, k) => k !== i);
  if (gone.height !== null) {
    const above = rest[i] as HeightBand;
    if (above.height === null) return withBands(t, rest);
    const grown = { ...above, height: round(above.height + gone.height) };
    return withBands(
      t,
      rest.map((b, k) => (k === i ? grown : b)),
    );
  }
  const main = rest[rest.length - 1] as HeightBand;
  const base = main.offset ?? 0;
  return withBands(
    t,
    rest.map((b) =>
      b === main ? withOffset({ ...b, height: null }, 0) : withOffset(b, (b.offset ?? 0) - base),
    ),
  );
}

/** Vnější izolace pásu (za jádrem směrem ven); −1 = pás ji nemá. */
export function outerInsulation(b: HeightBand): number {
  const last = (fn: LayerFunction) => b.layers.map((l) => l.function).lastIndexOf(fn);
  const at = last('insulation');
  return at > last('core') ? at : -1;
}

/**
 * Pás, jehož vnější líc je `recess` mm za lícem hlavního pásu (záporné = vystupuje). Mění se tloušťka vnější
 * izolace, protože jádro stojí nad sebou; bez izolace se posune celý pás. Null = izolace by zmizela.
 */
export function recessedBand(main: HeightBand, b: HeightBand, recess: number): HeightBand | null {
  const delta = bandRecess(main, b) - recess;
  if (Math.abs(delta) < EPS) return b;
  const at = outerInsulation(b);
  if (at < 0) return withOffset(b, (b.offset ?? 0) + delta);
  const thickness = round((b.layers[at]?.thickness ?? 0) + delta);
  if (thickness <= 0) return null;
  return { ...b, layers: b.layers.map((l, i) => (i === at ? { ...l, thickness } : l)) };
}

export const bandWithOffset = withOffset;
