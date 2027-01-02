// Dotazy na výškové kóty v řezech (ČSN 01 3420): seznam s hodnotou spočítanou z modelu a místa, kam jde kótu
// přichytit (úrovně podlaží a hrany prvků viditelných v řezu).
import { S } from '../commands/schema.ts';
import { sectionOf } from '../commands/section/section.ts';
import { levelTargets } from '../level-dim/targets.ts';
import { levelDimX } from '../level-dim/opening.ts';
import { levelZ } from '../level-dim/value.ts';
import { levelDimText } from '../level-dim/draw.ts';
import { planLevelLook, planLevelPoint, planLevelTexts } from '../level-dim/plan.ts';
import { markZ, rtSourceOf, terrainUnder } from '../level-dim/rt-source.ts';
import { dimPoints } from '../section-dim/line-ends.ts';
import { sectionDimPoints } from '../section-dim/points.ts';
import { layerDimTargets, lineDirections } from '../section-dim/layer-targets.ts';
import { sideTargets } from '../section-dim/value.ts';
import { defineQuery } from './types.ts';

export const levelDimList = defineQuery<{ sectionId?: string }, unknown>({
  name: 'levelDim.list',
  label: 'Výškové kóty',
  description:
    'Výškové kóty v řezech (volitelně jen sectionId): id, řez, odkaz (ref), z = výška nad ±0,000 v mm ' +
    'spočítaná z modelu, text tak, jak je na výkrese (±0,000 / +2,750 / -0,450, absolutní „m n. m.“), ' +
    'poloha at (mm po výkrese; u parapetu / nadpraží otvoru a kóty terénu se hýbe s otvorem / rohem), marker (flag = praporek, ' +
    'arrow = šipka s odkazovou čarou; rise, side), below, absolute, locked.',
  group: 'Řezy a pohledy',
  params: S.object({ sectionId: S.id }, []),
  run: (m, p) =>
    Object.values(m.levelDims)
      .filter((d) => !p.sectionId || d.sectionId === p.sectionId)
      .map((d) => {
        const s = m.sections[d.sectionId];
        const u = s ? levelDimX(m, s, d) : null;
        const z = s && u !== null ? levelZ(m, d.ref, { s, u }) : null;
        const text = z === null || !s ? null : levelDimText(m, s, d, z);
        return { ...d, marker: d.marker ?? 'flag', at: u ?? d.at, z, text };
      }),
});

export const levelDimTargets = defineQuery<{ sectionId: string }, unknown>({
  name: 'levelDim.targets',
  label: 'Kam dát výškovou kótu',
  description:
    'Úrovně a hrany, na které jde v řezu dát výškovou kótu: ref (pro levelDim.create; i hranice vrstev ' +
    'skladby desky a střechy, kind layer – i líce střechy viditelné za řezem, a čára terénu, kind ground; střecha edge top = hřeben, ' +
    'bottom = nejnižší hrana okapu, kaslík edge bottom = dno), z (mm nad ±0,000; u šikmé střechy v půlce rozsahu), rozsah ' +
    'u0–u1 po výkrese, kde hrana leží (úroveň podlaží přes celý výkres = null).',
  group: 'Řezy a pohledy',
  params: S.object({ sectionId: S.id }, ['sectionId']),
  run: (m, p) => {
    sectionOf(m, p.sectionId);
    return levelTargets(m, p.sectionId).map(({ zAt: _zAt, fresh: _fresh, ...t }) => ({
      ...t,
      u0: Number.isFinite(t.u0) ? t.u0 : null,
      u1: Number.isFinite(t.u1) ? t.u1 : null,
    }));
  },
});

export const planLevelDimList = defineQuery<{ storeyId?: string }, unknown>({
  name: 'planLevelDim.list',
  label: 'Výškové kóty v půdorysu',
  description:
    'Výškové kóty v půdorysu (volitelně jen storeyId): id, podlaží, marker (box = výška podlahy v rámečku, ' +
    'circle = kóta terénu RT / UT u nároží), ref, point (u rohu stěny spočítaný), textAt, rt / ut (mm), ' +
    'rtSource (terrain = RT z terénu projektu, manual = zadané číslo), terrainZ = výška terénu pod bodem, ' +
    'anchor (roh stěny), lines = řádky textu jak jsou na výkrese, text = první řádek, z v mm (rámeček).',
  group: 'Kóta',
  params: S.object({ storeyId: S.id }, []),
  run: (m, p) =>
    Object.values(m.planLevelDims)
      .filter((d) => !p.storeyId || d.storeyId === p.storeyId)
      .map((d) => {
        const view = Object.values(m.views).find((v) => v.storeyId === d.storeyId);
        const lines = planLevelTexts(m, d, view && planLevelLook(m, view, d));
        const z = d.marker === 'box' ? levelZ(m, d.ref, { point: planLevelPoint(m, d) }) : null;
        const mark =
          d.marker === 'circle'
            ? { rt: markZ(m, d, 'rt'), rtSource: rtSourceOf(d), terrainZ: terrainUnder(m, d) }
            : {};
        return { ...d, ...mark, point: planLevelPoint(m, d), z, lines, text: lines?.[0] ?? null };
      }),
});

