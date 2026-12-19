// Měřítko oblasti a ověření kót (navrh-pdf-podklad 4.4, Rozhodl Code 4, PM2): kandidáti z kót (číslo ÷
// vzdálenost značek, zaokrouhleno na řadu měřítek) a z textu „1:xx“; ověření všemi kótami s tolerancí
// 1 % nebo 5 mm. Rozbor jen navrhuje a dokládá – měřítko volí AI.
import type { RefDimRaw } from './dims.ts';

/** Řada měřítek výkresů (1:x). */
export const SCALE_SERIES = [1, 2, 2.5, 5, 10, 15, 20, 25, 50, 75, 100, 125, 200, 250, 500, 1000] as const;
/** Rozumné měřítko z kót (fronta-nalezu-2 PK-3); text „1:1000“ u situace platí dál. */
export const DIM_SCALE_MIN = 1;
export const DIM_SCALE_MAX = 500;
/** Tolerance kóty: 1 % čísla, nejméně 5 mm. */
export const DIM_TOL_SHARE = 0.01;
export const DIM_TOL_MIN = 5;

/** Měřítko zaokrouhlené na řadu (do 2 %), jinak na celé číslo. */
export function snapScale(raw: number): number {
  const near = SCALE_SERIES.find((s) => Math.abs(raw - s) <= s * 0.02);
  return near ?? (raw >= 1 ? Math.round(raw) : Math.round(raw * 100) / 100);
}

/** Rozdíl kóty (číslo − změřeno × měřítko) a zda je v toleranci. */
export function dimCheck(value: number, measured: number, scale: number) {
  const diff = value - measured * scale;
  return { diff, ok: Math.abs(diff) <= Math.max(DIM_TOL_SHARE * value, DIM_TOL_MIN) };
}

/** Změřená délka kóty při měřítku: hlavní úsek, a když nesouhlasí, souhlasící sousední (shifted). */
export function resolveMeasured(d: RefDimRaw & { measured: number }, scale: number) {
  if (dimCheck(d.value, d.measured, scale).ok) return { measured: d.measured, shifted: false };
  const alt = d.alt?.find((m) => dimCheck(d.value, m, scale).ok);
  return alt === undefined ? { measured: d.measured, shifted: false } : { measured: alt, shifted: true };
}

/** Měřítka zapsaná v textech („M 1:25“, „1 : 20“). */
export function scaleTexts(strs: readonly string[]): { scale: number; str: string }[] {
  return strs.flatMap((str) =>
    [...str.matchAll(/(?:^|[^\d.,])1\s*:\s*(\d+(?:[.,]\d+)?)(?![\d])/g)].flatMap((m) => {
      const scale = Number((m[1] as string).replace(',', '.'));
      return scale > 0 ? [{ scale, str: str.trim() }] : [];
    }),
  );
}

export interface RefScaleCandidate {
  readonly scale: number;
  /** Kolik ověřitelných kót souhlasí z kolika. */
  readonly agree: number;
  readonly total: number;
  readonly evidence: readonly string[];
}

/** Kóty, které jde ověřit (lineární, se značkami). */
export const checkable = (dims: readonly RefDimRaw[]) =>
  dims.filter(
    (d): d is RefDimRaw & { measured: number } => d.measured !== null && !d.flags.includes('noMarks'),
  );

/** Kandidáti měřítka s důkazy, nejlepší první (nejvíc souhlasících kót, pak text). */
export function scaleCandidates(
  dims: readonly RefDimRaw[],
  regionTexts: readonly string[],
  sheetTexts: readonly string[],
): RefScaleCandidate[] {
  const ok = checkable(dims).filter((d) => d.measured > 0);
  const fromDims = new Set(
    ok.map((d) => snapScale(d.value / d.measured)).filter((s) => s >= DIM_SCALE_MIN && s <= DIM_SCALE_MAX),
  );
  const inRegion = scaleTexts(regionTexts);
  const onSheet = scaleTexts(sheetTexts);
  const all = new Set([...fromDims, ...inRegion.map((t) => t.scale), ...onSheet.map((t) => t.scale)]);
  const out = [...all].map((scale) => {
    const agree = ok.filter((d) => dimCheck(d.value, resolveMeasured(d, scale).measured, scale).ok).length;
    const evidence = [
      ...(agree ? [`kóty ${agree}/${ok.length} souhlasí`] : []),
      ...inRegion.filter((t) => t.scale === scale).map((t) => `text „${t.str}“ v oblasti`),
      ...onSheet.filter((t) => t.scale === scale).map((t) => `text „${t.str}“ na listu`),
    ];
    return { scale, agree, total: ok.length, evidence };
  });
  const textual = (c: RefScaleCandidate) => c.evidence.length - (c.agree ? 1 : 0);
  return out
    .filter((c) => c.evidence.length > 0)
    .sort((a, b) => b.agree - a.agree || textual(b) - textual(a) || a.scale - b.scale)
    .slice(0, 4);
}
