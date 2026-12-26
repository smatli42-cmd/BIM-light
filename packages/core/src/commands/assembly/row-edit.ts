// Řada kusů sestavy (maketa-menu-nabytku, etapa 6 – skupina Kusy): nová skříňka do řady, výměna kusu se sousedem a míry
// celé sestavy. Vše jeden krok Zpět; pracovní deska a společné díly jdou s kusy.
import { cabinetBox, cabinetFrame, toPlan } from '../../cabinet/frame.ts';
import { CABINET_TEMPLATES } from '../../cabinet/templates.ts';
import type { Cabinet } from '../../cabinet/types.ts';
import { memberMarks } from '../../furniture-assembly/member-order.ts';
import { rowMembers, rowOf } from '../../furniture-assembly/shared-range.ts';
import { hitsOf, openGap, straightRow, swapInRow } from '../../furniture-assembly/row-shift.ts';
import type { FurnitureAssembly } from '../../furniture-assembly/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { cabinetSetCorpus } from '../cabinet/edit.ts';
import { cabinetCreateFromTemplate } from '../cabinet/kit.ts';
import { cabinetOf, putCabinet } from '../cabinet/shared.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { carryCorners } from '../../worktop/corner-points.ts';
import { putWorktop } from '../worktop/shared.ts';
import { withMemberMarks } from '../../furniture-assembly/follow.ts';
import { assemblyAddMember } from './edit.ts';
import { assemblyOf, GROUP } from './shared.ts';

/** Skříň s korpusem (ne police a kusy z dílců), kterou jde do řady vložit. */
const ROW_TEMPLATES = CABINET_TEMPLATES.filter((t) => !t.parts && !t.kit).map((t) => t.key);

const under = (m: Model, id: Id) => Object.values(m.worktops ?? {}).find((w) => w.cabinetIds.includes(id));

/** Šablona podle souseda: horní skříňka, kuchyňská spodní, jinak skříň s dvířky. */
function templateNext(m: Model, c: Cabinet): string {
  if (rowOf(m, c) > 1) return 'kitchen-upper';
  const k = cabinetBox(c);
  return under(m, c.id) || k.z + k.dz < 1000 ? 'kitchen-base' : 'doors';
}

interface AddIn {
  assemblyId: Id;
  template?: string;
  width?: number;
  nextTo?: Id;
  side?: 'left' | 'right';
}

/**
 * Kus, podle kterého se nová skříňka postaví: horní patří do horní řady, ostatní dolů. Je-li `near` v druhé řadě, vezme
 * se nejbližší kus té správné; null = taková řada v sestavě není.
 */
function neighbour(m: Model, a: FurnitureAssembly, near: Cabinet, upper: boolean): Cabinet | null {
  if (rowOf(m, near) > 1 === upper) return near;
  const mid = (c: Cabinet) => {
    const k = cabinetBox(c);
    return toPlan(cabinetFrame(m, c), k.x + k.dx / 2, k.y + k.dy);
  };
  const p = mid(near);
  const far = (c: Cabinet) => Math.hypot(mid(c).x - p.x, mid(c).y - p.y);
  const row = rowMembers(m, a, upper ? 'upper' : 'lower').filter((c) => rowOf(m, c) > 1 === upper);
  return row.sort((q, r) => far(q) - far(r))[0] ?? null;
}

/** První skříňka chybějící řady: nad (pod) kusem `near`, zády v téže rovině, výška a hloubka ze šablony. */
function placeAlone(m: Model, near: Cabinet, p: { template: string; width: number }, ctx: CommandContext) {
  const t = CABINET_TEMPLATES.find((x) => x.key === p.template);
  const [f, k] = [cabinetFrame(m, near), cabinetBox(near)];
  const made = cabinetCreateFromTemplate.run(
    m,
    {
      ...{ template: p.template, storeyId: near.storeyId, width: p.width, elevation: t?.elevation ?? 0 },
      ...{ point: toPlan(f, k.x, k.y + k.dy - (t?.depth ?? k.dy)), angle: near.angle, status: near.status },
    },
    ctx,
  );
  return { model: made.model, id: made.created?.[0] as Id };
}

