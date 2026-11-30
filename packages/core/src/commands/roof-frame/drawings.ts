// Výkresy krovu jedním příkazem (S4d; česká praxe – výkres krovu 1:50: půdorys krovu s pozicemi prvků,
// příčná vazba s kótami a popisy, výpis řeziva = Kusovník krovu): složení příkazů registru (pohled, rovina
// řezu, položky stylu, řez, kóty) do jednoho kroku Undo. Stejně tlačítko v info boxu střechy i AI.
import { beamSolid } from '../../beam/geometry.ts';
import type { Beam } from '../../beam/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { trussCut } from '../../roof-frame/drawings.ts';
import { effectiveFrame, toFrame } from '../../section/frame.ts';
import { levelDimCreate } from '../level-dim/level-dim.ts';
import { roofOf } from '../roof/shared.ts';
import { S } from '../schema.ts';
import { sectionCreate } from '../section/section.ts';
import { sectionDimCreate } from '../section-dim/section-dim.ts';
import { defineCommand, fail, type CommandContext, type CommandResult } from '../types.ts';
import { viewSetCutPlane } from '../view/cut-plane.ts';
import { viewSetParts } from '../view/parts.ts';
import { viewCreate } from '../view/view.ts';

const TAGS = { 'beam.tag': true, 'beam.label': true };

/** Styl pohledu podlaží (pracovní okno), jinak první styl. */
function styleFor(m: Model, storeyId: Id): Id {
  const v = Object.values(m.views).find((x) => x.storeyId === storeyId);
  return v?.styleId ?? Object.keys(m.display.styles)[0] ?? fail('invalid', 'Projekt nemá styl zobrazení');
}

/** Kóty příčné vazby: osy pozednic a sloupků pod podlahou, výšky horních líců (pozednice, vaznice, hambalek). */
function trussDims(m: Model, sectionId: Id, beams: readonly Beam[], ctx: CommandContext, e0: number): Model {
  const s = m.sections[sectionId];
  if (!s) return m;
  const f = effectiveFrame(m.sectionPresets, s);
  const u = (b: Beam) => {
    const { a, b: q } = beamSolid(m, b).axis;
    return toFrame(f, { x: (a.x + q.x) / 2, y: (a.y + q.y) / 2 }).u;
  };
  const chain = beams.filter((b) => b.role === 'wallplate' || b.role === 'post').sort((a, b) => u(a) - u(b));
  let out = m;
  const side = (b: Beam) => ({ kind: 'side' as const, elementId: b.id, side: 'axis' as const });
  for (let i = 1; i < chain.length; i++) {
    const [a, b] = [chain[i - 1] as Beam, chain[i] as Beam];
    out = sectionDimCreate.run(out, { sectionId, a: side(a), b: side(b), offset: e0 - 700 }, ctx).model;
  }
  const levels = beams.filter((b) => ['wallplate', 'purlin', 'collarBeam'].includes(b.role));
  const seen = new Set<string>();
  for (const b of levels.sort((x, y) => u(x) - u(y))) {
    if (seen.has(b.role)) continue;
    seen.add(b.role);
    const ref = { kind: 'edge' as const, elementId: b.id, edge: 'top' as const };
    out = levelDimCreate.run(out, { sectionId, ref, at: u(b) - 600 }, ctx).model;
  }
  return out;
}

export const roofFrameDrawings = defineCommand<{ roofId: string; styleId?: string }>({
  name: 'roofFrame.drawings',
  label: 'Výkresy krovu',
  description:
    'Vytvoří výkresy krovu střechy roofId: pohled „Půdorys krovu“ (podlaží střechy, 1:50, rovina řezu nad ' +
    'krovem – pohled shora, zapnuté značky pozic a popisy prvků) a řez „Příčná vazba“ první plnou vazbou ' +
    '(1:50, hloubka 800, značky a popisy, kóty os pozednic a sloupků, výškové kóty horních líců). Výpis ' +
    'řeziva je výkaz Kusovník krovu. styleId = styl pohledu (výchozí styl okna podlaží). Vrací id pohledu a řezu.',
  group: 'Krov',
  params: S.object({ roofId: S.id, styleId: S.id }, ['roofId']),
  run(model, p, ctx): CommandResult {
    const roof = roofOf(model, p.roofId);
    const cut = trussCut(model, roof) ?? fail('invalid', 'Střecha nemá hřeben ani krov – řez vazbou nejde');
    const e0 = model.storeys[roof.storeyId]?.elevation ?? 0;
    const styleId = p.styleId ?? styleFor(model, roof.storeyId);
    const v = viewCreate.run(
      model,
      { storeyId: roof.storeyId, styleId, scale: 50, name: 'Půdorys krovu' },
      ctx,
    );
    const viewId = v.created?.[0] ?? fail('invalid', 'Pohled nevznikl');
    let m = viewSetCutPlane.run(v.model, { viewId, height: Math.ceil(cut.top + 300) }, ctx).model;
    m = viewSetParts.run(m, { viewId, parts: TAGS }, ctx).model;
    const sec = sectionCreate.run(
      m,
      { start: cut.start, end: cut.end, name: 'Příčná vazba', depth: 800, scale: 50 },
      ctx,
    );
    const sectionId = sec.created?.[0] ?? fail('invalid', 'Řez nevznikl');
    m = viewSetParts.run(sec.model, { viewId: sectionId, parts: TAGS }, ctx).model;
    m = trussDims(m, sectionId, [...cut.plates, ...cut.truss], ctx, e0);
    return { model: m, created: [viewId, sectionId] };
  },
});
