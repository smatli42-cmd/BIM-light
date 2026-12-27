// Údaje spotřebičů pro výkaz Spotřebiče, dotaz appliance.list a info box (STAV-nabytek-spotrebice S1 6–7):
// druh, označení a název typu, výrobce, kód, rozměr, nika, přípojky, podlaží, místnost a skříň (S2) s hláškou
// niky. Místnost podle středu půdorysu jako u nábytku (furniture/facts.ts).
import { sourceKey, typeTemplate } from '../item/template-for.ts';
import { furnitureMarks } from '../furniture/marks.ts';
import { roomAt, roomLabel } from '../furniture/facts.ts';
import type { Vec2 } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { itemOutline, itemShape } from '../item/frame.ts';
import type { Item } from '../item/types.ts';
import { modelMemo } from '../memo/model-memo.ts';
import type { Model } from '../model/types.ts';
import { allRoomGeometry } from '../room/queries.ts';
import { applianceProblems, type ApplianceProblem } from './problems.ts';
import { nicheProblem, spaceLabel } from './host.ts';
import { APPLIANCE_FRONT_NAMES, CONNECTION_NAMES, type ApplianceNiche } from './types.ts';
import { slotOf } from '../item/mount-types.ts';

export interface ApplianceFacts {
  readonly id: Id;
  /** Druh = název šablony (Trouba vestavná…). */
  readonly kind: string;
  readonly template: string;
  readonly mark: string;
  readonly name: string;
  readonly maker: string;
  readonly code: string;
  readonly width: number;
  readonly depth: number;
  readonly height: number;
  readonly size: string;
  readonly niche: string;
  readonly front: string;
  readonly connections: string;
  readonly storeyId: Id;
  readonly storey: string;
  readonly roomId: Id | null;
  readonly room: string;
  /** Skříň, ve které stojí („A03, přihrádka 2“); volně ''. */
  readonly cabinet: string;
  readonly cabinetId: Id | null;
  /** Hláška niky; null = sedí nebo kus není v přihrádce. */
  readonly nicheMessage: string | null;
  /** Co kusu ve skříňce nebo v lince chybí, s opravou jedním krokem (problems.ts); první je hláška niky. */
  readonly problems: readonly ApplianceProblem[];
}

const r = (v: number) => Math.round(v);
const span = (a: number, b: number) => (a === b ? `${r(a)}` : `${r(a)}–${r(b)}`);

export const nicheText = (n: ApplianceNiche | undefined) =>
  n ? `${span(n.width.min, n.width.max)} × ${span(n.height.min, n.height.max)} × ${r(n.depth)}` : '';

/** Je předmět spotřebič (funkce typu appliance)? */
export const isAppliance = (m: Model, it: Item) => m.itemTypes?.[it.typeId]?.function === 'appliance';

const center = (pts: readonly Vec2[], at: Vec2): Vec2 =>
  pts.length
    ? { x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length }
    : at;

function factsOf(m: Model, it: Item, roomId: Id | null): ApplianceFacts {
  const t = m.itemTypes[it.typeId];
  const s = itemShape(m, it);
  const a = t?.appliance;
  const host = slotOf(it);
  const c = host ? m.cabinets?.[host.cabinetId] : undefined;
  const cabMark = c ? (furnitureMarks(m).get(c.id) ?? c.mark) : '';
  return {
    id: it.id,
    kind: t ? typeTemplate(m, t).name : '',
    template: t ? sourceKey(t.source) : '',
    mark: t?.mark ?? '',
    name: t?.name ?? '',
    maker: a?.maker ?? '',
    code: a?.code ?? '',
    width: s?.width ?? 0,
    depth: s?.depth ?? 0,
    height: s?.height ?? 0,
    size: s ? `${r(s.width)} × ${r(s.depth)} × ${r(s.height)}` : '',
    niche: nicheText(a?.niche),
    front: a ? APPLIANCE_FRONT_NAMES[a.front] : '',
    connections: (a?.connections ?? []).map((x) => CONNECTION_NAMES[x]).join(', '),
    storeyId: it.storeyId,
    storey: m.storeys[it.storeyId]?.name ?? '',
    roomId,
    room: roomLabel(m, roomId),
    cabinet:
      c && host
        ? `${cabMark}, ${c.corpus?.bay ? 'místo v lince' : `přihrádka ${spaceLabel(host.path)}`}`
        : '',
    cabinetId: c?.id ?? null,
    nicheMessage: nicheProblem(m, it),
    problems: applianceProblems(m, it),
  };
}

/** Údaje všech spotřebičů (jednou pro model). */
export const allApplianceFacts = modelMemo(
  () => '',
  (m: Model): readonly ApplianceFacts[] => {
    const items = Object.values(m.items ?? {}).filter((it) => isAppliance(m, it));
    const geo = new Map<Id, ReturnType<typeof allRoomGeometry>>();
    return items.map((it) => {
      const g = geo.get(it.storeyId) ?? allRoomGeometry(m, it.storeyId);
      geo.set(it.storeyId, g);
      return factsOf(m, it, roomAt(m, g, center(itemOutline(m, it), it.point)));
    });
  },
);
