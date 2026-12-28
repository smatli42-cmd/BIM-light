// Kuchyňská linka a šatní stěna jedním krokem (maketa-menu-nabytku 2 „Nový kus › Sestavy“): řada skříněk vedle sebe jako
// jedna sestava, linka s pracovní deskou a horními skříňkami. Skříňky jsou obyčejné šablony, dál se mění jako každé jiné.
import { againstWall } from '../../cabinet/place.ts';
import { toPlan, type CabinetFrame } from '../../cabinet/frame.ts';
import { withMemberMarks } from '../../furniture-assembly/follow.ts';
import { nextFurnitureMark } from '../../furniture/marks.ts';
import type { Vec2 } from '../../geometry/index.ts';
import type { Id } from '../../ids/index.ts';
import type { Model, Status } from '../../model/types.ts';
import { STATUSES } from '../../model/types.ts';
import { DEFAULT_WORKTOP_THICKNESS } from '../../worktop/types.ts';
import {
  KITCHEN_OVERHANG,
  ROW_KINDS,
  rowWidths,
  type CabinetRowKind,
} from '../../furniture-assembly/row-kinds.ts';
import { cabinetCreateFromTemplate } from '../cabinet/kit.ts';
import { wallOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { worktopCreate } from '../worktop/edit.ts';
import { assemblyCreate } from './edit.ts';
import { GROUP } from './shared.ts';

interface RowIn {
  kind: CabinetRowKind;
  storeyId?: Id;
  wallId?: Id;
  point: Vec2;
  angle?: number;
  width?: number;
  depth?: number;
  height?: number;
  upper?: boolean;
  name?: string;
  status?: Status;
}

/** Soustava řady: levý přední roh korpusů a natočení (u stěny zády k líci, bod = střed šířky). */
function rowFrame(m: Model, p: RowIn, width: number, depth: number): CabinetFrame & { angle: number } {
  const at = p.wallId
    ? againstWall(m, wallOf(m, p.wallId), p.point, width, depth)
    : { position: p.point, angle: p.angle ?? 0 };
  const a = (at.angle * Math.PI) / 180;
  const ex = { x: Math.cos(a), y: Math.sin(a) };
  return { origin: at.position, ex, ey: { x: 0 - ex.y, y: ex.x }, z0: 0, angle: at.angle };
}

interface Line {
  template: (i: number) => string;
  widths: readonly number[];
  height?: number;
  depth: number;
  /** Zadní líc řady v soustavě linky. */
  back: number;
}

function addLine(m: Model, f: ReturnType<typeof rowFrame>, l: Line, p: RowIn, ctx: CommandContext) {
  let model = m;
  let x = 0;
  const ids: Id[] = [];
  const storeyId = p.wallId ? wallOf(m, p.wallId).storeyId : p.storeyId;
  if (!storeyId) fail('invalid-params', 'storeyId nebo wallId: řada potřebuje podlaží');
  l.widths.forEach((width, i) => {
    const r = cabinetCreateFromTemplate.run(
      model,
      {
        ...{ template: l.template(i), storeyId, width, depth: l.depth, angle: f.angle },
        ...{ point: toPlan(f, x, l.back - l.depth), ...(l.height && { height: l.height }) },
        ...(p.status && { status: p.status }),
      },
      ctx,
    );
    model = r.model;
    ids.push(r.created?.[0] as Id);
    x += width;
  });
  return { model, ids };
}

/** Sestava s nejmenším číslem volným před vložením řady: dočasná čísla jejích skříněk ho neposunou (ZN2812-2). */
function numberedRow(before: Model, m: Model, id: Id): Model {
  const a = m.furnitureAssemblies[id];
  if (!a) return m;
  const own = { ...a, mark: nextFurnitureMark(before, 'cabinet') };
  return withMemberMarks({ ...m, furnitureAssemblies: { ...m.furnitureAssemblies, [id]: own } });
}

export const assemblyCreateRow = defineCommand<RowIn>({
  name: 'assembly.createRow',
  label: 'Kuchyňská linka nebo šatní stěna',
  description:
    'Nábytek: vloží řadu skříněk jako jednu sestavu. kind kitchen = kuchyňská linka (spodní skříňky po 600 mm, druhá pod ' +
    'dřez, pracovní deska přes celou řadu, nad ní horní skříňky – upper: false bez nich), wardrobe = šatní stěna (stejně ' +
    'široké šatní skříně kolem 1 000 mm). width = délka celé řady, height = výška pracovní desky (900) nebo šatních ' +
    'skříní (2200), depth = hloubka skříněk i s dvířky (linka 578, deska přes ně 600). Bez wallId je point levý přední roh a angle natočení (°); s wallId stojí ' +
    'zády ke stěně a point je střed délky. Vrací id sestavy, skříněk a desky.',
  group: GROUP,
  examples: [
    { kind: 'kitchen', wallId: 'WALL_ID', point: { x: 2000, y: 100 }, width: 3000 },
    { kind: 'wardrobe', storeyId: 'STOREY_ID', point: { x: 0, y: 0 }, width: 3600, height: 2400 },
  ],
  params: S.object(
    {
      kind: S.enumOf(
        Object.keys(ROW_KINDS) as CabinetRowKind[],
        'kitchen = kuchyňská linka, wardrobe = šatní stěna',
      ),
      storeyId: { ...S.id, description: 'podlaží (bez wallId povinné)' },
      wallId: { ...S.id, description: 'stěna, ke které řada přiléhá zády' },
      point: S.point,
      angle: S.number('natočení řady (°), výchozí 0'),
      width: S.number('délka řady (mm)', { minimum: 300, maximum: 20000 }),
      depth: S.number('hloubka skříněk (mm)', { minimum: 200, maximum: 1200 }),
      height: S.number('výška pracovní desky / šatních skříní (mm)', { minimum: 300 }),
      upper: { type: 'boolean', description: 'horní skříňky linky, výchozí ano' },
      name: { type: 'string', description: 'název sestavy' },
      status: S.enumOf(STATUSES, 'stav: existing / demolished / new; výchozí new'),
    },
    ['kind', 'point'],
  ),
  run(model, p, ctx) {
    const d = ROW_KINDS[p.kind];
    const width = p.width ?? d.width;
    const depth = p.depth ?? d.depth;
    const kitchen = p.kind === 'kitchen';
    const widths = rowWidths(p.kind, width);
    const f = rowFrame(model, p, width, depth);
    const height = (p.height ?? d.height) - (kitchen ? DEFAULT_WORKTOP_THICKNESS : 0);
    const template = (i: number) => (kitchen ? (i === 1 ? 'kitchen-sink' : 'kitchen-base') : 'wardrobe');
    const low = addLine(model, f, { template, widths, height, depth, back: depth }, p, ctx);
    const up =
      kitchen && p.upper !== false
        ? addLine(low.model, f, { template: () => 'kitchen-upper', widths, depth: 320, back: depth }, p, ctx)
        : { model: low.model, ids: [] };
    const members = [...low.ids, ...up.ids];
    const a = assemblyCreate.run(up.model, { memberIds: members, name: p.name?.trim() || d.name }, ctx);
    const row = numberedRow(model, a.model, a.created?.[0] as Id);
    const top = kitchen
      ? worktopCreate.run(row, { cabinetIds: low.ids, overhang: { front: KITCHEN_OVERHANG } }, ctx)
      : null;
    return {
      model: top?.model ?? row,
      created: [...(a.created ?? []), ...members, ...(top?.created ?? [])],
    };
  },
});
