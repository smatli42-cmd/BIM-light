// Testovací scéna kreslení a kót 2D (ED3, ED4; docs/navrh-editor-2d-2.md, docs/STAV-editor-2d.md): stanoviště
// s popisem pro tečny, mnohoúhelník, elipsu, křivku, šrafu klikem do oblasti, Přesunout / Kopírovat / Zrcadlit
// a kóty oblouků; v řezu a na výkrese oblouk na kótu poloměru (stejné nástroje na každé ploše).
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

type Owner = Record<string, string>;

function pen(c: SampleContext, owner: Owner) {
  const draft = (shape: unknown, extra: Record<string, unknown> = {}) =>
    c.run('draft.create', { ...owner, shape, ...extra })[0] ?? '';
  return {
    draft,
    line: (a: Vec2, b: Vec2) => draft({ kind: 'line', a, b }),
    circle: (center: Vec2, radius: number) => draft({ kind: 'circle', center, radius }),
    arc: (center: Vec2, radius: number, start: number, end: number) =>
      draft({ kind: 'arc', center, radius, start, end }),
    text: (at: Vec2, t: string) => draft({ kind: 'text', at, text: t, height: 3.5 }),
  };
}
type Pen = ReturnType<typeof pen>;

export const EDITOR_2D_ED34_SCENE: Sample = {
  key: 'ed34',
  title: 'Kreslení a kóty 2D (tečny, šrafa klikem, kóty oblouků)',
  kind: 'scena',
  date: '2026-12-16',
  description:
    'Kreslení a kóty 2D jako v CAD programech: tečny (TAN, TTR, ARCT), mnohoúhelník (POL), ' +
    'elipsa (EL), křivka (SPL), šrafa klikem do oblasti (BH, ostrůvky samy), Přesunout / Kopírovat / ' +
    'Zrcadlit (M, CO, MI) a kóty poloměru, průměru, úhlu a délky oblouku (DRA, DDI, DAN, DAR) a Hodnota kóty (DV) – nová hodnota změní tvar. Zkratku ' +
    'napiš do příkazového řádku, nebo vyber tlačítko v liště. Každé stanoviště má popis; řez A a výkres mají ' +
    'oblouk na kótu poloměru.',
  build(c) {
    // Stěna jen pro orientaci: kresba 2D ji nemění (kresba není prvek stavby).
    c.line(vec(-3000, -16000), vec(-3000, 3000));
    const p = pen(c, { storeyId: c.storeyId });
    drawStations(p);
    hatchAndMove(p);
    dimStations(c, p);
    lineDimStation(c, p);
    sectionAndSheet(c);
  },
};

/** Řada 1: tečny, mnohoúhelník, elipsa, křivka (prázdná místa s popisem). */
function drawStations({ circle, line, text }: Pen) {
  circle(vec(0, 0), 1000);
  circle(vec(4000, 0), 600);
  text(vec(-1000, 2000), 'TAN: klik na obě kružnice');
  line(vec(8000, -1000), vec(12000, -1000));
  line(vec(8000, -1000), vec(10000, 2464));
  text(vec(8000, 2000), 'TTR: dvě čáry, poloměr 300');
  line(vec(15000, 0), vec(17000, 0));
  text(vec(15000, 2000), 'ARCT: od konce čáry dál');
  text(vec(21000, 2000), 'POL / EL / SPL: kresli sem');
}

/** Řada 2: oblast se dvěma kružnicemi na šrafu klikem, tvar a osa na Přesunout / Kopírovat / Zrcadlit. */
function hatchAndMove({ line, circle, draft, text }: Pen) {
  const y = -7000;
  line(vec(0, y), vec(5000, y));
  line(vec(5000, y), vec(5000, y + 3000));
  line(vec(5000, y + 3000), vec(0, y + 3000));
  line(vec(0, y + 3000), vec(0, y));
  circle(vec(1500, y + 1500), 500);
  circle(vec(3500, y + 1500), 500);
  text(vec(0, y + 4000), 'BH: klik do plochy (kruhy zůstanou)');
  const pts = [vec(9000, y), vec(11000, y), vec(11000, y + 1000), vec(10000, y + 2000), vec(9000, y + 1000)];
  draft({ kind: 'polyline', path: { points: pts, bulges: pts.map(() => 0), closed: true } }, { pen: 3 });
  line(vec(12500, y - 500), vec(12500, y + 2500));
  text(vec(9000, y + 4000), 'MI: tvar, Enter, osa (dva body)');
}

/** Řada 3: kružnice, oblouk a úhel s kótou; vedle nekótované na nové kóty. */
function dimStations(c: SampleContext, { circle, arc, line, text }: Pen) {
  const y = -14000;
  const k = circle(vec(1000, y + 1000), 1000);
  c.run('draft.dimension', { dim: 'diameter', of: [k], at: vec(2000, y + 2200) });
  const a = arc(vec(5000, y), 1500, 0, Math.PI / 2);
  c.run('draft.dimension', { dim: 'radius', of: [a], at: vec(6200, y + 1200) });
  c.run('draft.dimension', { dim: 'arcLength', of: [a], at: vec(6400, y + 1700) });
  text(vec(0, y + 3000), 'Ø, R, ⌒: kóty navázané na tvar');
  const l1 = line(vec(10000, y), vec(13000, y));
  const l2 = line(vec(10000, y), vec(12000, y + 2000));
  c.run('draft.dimension', {
    dim: 'angle',
    of: [l1, l2],
    near: [vec(12000, y), vec(11000, y + 1000)],
    at: vec(11500, y + 600),
  });
  text(vec(10000, y + 3000), 'DV: klik na kótu úhlu, 30');
  arc(vec(16000, y), 1200, 0, Math.PI);
  circle(vec(20000, y + 800), 800);
  text(vec(15000, y + 3000), 'DRA / DDI / DAR: okótuj sám');
}

/** Řada 4 (standard 2.20): dvě rovnoběžné čáry okótované kolmo (obrázek uživatele) a čáry na zkoušku. */
function lineDimStation(c: SampleContext, { line, text }: Pen) {
  const y = -20000;
  const a = line(vec(0, y + 3000), vec(6000, y + 3000));
  const b = line(vec(2000, y), vec(8000, y));
  const picks = [
    { point: vec(2000, y + 3000), id: a },
    { point: vec(2100, y), id: b },
  ];
  c.run('draft.dimension', { storeyId: c.storeyId, dim: 'linear', picks, at: vec(4000, y + 1500) });
  text(vec(0, y + 4000), 'Kóta: klik na dvě rovnoběžné čáry = kolmá vzdálenost');
  line(vec(11000, y + 3000), vec(16000, y + 3000));
  line(vec(12000, y), vec(17000, y));
  text(
    vec(11000, y + 4000),
    'DAL: okótuj sám – čára, dvě čáry, dva body (tah = vodorovně / svisle, Z = šikmo)',
  );
}

/** Řez A a výkres: oblouk na kótu poloměru (souřadnice vlastníka). */
function sectionAndSheet(c: SampleContext) {
  const [sec] = c.run('section.create', { start: vec(-2000, -3500), end: vec(24000, -3500) });
  if (sec) pen(c, { sectionId: sec }).arc(vec(1500, 1000), 800, 0, Math.PI);
  const [sheetId] = c.run('sheet.place', { source: { kind: 'storey', id: c.storeyId } });
  if (sheetId) pen(c, { sheetId }).arc(vec(50, 40), 20, 0, Math.PI / 2);
}
