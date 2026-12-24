// Prosklená dvířka (navrh-editor-skrine 7.2 bod 3, E4c): příkaz cabinet.setGlazing – rám se svislými
// a vodorovnými vlysy zvlášť a druhem skla, nebo celoskleněná dvířka. Platí pro všechna dvířka přihrádky.
import {
  FRAME_DEFAULTS,
  FRAMELESS_THICKNESS,
  GLASS_KINDS,
  GLASS_MATERIAL_KEYS,
  GLAZING_KINDS,
  type CabinetGlazing,
  type GlassKind,
} from '../../cabinet/glazing.ts';
import { frameFitsBox } from '../../cabinet/front-style-pieces.ts';
import type { FrontCell } from '../../cabinet/front-grid.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { GridPathError, nodeAt, replaceAt } from '../../panel-grid/edit.ts';
import type { GridNode, GridPath } from '../../panel-grid/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { cabinetOf, ensureMaterial, GROUP } from './shared.ts';
import { checkFrameCutouts } from './front-style-fields.ts';
import { changeFronts } from './front-grid.ts';
import { change } from './spaces.ts';

interface Params {
  cabinetId: Id;
  path: GridPath;
  kind: 'frame' | 'frameless' | 'none';
  stile?: number;
  rail?: number;
  glass?: GlassKind;
  glassThickness?: number;
  thickness?: number;
  fronts?: boolean;
}

/** Nové prosklení: neuvedené hodnoty z dosavadního prosklení přihrádky, jinak výchozí. */
function glazingFrom(p: Params, was: CabinetGlazing | undefined, materialId: Id | null): CabinetGlazing {
  const glass = p.glass ?? was?.glass ?? 'clear';
  if (p.kind === 'frameless')
    return {
      kind: 'frameless',
      thickness: p.thickness ?? (was?.kind === 'frameless' ? was.thickness : FRAMELESS_THICKNESS),
      glass,
      materialId,
    };
  const f = was?.kind === 'frame' ? was : FRAME_DEFAULTS;
  return {
    kind: 'frame',
    stile: Math.round(p.stile ?? f.stile),
    rail: Math.round(p.rail ?? f.rail),
    glass,
    glassThickness: p.glassThickness ?? f.glassThickness,
    materialId,
  };
}

export const cabinetSetGlazing = defineCommand<Params>({
  name: 'cabinet.setGlazing',
  label: 'Prosklená dvířka',
  description:
    'Prosklení dvířek přihrádky path skříně cabinetId (platí pro všechna dvířka přihrádky; přihrádka musí ' +
    'mít čelo door / doors): kind frame = rámová dvířka – stile = šířka svislých vlysů, rail = šířka ' +
    'vodorovných vlysů (mm, výchozí 60 / 60, jdou zvlášť), glass = druh skla clear (čiré) / satin ' +
    '(satinato) / smoked (kouřové) / reflective (reflexní), glassThickness (výchozí 4); kind frameless = ' +
    'celoskleněná dvířka (thickness skla, výchozí 6, závěs na sklo); kind none = plná dvířka. V legendě ' +
    'se dvířka rozpadnou na vlysy a sklo (světlost + 2 × 8 mm drážka). fronts = true: path je pole ' +
    'nezávislých čel.',
  group: GROUP,
  examples: [
    { cabinetId: '<id skříně>', path: [], kind: 'frame', stile: 70, rail: 90, glass: 'satin' },
    { cabinetId: '<id skříně>', path: [1], kind: 'frameless', glass: 'clear' },
  ],
  params: S.object(
    {
      cabinetId: S.id,
      path: {
        type: 'array',
        items: { type: 'integer', minimum: 0 },
        description: 'cesta k přihrádce ([] = celá skříň; cabinet.spaces ukáže cesty)',
      },
      kind: S.enumOf(
        [...GLAZING_KINDS, 'none'],
        'frame = rám se sklem, frameless = celoskleněná, none = plná',
      ),
      stile: S.number('šířka svislých vlysů (mm)', { minimum: 10, maximum: 300 }),
      rail: S.number('šířka vodorovných vlysů (mm)', { minimum: 10, maximum: 300 }),
      glass: S.enumOf(GLASS_KINDS, 'druh skla: clear, satin, smoked, reflective'),
      glassThickness: S.number('tloušťka skla v rámu (mm)', { minimum: 2, maximum: 10 }),
      thickness: S.number('tloušťka celoskleněných dvířek (mm)', { minimum: 4, maximum: 12 }),
      fronts: { type: 'boolean', description: 'true = path je pole nezávislých čel (cabinet.fronts)' },
    },
    ['cabinetId', 'path', 'kind'],
  ),
  run(model, p, ctx) {
    const c = cabinetOf(model, p.cabinetId);
    let m = model;
    let materialId: Id | null = null;
    if (p.kind !== 'none') {
      const was = spaceAt(p.fronts ? c.fronts : c.spaces, p.path);
      const glass = p.glass ?? was?.glazing?.glass ?? 'clear';
      const got = ensureMaterial(m, GLASS_MATERIAL_KEYS[glass], ctx.newId);
      [m, materialId] = [got.model, got.id];
    }
    const edit = <N extends GridNode<FrontCell>>(root: N) =>
      replaceAt(root, p.path, (n) => {
        if (n.kind !== 'panel') throw new GridPathError('Prosklení má přihrádka, ne dělení');
        const sp = n as FrontCell;
        if (p.kind === 'none') return (({ glazing: _g, ...x }) => x)(sp);
        if (sp.front !== 'door' && sp.front !== 'doors')
          throw new GridPathError(
            'Prosklit jde jen dvířka – nastav přihrádce čelo dvířka (cabinet.setSpace › front)',
          );
        // Prosklení nahradí styl čela (A3c).
        const { styleId: _s, ...rest } = sp;
        return { ...rest, glazing: glazingFrom(p, sp.glazing, materialId) } as typeof n;
      }) as N;
    const r = p.fronts ? changeFronts(m, p.cabinetId, edit) : change(m, p.cabinetId, edit);
    checkFits(r.model, m, p);
    return r;
  },
});

/** Přihrádka na cestě (null = cesta nevede k přihrádce – příkaz to pak ohlásí sám). */
function spaceAt(root: GridNode<FrontCell> | undefined, path: GridPath): FrontCell | null {
  try {
    const n = nodeAt<FrontCell>(root ?? { kind: 'panel', front: 'none' }, path);
    return n.kind === 'panel' ? (n as FrontCell) : null;
  } catch {
    return null;
  }
}

/** Vlysy se musí do dvířek vejít (světlost skla aspoň 20 mm). */
function checkFits(model: Model, was: Model, p: Params): void {
  if (p.kind !== 'frame') return;
  const c = cabinetOf(model, p.cabinetId);
  if (!c.corpus) return;
  const key = p.path.join('.');
  const g = spaceAt(p.fronts ? c.fronts : c.spaces, p.path)?.glazing;
  if (g?.kind !== 'frame') return;
  const pre = `${p.fronts ? 'face' : 'front'}:${key || 'r'}:`;
  const doors = c.boards.filter((b) => b.role === 'door' && b.gen?.startsWith(pre));
  const thin = doors.find((b) => !frameFitsBox({ dx: b.length, dz: b.width }, g));
  if (thin)
    fail(
      'invalid',
      `Vlysy ${g.stile} / ${g.rail} mm se do dvířek ${Math.round(thin.length)} × ${Math.round(thin.width)} mm nevejdou`,
    );
  checkFrameCutouts(model, c, (b) => doors.includes(b), { model: was, body: was.cabinets[c.id] });
}
