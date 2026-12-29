// Příkaz fixture.dimension (docs/navrh-zarizovaci-predmety.md, Z3; maketa „Kóty – osy předmětů a baterií“): okótuje osy a
// kraje zařizovacích předmětů místnosti v půdorysu. Jsou to běžné kóty podlaží (základ 28) navázané na předmět a líc
// stěny, jdou tedy s nimi. Opakované volání nahradí dřívější odemčené, ruční a zamčené zůstanou (základ 16).
import { withLineThrough } from '../../dimension/align.ts';
import { measureDimension } from '../../dimension/measure.ts';
import type { Dimension } from '../../dimension/types.ts';
import { fixtureDimPlan, fixtureDims, fixtureDimSpacing, fixtureWalls } from '../../fixture/dim-plan.ts';
import { viewFixtureDims } from '../../fixture/dim-groups.ts';
import type { Id } from '../../ids/index.ts';
import { putDimensions, removeDimensions } from '../../model/update.ts';
import type { Model } from '../../model/types.ts';
import type { View } from '../../view/types.ts';
import { activeAnnotationLayer } from '../../view/effective.ts';
import { annotationLayerFor, buildDimension } from '../dimension/create.ts';
import { roomOf } from '../room/room.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';

interface Params {
  roomId: Id;
  viewId?: Id;
  annotationLayerId?: Id;
  distance?: number;
  spacing?: number;
  remove?: boolean;
}

/** Půdorys, pro který se kótuje: zadaný, jinak první půdorys podlaží. */
function viewFor(m: Model, p: Params, storeyId: Id): View | undefined {
  const v = p.viewId ? m.views[p.viewId] : undefined;
  if (v && v.storeyId !== storeyId) fail('invalid-params', 'Pohled viewId je jiného podlaží než místnost');
  return v ?? Object.values(m.views).find((x) => x.storeyId === storeyId);
}

function layerOf(m: Model, p: Params, view: View | undefined): Id {
  if (p.viewId || p.annotationLayerId) return annotationLayerFor(m, p);
  return view ? activeAnnotationLayer(m, view) : fail('invalid', 'Podlaží nemá půdorys – zadejte viewId');
}

/** Kóty, které volání nahradí nebo smaže: jen z pohledu nebo skupiny, kterých se týká; jiná sada si své nechá. */
function replaced(m: Model, p: Params, roomId: Id, view: View | undefined): Dimension[] {
  if (p.annotationLayerId)
    return fixtureDims(m, roomId).filter((d) => d.annotationLayerId === p.annotationLayerId);
  if (!view || (p.remove && !p.viewId)) return fixtureDims(m, roomId);
  return viewFixtureDims(m, roomId, view);
}

export const fixtureDimension = defineCommand<Params>({
  name: 'fixture.dimension',
  label: 'Okótovat zařizovací předměty',
  description:
    'Okótuje v půdorysu zařizovací předměty místnosti roomId: u každé rovné stěny s předměty řetěz od rohu přes osy ' +
    '(WC, umyvadlo, baterie) a kraje (vana, sprcha, spotřebič) k rohu, od líce stěny, a za ním celkovou délku. Řady ' +
    'leží za stěnou, u stěny se sousední místností uvnitř před předměty. Kóty jdou s předmětem i se stěnou; opakované volání nahradí kóty z dřívějšího volání (ruční a zamčené zůstanou). remove = true ' +
    'je jen smaže. S viewId nebo annotationLayerId se to týká jen kót, které půdorys ukazuje, nebo té skupiny: kóty v jiné ' +
    'sadě zůstanou, takže sada Projekt může mít své vedle sady Studie. remove bez nich smaže všechny. distance = odstup řetězu od stěny nebo předmětů, spacing = odstup celkové délky (mm, výchozí podle ' +
    'měřítka půdorysu); skupina anotací z viewId / annotationLayerId, jinak aktivní skupina půdorysu podlaží. Vrací id nových kót.',
  group: 'Nábytek',
  examples: [{ roomId: 'ROOM_ID' }, { roomId: 'ROOM_ID', remove: true }],
  params: S.object(
    {
      roomId: S.id,
      viewId: S.id,
      annotationLayerId: S.id,
      distance: S.number('odstup řetězu od stěny nebo předmětů (mm)', { exclusiveMinimum: 0 }),
      spacing: S.number('odstup celkové délky od řetězu (mm)', { exclusiveMinimum: 0 }),
      remove: { type: 'boolean', description: 'jen smazat kóty z dřívějšího volání' },
    },
    ['roomId'],
  ),
  run(model, p, ctx) {
    const room = roomOf(model, p.roomId);
    const view = viewFor(model, p, room.storeyId);
    const old = replaced(model, p, room.id, view).filter((d) => !d.locked);
    const m = removeDimensions(
      model,
      old.map((d) => d.id),
    );
    if (p.remove) return { model: m };
    const layer = layerOf(m, p, view);
    const auto = fixtureDimSpacing(view?.scale ?? 50);
    const rows = fixtureDimPlan(m, room, {
      distance: p.distance ?? auto.distance,
      spacing: p.spacing ?? auto.spacing,
    });
    const made = rows.flatMap((row): Dimension[] => {
      const alignGroupId = row.pairs.length > 1 ? ctx.newId() : null;
      return row.pairs.map(([a, b]) => {
        const d = buildDimension(m, { kind: 'linear', refs: [a, b] }, ctx.newId(), layer);
        const placed = withLineThrough(putDimensions(m, [d]), d, row.point);
        return { ...placed, alignGroupId, generatorId: room.id };
      });
    });
    if (!made.length) {
      const some = fixtureWalls(m, room).length > 0;
      const why = some
        ? 'Předmět stojí mezi šikmými rohy, od kterých osu nejde kolmo změřit – okótujte ho ručně'
        : 'V místnosti není u rovné stěny žádný zařizovací předmět';
      fail('invalid', why);
    }
    const next = putDimensions(m, made);
    for (const d of made)
      if (!Number.isFinite(measureDimension(next, d))) fail('invalid', 'Kótu nelze změřit');
    return { model: next, created: made.map((d) => d.id) };
  },
});
