// Kontroly zábradlí (katalog-schodiste 33; ČSN 74 3305, ČSN 73 4130): upozorní, nebrání (rozhodnutí 7).
// Výška pod požadovanou, mezera výplně a spodní mezera nad mez (koule), lezitelná výplň (vodorovná lanka),
// přesah madla za první / poslední stupeň. Text jako u schodiště: hodnota (mez) a zdroj.
import type { RailingGeometry } from './geometry.ts';

export interface RailingCheck {
  readonly key: string;
  readonly ok: boolean;
  readonly text: string;
  /** Zdroj (norma, sada pravidel). */
  readonly source: string;
}

const mm = (v: number) => `${Math.round(v)} mm`;

/** Největší světlá mezera výplně (mm); null = plná výplň (sklo, plech), Infinity = bez výplně. */
export function infillGap(g: RailingGeometry): number {
  const f = g.type.infill;
  if (f.kind === 'glass' || f.kind === 'panel') return 0;
  if (f.kind === 'none') return g.height - g.type.topRail.depth - f.bottomGap;
  if (f.kind === 'cables') {
    const top = g.height - g.type.topRail.depth - f.bottomGap;
    const n = Math.max(1, Math.ceil(top / Math.max(10, f.spacing) - 1e-6));
    return top / n - f.size;
  }
  return f.spacing;
}

export function railingChecks(g: RailingGeometry): RailingCheck[] {
  const R = g.rules;
  const src = `${R.name}${R.verified ? '' : ' (k ověření)'}`;
  const out: RailingCheck[] = [];
  const need = g.depth > R.requiredFrom;
  out.push({
    key: 'height',
    ok: g.height >= g.requiredHeight - 0.5,
    text:
      `Výška madla ${mm(g.height)} (nejméně ${mm(g.requiredHeight)}, volná hloubka ${mm(g.depth)}` +
      `${need ? '' : ', zábradlí není nutné'})`,
    source: src,
  });
  const gap = infillGap(g);
  out.push({
    key: 'gap',
    ok: gap <= R.gapMax + 0.5,
    text: `Mezera výplně ${mm(gap)} (nejvýš ${mm(R.gapMax)}, koule)`,
    source: src,
  });
  out.push({
    key: 'bottom',
    ok: g.type.infill.kind === 'none' || g.type.infill.bottomGap <= R.gapMax,
    text: `Spodní mezera ${mm(g.type.infill.bottomGap)} (nejvýš ${mm(R.gapMax)})`,
    source: src,
  });
  if (R.nonClimbable)
    out.push({
      key: 'climb',
      ok: g.type.infill.kind !== 'cables',
      text:
        g.type.infill.kind === 'cables'
          ? 'Vodorovná lanka jsou lezitelná – kde se pohybují děti, použijte svislou nebo plnou výplň'
          : 'Výplň není lezitelná',
      source: src,
    });
  // Přesah madla za první a poslední stupeň (ČSN 73 4130) – zvlášť na každém konci na rameni.
  (['start', 'end'] as const).forEach((end, i) => {
    if (!g.sloped[i]) return;
    const v = g.extension[i] ?? 0;
    out.push({
      key: end === 'start' ? 'extensionStart' : 'extensionEnd',
      ok: v >= R.extensionMin,
      text: `Přesah madla ${end === 'start' ? 'na začátku' : 'na konci'} ${mm(v)} (nejméně ${mm(R.extensionMin)})`,
      source: 'ČSN 73 4130 (k ověření)',
    });
  });
  return out;
}
