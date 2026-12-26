// Kontroly posuvných dveří (docs/navrh-posuvne-dvere.md 4): nemožné míry příkaz odmítne s vysvětlením, co s tím;
// křídlo mimo rozsah výrobce je jen upozornění (slidingNotes).
import { roleThickness } from './roles.ts';
import { leafFront, slideMeasures, type SlideMeasures } from './sliding-measures.ts';
import { slidingSpec } from './sliding-systems.ts';
import { cabinetSlide, isSlideWing, MAX_LEAVES, MIN_LEAVES, slideOpening, wingWidth } from './sliding.ts';
import type { BoardRole, Cabinet, CorpusParams, SlidingDoors } from './types.ts';

/** Nejužší křídlo (mm). */
export const MIN_WING = 300;
/** Kolik desky zůstane pod drážkou zapuštěné kolejnice. */
const GROOVE_LEFT = 4;

const mm = (v: number) => `${String(Math.round(v * 10) / 10).replace('.', ',')} mm`;

/** Počty a dvojice kování × výplň. */
function choiceProblem(sl: SlidingDoors): string | null {
  if (!Number.isInteger(sl.leaves) || sl.leaves < MIN_LEAVES || sl.leaves > MAX_LEAVES)
    return `Počet křídel ${sl.leaves} – posuvné dveře mají ${MIN_LEAVES} až ${MAX_LEAVES} křídel`;
  if (sl.tracks !== 2 && sl.tracks !== 3) return 'Posuvné dveře mají 2 nebo 3 koleje';
  if (sl.tracks > sl.leaves)
    return `Kolejí ${sl.tracks} je víc než křídel ${sl.leaves} – kolej by zůstala prázdná`;
  if (sl.tracks > 2 && slidingSpec(sl).mount === 'front')
    return 'Dveře před korpusem jezdí ve dvou kolejích; tři koleje jdou jen mezi boky';
  if (sl.system === 'board' && sl.fill !== 'board')
    return 'Zrcadlo a sklo potřebují hliníkový rám – vyber kování „Mezi boky – rám“ (system frame)';
  if (sl.system === 'frame' && sl.fill === 'board')
    return 'Rámové kování je pro zrcadlo nebo sklo – pro desku vyber „Mezi boky – deska“ (system board)';
  return null;
}

/** Kolejnice: musí pojmout koleje a zapuštěná nesmí projít deskou. */
function railProblem(sl: SlidingDoors, m: SlideMeasures, s: number): string | null {
  const k = slidingSpec(sl);
  const span = (sl.tracks - 1) * m.pitch;
  if (k.mount === 'inset' && k.joint.top) {
    const [top, bottom] = [span + m.leaf + 2, span + 6];
    if (m.top.width < top - 0.05)
      return `Horní kolejnice ${mm(m.top.width)} křídla nepojme: zajíždějí do ní a potřebují aspoň ${mm(top)}. Rozšiř ji, nebo zmenši mezeru mezi křídly`;
    if (m.bottom.width < bottom - 0.05)
      return `Dolní kolejnice ${mm(m.bottom.width)} nepojme ${sl.tracks} koleje po ${mm(m.pitch)}: potřebuje aspoň ${mm(bottom)}. Rozšiř ji, nebo zmenši mezeru mezi křídly`;
    if (m.top.height < 15)
      return `Horní kolejnice ${mm(m.top.height)} je nízká: křídlo by z ní vypadlo (aspoň 15 mm)`;
    return null;
  }
  if (sl.system === 'front') return null;
  for (const [r, name] of [
    [m.top, 'Horní'],
    [m.bottom, 'Dolní'],
  ] as const) {
    if (r.height > s - GROOVE_LEFT)
      return `${name} kolejnice je zapuštěná a drážka ${mm(r.height)} by deskou tl. ${mm(s)} skoro prošla – nejvýš ${mm(s - GROOVE_LEFT)}`;
    if (k.mount === 'inset' && r.width > m.leaf)
      return `${name} kolejnice ${mm(r.width)} je širší než křídlo ${mm(m.leaf)}: byla by vidět a sousední by se dotkly`;
  }
  return null;
}

