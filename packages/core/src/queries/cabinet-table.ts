// Stoly na míru (atyp A4): parametry stolu, deska, podnož (profilové dílce se zámkem), doplňky a šablony
// stolů – AI vidí totéž co panel stolu (základ 15) a z bodů doplňků ví, kam klikl uživatel.
import { sourceKey } from '../item/template-for.ts';
import { itemsOnCabinet } from '../cabinet/item-fittings.ts';
import { allCabinets } from '../cabinet/draw-view.ts';
import { isTable, TABLE_BASE_NAMES, tableTop, type TableBar } from '../cabinet/table.ts';
import { topShapeOf } from '../cabinet/table-outline.ts';
import { legTypeOf } from '../cabinet/table-leg-shape.ts';
import { barKeyOf, isAddedBar } from '../cabinet/table-bar-edit.ts';
import type { CabinetProfilePart } from '../cabinet/profile-part.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { TABLE_TEMPLATES } from '../cabinet/table-templates.ts';
import { S } from '../commands/schema.ts';
import type { Model } from '../model/types.ts';
import { defineQuery } from './types.ts';

/** Sklon, šířka paty a tvar z AI (typ) jedné nohy. */
function legShape(m: Model, c: Cabinet, p: CabinetProfilePart, own?: TableBar) {
  const typeId = p.typeId ?? null;
  const ai = !!(c.table && legTypeOf(c.table, own));
  return {
    tilt: ai ? 0 : (own?.tilt ?? c.table?.legTilt ?? 0),
    tip: (ai ? 0 : (own?.tip ?? c.table?.legTip)) || null,
    ...{ typeId, type: (typeId && m.itemTypes[typeId]?.name) ?? null },
  };
}

/** Noha, lub nebo sloup stolu; `own` = liší se od pravidla podnože. */
function baseRow(m: Model, c: Cabinet, p: CabinetProfilePart) {
  const key = barKeyOf(p.gen);
  const own = c.table?.bars?.find((b) => b.key === key);
  const added = !!c.table && !!key && isAddedBar(c.table, key);
  return {
    ...{ partId: p.id, gen: p.gen, name: p.name, locked: !!p.locked },
    ...{ profileId: p.profileId, profile: m.profiles[p.profileId]?.name ?? null },
    ...{ roll: p.roll ?? 0, materialId: p.materialId ?? null, path: p.path },
    ...{ added, own: !!own && !added },
    ...(key?.startsWith('leg:') && legShape(m, c, p, own)),
  };
}

export const cabinetTableQuery = defineQuery<{ cabinetId?: string }, unknown>({
  name: 'cabinet.table',
  label: 'Stoly na míru',
  description:
    'Stoly (cabinet.createTable): pro každý id, mark, name, table = tvar, podnož, šířka, hloubka, výška, ' +
    'profileId a profile (název profilu), top = deska (boardId, shape = skutečný tvar rect / round / rounded + radius / oval / contour, tloušťka, výřezy), base = nohy, luby, sloup ' +
    '(partId, gen, profile, roll, path = osa v soustavě stolu, added = přidané, own = jiné než pravidlo, u nohou tilt = sklon °, tip = šířka u podlahy, typeId a type = tvar z AI, locked = ručně upravené; mění je cabinet.setTableLeg, přidá cabinet.addTableLeg), items = předměty na dílcích stolu (průchodka, blok zásuvek, zásuvka pod deskou, žlab, tiskárna: id, template, name, mount = hostitel, líc, střed u, v v ploše; výřezy viz top.cutouts se source = id předmětu; nový doplněk = item.place s mount face, host board [stůl, deska], u, v). templates = ' +
    'šablony stolů z nabídky Nábytek › Stoly (parametry pro cabinet.createTable).',
  group: 'Nábytek',
  params: S.object({ cabinetId: S.id }, []),
  run: (m: Model, p) => ({
    templates: TABLE_TEMPLATES,
    tables: allCabinets(m)
      .filter((c) => isTable(c) && (!p.cabinetId || c.id === p.cabinetId))
      .map((c) => {
        const top = tableTop(c);
        return {
          id: c.id,
          mark: c.mark,
          name: c.name,
          table: c.table,
          baseName: c.table ? TABLE_BASE_NAMES[c.table.base] : '',
          profile: (c.table && m.profiles[c.table.profileId ?? '']?.name) ?? null,
          top: top && {
            boardId: top.id,
            ...(c.table && topShapeOf(c.table, top)),
            thickness: top.thickness,
            locked: !!top.locked,
            cutouts: top.cutouts ?? [],
          },
          base: (c.profileParts ?? []).filter((x) => x.gen).map((x) => baseRow(m, c, x)),
          items: itemsOnCabinet(m, c.id).map((it) => {
            const t = m.itemTypes[it.typeId];
            return {
              id: it.id,
              template: t ? sourceKey(t.source) : null,
              name: t?.name ?? '',
              mount: it.mount,
            };
          }),
        };
      }),
  }),
});