/** Skříňka ze šablony na levé hraně `x0` volného místa: výška, hloubka, sokl a zadní líc podle souseda. */
function placeNext(
  m: Model,
  near: Cabinet,
  p: { template: string; width: number; x0: number },
  ctx: CommandContext,
) {
  const f = cabinetFrame(m, near);
  const k = near.corpus;
  const box = cabinetBox(near);
  const size = { height: k?.height ?? box.dz, depth: k?.depth ?? box.dy };
  const made = cabinetCreateFromTemplate.run(
    m,
    {
      ...{ template: p.template, storeyId: near.storeyId, width: p.width, elevation: near.elevation },
      ...{ point: toPlan(f, p.x0, 0), angle: near.angle, status: near.status, ...size },
    },
    ctx,
  );
  const id = made.created?.[0] as Id;
  if (!k) return { model: made.model, id };
  const plinth = { plinth: k.plinth, ...(k.plinthStyle && { plinthStyle: k.plinthStyle }) };
  return { model: cabinetSetCorpus.run(made.model, { cabinetId: id, ...plinth }, ctx).model, id };
}

const markOf = (m: Model, a: FurnitureAssembly, c: Cabinet) => memberMarks(m, a).get(c.id) ?? c.mark;

export const assemblyAddCabinet = defineCommand<AddIn>({
  name: 'assembly.addCabinet',
  label: 'Nová skříňka do řady',
  description:
    'Vloží do sestavy assemblyId novou skříňku ze šablony template vedle kusu nextTo (výchozí poslední spodní) na stranu ' +
    'side (left / right při pohledu na čela, výchozí right). Výšku, hloubku a sokl vezme od souseda, kusy za ní se ' +
    'odsunou o šířku width (výchozí ze šablony), pracovní deska souseda se protáhne přes ni i s výřezy a spoji. ' +
    'Bez template: vedle horní skříňky horní, v kuchyni spodní, jinak s dvířky. Šablona kitchen-upper jde vždy do ' +
    'horní řady (nejbližší kus; když řada chybí, nad kus nextTo), ostatní do spodní. Vrací id skříňky.',
  group: GROUP,
  examples: [{ assemblyId: 'ASSEMBLY_1', width: 450, nextTo: 'CABINET_1', side: 'left' }],
  params: S.object(
    {
      assemblyId: S.id,
      template: S.enumOf(ROW_TEMPLATES, 'šablona skříňky'),
      width: S.number('šířka (mm)', { minimum: 150 }),
      nextTo: { ...S.id, description: 'kus sestavy, vedle kterého přijde' },
      side: S.enumOf(['left', 'right'], 'strana kusu nextTo'),
    },
    ['assemblyId'],
  ),
  run(model, p, ctx) {
    const a = assemblyOf(model, p.assemblyId);
    const nearId = p.nextTo ?? rowMembers(model, a, 'lower').at(-1)?.id;
    if (!nearId || !a.memberIds.includes(nearId))
      fail('invalid-params', `nextTo: ${nearId ?? '–'} není kusem sestavy ${a.mark}`);
    const given = cabinetOf(model, nearId);
    const template = p.template ?? templateNext(model, given);
    const near = neighbour(model, a, given, template === 'kitchen-upper');
    const width = p.width ?? CABINET_TEMPLATES.find((t) => t.key === template)?.width ?? 600;
    const gap = near && openGap(model, a, near.id, p.side ?? 'right', width);
    const made = gap
      ? placeNext(gap.model, near, { template, width, x0: gap.x0 }, ctx)
      : placeAlone(model, given, { template, width }, ctx);
    const own = assemblyOf(made.model, a.id);
    const all = { ...own, memberIds: [...own.memberIds, made.id] };
    const pushed = straightRow(made.model, all, cabinetOf(made.model, made.id));
    const hit = pushed.flatMap((k) => hitsOf(made.model, own, k.id))[0];
    if (hit)
      fail(
        'invalid',
        `V řadě není místo – kus ${markOf(model, a, hit)} stojí v cestě. Zkuste druhou stranu.`,
      );
    let m = assemblyAddMember.run(made.model, { assemblyId: a.id, memberIds: [made.id] }, ctx).model;
    const w = near && under(m, near.id);
    if (w) m = putWorktop(m, { ...w, cabinetIds: [...w.cabinetIds, made.id] });
    return { model: carryCorners(model, m), created: [made.id] };
  },
});