/** Mezera, odsazení a volné místo pod dnem. */
function placeProblem(p: CorpusParams, sl: SlidingDoors, m: SlideMeasures, lift: number): string | null {
  const k = slidingSpec(sl);
  if (m.gap < k.minGap - 0.05)
    return `Mezera mezi křídly ${mm(m.gap)} je malá: křídla by o sebe drhla. Toto kování potřebuje aspoň ${mm(k.minGap)}`;
  if (m.setback < k.minSetback)
    return k.mount === 'front'
      ? `Mezera od korpusu ${mm(m.setback)} je malá: mezi korpus a zadní křídlo se musí vejít vozík (aspoň ${mm(k.minSetback)})`
      : `Odsazení ${mm(m.setback)} je malé: kolejnice by vyčnívala před skříň (aspoň ${mm(k.minSetback)})`;
  if (k.mount !== 'front') return null;
  if (p.plinthStyle === 'flush' && p.plinth > 0)
    return 'Předsazený sokl stojí v místě vodítek pod dnem – dveře před korpusem chtějí sokl zapuštěný nebo nožky';
  const need = Math.max(k.under, sl.system === 'front' ? m.bottom.height * 2 : 0);
  if (p.plinth + lift < need)
    return `Dveře před korpusem mají vodítko pod dnem a přesahují ho: skříň potřebuje sokl aspoň ${mm(need)} (teď ${mm(p.plinth + lift)}), nebo dveře mezi boky`;
  return null;
}

/** Křídla a vnitřek: šířka, výška a co zbude za kolejnicemi. */
function sizeProblem(
  p: CorpusParams,
  t: (r: BoardRole) => number,
  sl: SlidingDoors,
  m: SlideMeasures,
): string | null {
  const o = slideOpening(p, t('carcass'), sl, m);
  const w = wingWidth(o.width, sl);
  if (sl.overlap >= w / 2)
    return `Překrytí ${sl.overlap} mm je moc velké na křídlo široké ${Math.round(w)} mm`;
  if (w < MIN_WING) return `Křídlo by mělo ${Math.round(w)} mm – nejužší posuvné křídlo je ${MIN_WING} mm`;
  if (o.height < MIN_WING) return `Na posuvné dveře chybí výška (křídlo ${Math.round(o.height)} mm)`;
  if (p.depth - m.inner - t('back') < 100)
    return `Hloubka ${p.depth} mm nestačí: dveře zaberou ${m.inner} mm, za nimi má zbýt aspoň 100 mm`;
  return null;
}

/** Proč posuvné dveře do skříně nejdou; null = v pořádku. `lift` = spodek skříně nad podlahou. */
export function slidingProblem(
  p: CorpusParams,
  t: (r: BoardRole) => number,
  sl: SlidingDoors,
  lift = 0,
): string | null {
  const choice = choiceProblem(sl);
  if (choice) return choice;
  const m = slideMeasures(sl, t('door'));
  return placeProblem(p, sl, m, lift) ?? railProblem(sl, m, t('carcass')) ?? sizeProblem(p, t, sl, m);
}

type Doors = Pick<Cabinet, 'corpus' | 'roles' | 'sliding' | 'elevation'>;

/** Kontrola posuvných dveří skříně po změně korpusu (rozměry, šablona); bez posuvných dveří null. */
export const cabinetSlidingProblem = (c: Doors): string | null =>
  c.sliding && c.corpus
    ? slidingProblem(c.corpus, (r) => roleThickness(c.roles, r), c.sliding, c.elevation)
    : null;

/** Upozornění: křídlo mimo rozsah, pro který se takové kování vyrábí. */
export function slidingNotes(c: Pick<Cabinet, 'boards' | 'sliding'>): string[] {
  const wing = c.boards.find(isSlideWing);
  if (!c.sliding || !wing) return [];
  const { wing: lim } = slidingSpec(c.sliding);
  const [w, h] = [Math.round(wing.length), Math.round(wing.width)];
  const out: string[] = [];
  if (w < lim.minWidth || w > lim.maxWidth)
    out.push(`Křídlo je široké ${w} mm, takové kování se dělá pro ${lim.minWidth} až ${lim.maxWidth} mm.`);
  if (h > lim.maxHeight)
    out.push(`Křídlo je vysoké ${h} mm, takové kování unese nejvýš ${lim.maxHeight} mm.`);
  return out;
}

/** Míry dveří pro panel a dotaz AI: skutečně použité hodnoty i to, co je zadané ručně. */
export function slidingFacts(c: Pick<Cabinet, 'boards' | 'roles' | 'sliding' | 'corpus'>) {
  const m = cabinetSlide(c);
  const wing = c.boards.find(isSlideWing);
  if (!c.sliding || !m || !wing) return null;
  return {
    system: c.sliding.system,
    gap: m.gap,
    setback: m.setback,
    topRail: m.top,
    bottomRail: m.bottom,
    overlap: c.sliding.overlap,
    wing: { width: wing.length, height: wing.width, depth: m.leaf },
    /** Kolik hloubky dveře zaberou (před vnitřkem) a kde začíná korpus. */
    taken: m.inner,
    body: m.body,
    frontLeaf: leafFront(c.sliding, m, c.sliding.tracks - 1),
    notes: slidingNotes(c),
  };
}
