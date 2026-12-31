// Kóty 2D kresby (ED4; AutoCAD DIMRADIUS / DIMDIAMETER / DIMANGULAR / DIMARC / DIMALIGNED): klik na oblouk,
// kružnici nebo čáry (u zarovnané dva body – úchyty kresby i bod vložení bloku se navážou samy), pak poloha
// kóty živě podle kurzoru a klik. Jeden příkaz jádra draft.dimension na každé ploše.
import { dimValue, pickedEdge, type DraftDimKind, type Vec2 } from '@bim-light/core';
import type { EditInput, EditOp, OpView } from './op-types.ts';

const pick = (hint: string) => ({ kind: 'pick' as const, hint });
const point = (hint: string) => ({ kind: 'point' as const, hint });
const xy = (p: Vec2) => ({ x: p.x, y: p.y });
/** Pero, typ čáry, barva a hladina z info boxu (vlastník kóty = vlastník kótované kresby). */
const OWNER_KEYS = new Set(['storeyId', 'sectionId', 'sheetId', 'titleBlockId', 'blockId']);
const look = (v: OpView) =>
  Object.fromEntries(Object.entries(v.create()).filter(([k]) => !OWNER_KEYS.has(k)));

function onArc(dim: DraftDimKind, what: string): EditOp {
  return {
    steps: () => [
      pick(`${what}: klikni na ${dim === 'arcLength' ? 'oblouk' : 'oblouk nebo kružnici'}`),
      point(`${what}: umísti kótu klikem`),
    ],
    command(v, next) {
      const i = v.inputs[0];
      if (!i?.id) return null;
      return {
        name: 'draft.dimension',
        params: { ...look(v), dim, of: [i.id], near: [xy(i.point)], at: xy(next.point) },
      };
    },
  };
}

export const DIM_RADIUS = onArc('radius', 'Kóta poloměru');
export const DIM_DIAMETER = onArc('diameter', 'Kóta průměru');
export const DIM_ARC = onArc('arcLength', 'Délka oblouku');

const angleCmd = (v: OpView, a: EditInput, b: EditInput, at: Vec2) =>
  a.id && b.id
    ? {
        name: 'draft.dimension',
        params: { ...look(v), dim: 'angle', of: [a.id, b.id], near: [xy(a.point), xy(b.point)], at: xy(at) },
      }
    : null;

export const DIM_ANGLE: EditOp = {
  steps: () => [
    pick('Kóta úhlu: klikni na první čáru'),
    pick('Kóta úhlu: klikni na druhou čáru'),
    point('Kóta úhlu: umísti kótu do výseče, kterou chceš kótovat; klik'),
  ],
  command(v, next) {
    const [a, b] = v.inputs;
    return a && b ? angleCmd(v, a, b, next.point) : null;
  },
  /** Nad druhou čárou je vidět budoucí úhel (pokyn uživatele 2026-12-31). */
  peek(v, next) {
    const [a, b] = v.inputs;
    return a && !b && next.id !== a.id ? angleCmd(v, a, next, next.point) : null;
  },
};

/** Klik na čáru mimo úchyt (ne bod): kóta měří čáru (standard 2.20). */
const onLine = (v: OpView, i: EditInput | undefined) => {
  const d = i?.id ? v.draft(i.id) : undefined;
  return !!d && !!i && !!pickedEdge(d, i.point);
};
const pickOf = (i: EditInput) => ({ point: xy(i.point), ...(i.id && { id: i.id }) });

const alignedCmd = (v: OpView, picks: readonly EditInput[], at: Vec2) => ({
  name: 'draft.dimension',
  params: {
    ...v.create(),
    dim: v.opt.has('Z') ? 'aligned' : 'linear',
    picks: picks.map(pickOf),
    at: xy(at),
  },
});

/**
 * Kóta (AutoCAD DIM / DIMLINEAR, Archicad; standard 2.20): klik na úchyt = bod, na čáru = čára. Po čáře klik
 * mimo kresbu kótu jedné čáry rovnou umístí, klik na další čáru nebo bod přidá druhý. Dva body: vodorovně nebo
 * svisle podle polohy kurzoru, volba Z = zarovnaná (šikmo).
 */
export const DIM_ALIGNED: EditOp = {
  options: { Z: 'Zarovnaná (šikmo po spojnici bodů)' },
  steps(v) {
    const first = point('Kóta: klikni na čáru (celá čára) nebo na bod (úchyt konce, středu…)');
    const second = onLine(v, v.inputs[0])
      ? point('Kóta: další čára nebo bod; klik mimo = délka této čáry')
      : point('Kóta: druhý bod nebo čára');
    const place = point('Kóta: táhni na místo (vodorovně / svisle podle kurzoru, Z = šikmo); klik');
    const [a, b] = v.inputs;
    // Klik do volna nebo znovu na tutéž čáru = umístění kóty její délky.
    const done = a && b && onLine(v, a) && (!b.id || b.id === a.id);
    return done ? [first, place] : [{ ...first, withId: true }, { ...second, withId: true }, place];
  },
  command(v, next) {
    const [a, b] = v.inputs;
    if (!a) return null;
    return alignedCmd(v, b ? [a, b] : [a], next.point);
  },
  /** Od prvního kliku jde kóta ke kurzoru, nad druhým bodem ukáže budoucí míru (pokyn uživatele 2026-12-31). */
  peek(v, next) {
    const [a, b] = v.inputs;
    return a && !b ? alignedCmd(v, [a, next], next.point) : null;
  },
};

/** Hodnota kóty 2D (AutoCAD úprava textu kóty, zde řídicí): klik na kótu, napiš hodnotu + Enter – tvar se změní. */
const dimOf = (v: OpView, id: string | null) => {
  const s = v.draft(id)?.shape;
  return s?.kind === 'dim' ? s : null;
};

export const DIM_VALUE: EditOp = {
  steps: () => [pick('Hodnota kóty: klikni na kótu'), point('Hodnota kóty: napiš novou hodnotu + Enter')],
  fields: (v) => (v.inputs.length ? ['Hodnota'] : null),
  live(v) {
    const d = dimOf(v, v.inputs[0]?.id ?? null);
    return [d ? Math.round(dimValue(d.dim, d.points) * 10) / 10 : null];
  },
  command(v) {
    const id = v.inputs[0]?.id;
    const value = v.typed(0) ? v.num(0) : null;
    if (!id || !dimOf(v, id) || value == null || !(value > 0)) return null;
    return { name: 'draft.setDimValue', params: { id, value } };
  },
};