export const assemblyMoveMember = defineCommand<{ assemblyId: Id; memberId: Id; side: 'left' | 'right' }>({
  name: 'assembly.moveMember',
  label: 'Posunout kus v řadě',
  description:
    'Vymění kus memberId sestavy assemblyId se sousedem na straně side (left / right při pohledu na čela). Konce řady, ' +
    'mezera, pracovní deska i společné díly zůstanou na místě; dřez, varná deska a výřezy jdou se svou skříňkou.',
  group: GROUP,
  examples: [{ assemblyId: 'ASSEMBLY_1', memberId: 'CABINET_1', side: 'right' }],
  params: S.object(
    { assemblyId: S.id, memberId: S.id, side: S.enumOf(['left', 'right'], 'kam se kus posune') },
    ['assemblyId', 'memberId', 'side'],
  ),
  run(model, p) {
    const a = assemblyOf(model, p.assemblyId);
    if (!a.memberIds.includes(p.memberId))
      fail('invalid-params', `memberId: ${p.memberId} není kusem sestavy ${a.mark}`);
    const next = swapInRow(model, a, p.memberId, p.side === 'left' ? -1 : 1);
    if (!next)
      fail(
        'invalid',
        `Kus už je v řadě ${p.side === 'left' ? 'první zleva' : 'poslední vpravo'} – není s čím ho vyměnit`,
      );
    return { model: withMemberMarks(next) };
  },
});

interface SizeIn {
  assemblyId: Id;
  memberId?: Id;
  worktopId?: Id;
  width?: number;
  depth?: number;
  height?: number;
}

/** Nové míry korpusu; při změně hloubky zůstane na místě zadní líc (stěna). */
function resized(
  m: Model,
  id: Id,
  p: { width?: number; depth?: number; height?: number },
  ctx: CommandContext,
) {
  const was = cabinetOf(m, id);
  const next = cabinetSetCorpus.run(m, { cabinetId: id, ...p }, ctx).model;
  if (p.depth === undefined) return next;
  const [a, b] = [cabinetBox(was), cabinetBox(cabinetOf(next, id))];
  const f = cabinetFrame(m, was);
  return putCabinet(next, { ...cabinetOf(next, id), position: toPlan(f, 0, a.y + a.dy - b.y - b.dy) });
}

/** Rozdíl délky dostane poslední skříňka; horní řada, která končí stejně, se změní s ní. */
function lengthened(m: Model, a: FurnitureAssembly, width: number, ctx: CommandContext): Model {
  const lower = rowMembers(m, a, 'lower');
  const row = lower[0] ? straightRow(m, a, lower[0]) : [];
  if (row.length < lower.length)
    fail(
      'invalid',
      'width: sestava má víc řad (linka do L, ostrůvek) – délku měňte šířkou jednotlivých skříněk',
    );
  const [first, last] = [row[0], row.at(-1)];
  if (!first || !last) return m;
  const by = width - (last.x1 - first.x0);
  const upper = rowMembers(m, a, 'upper').filter((c) => !lower.includes(c));
  const top = upper[0] ? straightRow(m, a, upper[0]).at(-1) : undefined;
  const end = (id: Id) => {
    const [c, r] = [cabinetOf(m, lower[0]?.id as Id), cabinetOf(m, id)];
    const [f, g] = [cabinetFrame(m, c), cabinetFrame(m, r)];
    const box = cabinetBox(r);
    const q = toPlan(g, box.x + box.dx, 0);
    return (q.x - f.origin.x) * f.ex.x + (q.y - f.origin.y) * f.ex.y;
  };
  const ids = [last.id, ...(top && Math.abs(end(top.id) - end(last.id)) < 2 ? [top.id] : [])];
  return ids.reduce((acc, id) => {
    const k =
      cabinetOf(acc, id).corpus ?? fail('invalid', 'width: poslední kus řady není skříňka s korpusem');
    if (k.width + by < 150)
      fail('invalid', `width: poslední skříňce by zbylo ${Math.round(k.width + by)} mm`);
    return resized(acc, id, { width: k.width + by }, ctx);
  }, m);
}

