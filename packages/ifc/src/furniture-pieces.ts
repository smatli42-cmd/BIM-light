// Kusy nábytku pro IFC (navrh-3d-tvary T6): z modelu připraví typ, údaje a tělesa předmětu, skříně a pracovní
// desky – geometrie, barvy a názvy jsou z jádra, zapisuje je furniture-type.ts.
import {
  cabinetBox,
  cabinetFrame,
  cabinetSolids,
  FURNITURE_FALLBACK_COLOR,
  itemFrame,
  itemRoleColor,
  itemShape,
  itemSolids,
  materialOpacity,
  SHARED_PART_NAMES,
  typeIfcClass,
  typeTemplate,
  WORKTOP_FALLBACK_COLOR,
  worktopGeometry,
  worktopSolids,
  type Cabinet,
  type CabinetSolid,
  type Id,
  type Item,
  type Model,
  type Worktop,
} from '@bim-light/core';
import { lookGroups, type LookGroup } from './furniture-shape.ts';
import type { PieceInfo, TypeInfo } from './furniture-type.ts';
import { predefinedOf } from './ifc-enums.ts';
import type { Frame } from './local-parts.ts';
import type { Look } from './surface-style.ts';

/** Připravený kus, nebo důvod, proč ho zapsat nejde. */
export type Prepared = { readonly type: TypeInfo; readonly piece: PieceInfo } | string;

/** Vzhled tělesa jako ve 3D: barva a krytí materiálu, bez materiálu náhradní barva. */
const lookBy =
  (m: Model, name: (s: CabinetSolid) => string, color: (s: CabinetSolid) => string) =>
  (s: CabinetSolid): Look => {
    const mat = s.materialId ? m.materials[s.materialId] : undefined;
    return { name: mat?.name ?? name(s), color: mat?.color ?? color(s), opacity: materialOpacity(mat) };
  };

const NO_SHAPE = 'nemá žádné těleso';
const roleOf = (s: CabinetSolid): string => ('role' in s ? String(s.role) : '');

export function itemPiece(m: Model, it: Item, marks: ReadonlyMap<Id, string>): Prepared {
  const t = m.itemTypes[it.typeId];
  if (!t) return `typ předmětu ${it.typeId} neexistuje`;
  const cls = typeIfcClass(t);
  const shape = itemShape(m, it);
  if (!cls || !shape) return NO_SHAPE;
  const tpl = typeTemplate(m, t);
  const f = itemFrame(m, it, shape.width);
  // Soustava kusu v IFC je pravotočivá: x doprava při pohledu zepředu, y dozadu, počátek uprostřed zad.
  const frame: Frame = { origin: f.origin, ex: { x: -f.ey.y, y: f.ey.x }, z0: f.z0 };
  const label = (key: string) => tpl.roles.find((r) => r.key === key)?.label ?? key;
  const look = lookBy(
    m,
    (s) => label(roleOf(s)),
    (s) => itemRoleColor(m, it, roleOf(s)),
  );
  const groups = lookGroups(itemSolids(m, it), frame, look);
  if (!groups.length) return NO_SHAPE;
  return {
    type: {
      ...{ key: `${t.id}/item-type`, id: t.id, cls, predefined: predefinedOf(cls, tpl.ifcPredefined) },
      ...{ name: t.name, mark: t.mark, kind: tpl.name },
      ...(t.appliance && { maker: t.appliance.maker, code: t.appliance.code }),
    },
    piece: {
      ...{ id: it.id, name: t.name, mark: marks.get(it.id) ?? it.mark ?? t.mark, status: it.status },
      ...{ builtIn: false, size: [shape.width, shape.depth, shape.height], frame, groups },
    },
  };
}

const cabinetKind = (c: Cabinet): string =>
  c.shared ? SHARED_PART_NAMES[c.shared.kind] : c.kind === 'table' ? 'Stůl na míru' : 'Skříň na míru';

/** Skříň: typ sdílejí stejné skříně (označení po druzích); klíč typu = první z nich, takže se nemění. */
export function cabinetPiece(
  m: Model,
  c: Cabinet,
  firstSame: ReadonlyMap<Id, Id>,
  marks: ReadonlyMap<Id, string>,
): Prepared {
  const frame = cabinetFrame(m, c);
  const look = lookBy(
    m,
    () => 'Bez materiálu',
    () => FURNITURE_FALLBACK_COLOR,
  );
  const groups = lookGroups(cabinetSolids(m, c), frame, look);
  if (!groups.length) return NO_SHAPE;
  const box = cabinetBox(c);
  const mark = marks.get(c.id) ?? c.mark;
  const kind = cabinetKind(c);
  const predefined = c.kind === 'table' ? 'TABLE' : 'USERDEFINED';
  return {
    type: {
      key: `${firstSame.get(c.id) ?? c.id}/cabinet-type`,
      cls: 'IfcFurniture',
      predefined,
      name: c.name,
      mark,
      kind,
    },
    piece: {
      id: c.id,
      name: c.name,
      mark,
      status: c.status,
      builtIn: true,
      size: [box.dx, box.dy, box.dz],
      frame,
      groups,
    },
  };
}

function extent(groups: readonly LookGroup[]): [number, number] {
  const pts = groups.flatMap((g) =>
    g.parts.flatMap((p) => {
      if ('points' in p) return p.points.map(([x, y]) => [x, y] as const);
      if (!p.rect) return p.outer ?? [];
      const [[u, v], [du, dv]] = [p.rect.at, p.rect.size];
      return [[u - du / 2, v - dv / 2] as const, [u + du / 2, v + dv / 2] as const];
    }),
  );
  const span = (i: 0 | 1) => Math.max(...pts.map((p) => p[i])) - Math.min(...pts.map((p) => p[i]));
  return [span(0), span(1)];
}

/** Pracovní deska v soustavě první skříňky; kus mezi spoji = jedno těleso s výřezy. */
export function worktopPiece(m: Model, w: Worktop): Prepared {
  const g = worktopGeometry(m, w);
  const first = w.cabinetIds.map((id) => m.cabinets[id]).find((c) => c);
  if (!g || !first) return 'pod deskou není žádná skříňka';
  const { origin, ex } = cabinetFrame(m, first);
  const frame: Frame = { origin, ex, z0: g.z0 };
  const solids = worktopSolids(m, w).map((s): CabinetSolid => ({
    ...s,
    boardId: `${s.piece}`,
    clipped: false,
  }));
  const look = lookBy(
    m,
    () => 'Bez materiálu',
    () => WORKTOP_FALLBACK_COLOR,
  );
  const groups = lookGroups(solids, frame, look);
  if (!groups.length) return NO_SHAPE;
  const mat = w.materialId ? m.materials[w.materialId]?.name : undefined;
  const name = `Pracovní deska ${w.thickness} mm${mat ? ` – ${mat}` : ''}`;
  const type = {
    key: `${w.materialId ?? ''}/${w.thickness}/worktop-type`,
    cls: 'IfcFurniture',
    predefined: 'USERDEFINED',
  } as const;
  return {
    type: { ...type, name, mark: '', kind: 'Pracovní deska' },
    piece: {
      id: w.id,
      name: w.name,
      mark: w.mark,
      status: w.status,
      builtIn: true,
      size: [...extent(groups), w.thickness],
      frame,
      groups,
    },
  };
}