export const sectionDimList = defineQuery<{ sectionId?: string }, unknown>({
  name: 'sectionDim.list',
  label: 'Kóty v řezu',
  description:
    'Délkové kóty v řezech (volitelně jen sectionId): id, řez, orientation (vertical / horizontal / aligned = kolmo k šikmině, mezi dvěma konci side point podél ní), odkazy a, b, ' +
    'offset, value = kótovaná délka v mm spočítaná z modelu (null = odkaz neplatí), locked.',
  group: 'Kóta',
  params: S.object({ sectionId: S.id }, []),
  run: (m, p) =>
    Object.values(m.sectionDims)
      .filter((d) => !p.sectionId || d.sectionId === p.sectionId)
      .map((d) => {
        const s = m.sections[d.sectionId];
        const pts = s ? sectionDimPoints(m, s, d) : null;
        const value = pts ? Math.round(Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)) : null;
        return { ...d, value };
      }),
});

export const sectionDimSides = defineQuery<{ sectionId: string }, unknown>({
  name: 'sectionDim.sides',
  label: 'Boky prvků v řezu',
  description:
    'Levé a pravé okraje stěn, desek, střech a kaslíků na trám na výkrese řezu: ref (pro sectionDim.create, vodorovná kóta), u (mm po ' +
    'výkrese), výškový rozsah prvku z0–z1.',
  group: 'Kóta',
  params: S.object({ sectionId: S.id }, ['sectionId']),
  run: (m, p) => sideTargets(m, sectionOf(m, p.sectionId)).map(({ fresh: _fresh, ...t }) => t),
});

export const sectionDimPointsQuery = defineQuery<{ sectionId: string; elementId?: string }, unknown>({
  name: 'sectionDim.points',
  label: 'Konce šikmin a hřebene v řezu',
  description:
    'Konce, mezi kterými jde v řezu nebo pohledu kóta podél šikminy (délka střechy po spádu, délka krokve) a po hřebeni: ref (pro ' +
    'sectionDim.create), at = místo na výkrese (x = u, y = z), name (spodní / horní konec šikminy, konec trámu, konec hřebene), ' +
    'boundary = hranice vrstev střechy shora (0 = horní líc), directions = směry měření. Volitelně jen elementId.',
  group: 'Kóta',
  params: S.object({ sectionId: S.id, elementId: S.id }, ['sectionId']),
  run: (m, p) =>
    dimPoints(m, sectionOf(m, p.sectionId))
      .filter((t) => !p.elementId || t.ref.elementId === p.elementId)
      .map(({ ref, at, name, line, dir }) => ({
        ...{ ref, name, at: { x: Math.round(at.x * 10) / 10, y: Math.round(at.y * 10) / 10 } },
        ...(line && { boundary: line.boundary }),
        directions: dir ? ['aligned', 'vertical', 'horizontal'] : ['horizontal', 'vertical'],
      })),
});

export const sectionDimLayers = defineQuery<{ sectionId: string; elementId?: string }, unknown>({
  name: 'sectionDim.layers',
  label: 'Vrstvy a šikmé líce v řezu',
  description:
    'Čáry, na které jde v řezu kóta mimo úrovně a boky: hranice vrstev stěn, desek a střech a líce šikmé střechy (v pohledu ' +
    'líce střechy viděné z boku); volitelně jen elementId. ref (pro sectionDim.create; u šikmé čáry s místem spot v půlce – ' +
    'dá se změnit), from a to = konce na výkrese (x = u, y = z), directions = směry měření (první = výchozí), ' +
    'marked = řez tu kreslí čáru vrstvy zvolenou ve skladbě.',
  group: 'Kóta',
  params: S.object({ sectionId: S.id, elementId: S.id }, ['sectionId']),
  run: (m, p) =>
    layerDimTargets(m, sectionOf(m, p.sectionId))
      .filter((t) => !p.elementId || t.ref.elementId === p.elementId)
      .map(({ ref, line }) => ({
        ref,
        from: line.a,
        to: line.b,
        directions: lineDirections(line),
        ...(line.marked && { marked: true }),
      })),
});