/** Míry jednoho kusu; po změně šířky se kusy vpravo od něj posunou, ať řada drží pohromadě. */
function memberSized(m: Model, a: FurnitureAssembly, id: Id, p: SizeIn, ctx: CommandContext): Model {
  if (!a.memberIds.includes(id)) fail('invalid-params', `memberId: ${id} není kusem sestavy ${a.mark}`);
  const was = cabinetOf(m, id).corpus ?? fail('invalid', 'memberId: kus není skříňka s korpusem');
  const by = p.width === undefined ? 0 : p.width - was.width;
  const own = by ? openGap(m, a, id, 'right', by).model : m;
  const { width, depth, height } = p;
  const next = resized(
    own,
    id,
    { ...(width && { width }), ...(depth && { depth }), ...(height && { height }) },
    ctx,
  );
  const row = straightRow(next, assemblyOf(next, a.id), cabinetOf(next, id));
  const hit = by > 0 ? row.flatMap((k) => hitsOf(next, a, k.id))[0] : undefined;
  if (hit) fail('invalid', `V řadě není místo – kus ${markOf(m, a, hit)} stojí v cestě.`);
  return next;
}

export const assemblySetSize = defineCommand<SizeIn>({
  name: 'assembly.setSize',
  label: 'Rozměry sestavy',
  description:
    'Změní míry sestavy assemblyId najednou: width = délka spodní řady (rozdíl dostane poslední skříňka vpravo, i horní, ' +
    'když končí stejně), depth = hloubka spodních skříněk (záda zůstanou na místě), height = výška pracovní desky nad ' +
    'podlahou, bez desky výška skříní spodní řady. Vysoké skříně, které pod deskou nejsou, výšku nemění. ' +
    'S memberId platí míry jen pro ten kus (výška = výška korpusu) a kusy vpravo od něj se posunou. ' +
    'S worktopId platí height jen pro skříňky pod touto deskou.',
  group: GROUP,
  examples: [{ assemblyId: 'ASSEMBLY_1', width: 3200, height: 920 }],
  params: S.object(
    {
      assemblyId: S.id,
      memberId: { ...S.id, description: 'jen tento kus sestavy' },
      worktopId: { ...S.id, description: 'height jen pro skříňky pod touto deskou sestavy' },
      width: S.number('délka spodní řady (mm)', { minimum: 300 }),
      depth: S.number('hloubka spodních skříněk (mm)', { minimum: 200 }),
      height: S.number('výška pracovní desky, bez ní výška skříní (mm)', { minimum: 300 }),
    },
    ['assemblyId'],
  ),
  run(model, p, ctx) {
    const a = assemblyOf(model, p.assemblyId);
    if (p.memberId) return { model: carryCorners(model, memberSized(model, a, p.memberId, p, ctx)) };
    let m = p.width === undefined ? model : lengthened(model, a, p.width, ctx);
    const row = rowMembers(m, a, 'lower').filter((c) => c.corpus);
    if (p.depth !== undefined) for (const c of row) m = resized(m, c.id, { depth: p.depth }, ctx);
    if (p.height === undefined) return { model: carryCorners(model, m) };
    const topped = row.filter((c) => {
      const w = under(m, c.id);
      return !!w && (!p.worktopId || w.id === p.worktopId);
    });
    if (p.worktopId && !topped.length)
      fail('invalid-params', `worktopId: deska ${p.worktopId} neleží na skříňkách sestavy ${a.mark}`);
    for (const c of topped.length ? topped : row) {
      const height = p.height - c.elevation - (under(m, c.id)?.thickness ?? 0);
      m = resized(m, c.id, { height }, ctx);
    }
    return { model: carryCorners(model, m) };
  },
});
