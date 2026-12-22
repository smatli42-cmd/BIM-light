// Sokl na nožkách v sestavě (navrh-nozky 3.5, S6, S10): společná soklová lišta se přeruší v šířce spotřebiče
// bez soklu (myčka má vlastní nožky), klipy a běžné metry se počítají z jejích dílů, kontrola nožek měří
// k ní a různé výšky soklu v řadě hlásí s opravou „sjednotit“.
import { clipCount, isLegs, legFindings, type LegFinding } from '../cabinet/legs.ts';
import type { Board, Cabinet } from '../cabinet/types.ts';
import { slotOf } from '../item/mount-types.ts';
import type { Model } from '../model/types.ts';
import { assemblyOfMember } from './members.ts';
import { plinthOverhang } from './shared-boards.ts';
import { assemblyAxis, memberBox, rangeBox, rangeMembers } from './shared-range.ts';
import type { FurnitureAssembly, SharedBinding } from './types.ts';

/** Spotřebič bez soklu: skříňka bez soklu, ve které je vestavný spotřebič (myčka – čelo k podlaze). */
export const plinthGap = (m: Model, c: Cabinet): boolean =>
  c.corpus?.plinth === 0 && Object.values(m.items ?? {}).some((it) => slotOf(it)?.cabinetId === c.id);

/** Kusy sestavy na podlaze, kterým jde nastavit druh soklu (bez stolů a spotřebičů bez soklu). */
export const plinthMembers = (m: Model, a: FurnitureAssembly): Cabinet[] =>
  a.memberIds
    .map((id) => m.cabinets?.[id])
    .filter((c): c is Cabinet => !!c?.corpus && c.kind !== 'table' && c.elevation < 1 && !plinthGap(m, c));

/** Kusy pod společným dílem. */
function covered(m: Model, s: SharedBinding): Cabinet[] {
  const a = m.furnitureAssemblies?.[s.assemblyId];
  return a ? rangeMembers(m, a, s) : [];
}

const railBoards = (c: Cabinet): Board[] => c.boards.filter((b) => b.gen?.startsWith('shared:plinth'));

/** Je společný díl soklová lišta (sokl aspoň nad jedním kusem na nožkách)? */
const isRail = (m: Model, c: Cabinet): boolean =>
  c.shared?.kind === 'plinth' && covered(m, c.shared).some((x) => isLegs(x.corpus));

/** Klipy společné soklové lišty: po dílech (2, nad 1000 mm 3); jiný díl 0. */
export const sharedClips = (m: Model, c: Cabinet): number =>
  isRail(m, c) ? railBoards(c).reduce((n, b) => n + clipCount(b.length), 0) : 0;

/** „Soklová lišta 2,40 bm“ do souhrnu sestavy (součet délek dílů); jiný díl prázdné. */
export function railMeters(m: Model, c: Cabinet): string {
  if (!isRail(m, c)) return '';
  const len = railBoards(c).reduce((n, b) => n + b.length, 0) / 1000;
  const text = len.toLocaleString('cs-CZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `Soklová lišta ${text} bm`;
}

/** Líc společného soklu za lícem čel kusu (mm); kus pod žádným není = undefined. */
function sharedSetback(m: Model, a: FurnitureAssembly, c: Cabinet): number | undefined {
  const axis = assemblyAxis(m, a);
  const s = Object.values(m.cabinets).find(
    (x) =>
      x.shared?.assemblyId === a.id &&
      x.shared.kind === 'plinth' &&
      rangeMembers(m, a, x.shared).some((y) => y.id === c.id),
  )?.shared;
  const box = axis && s && rangeBox(m, axis, rangeMembers(m, a, s));
  return box ? box.yc + plinthOverhang(s, box) - memberBox(m, axis, c).y0 : undefined;
}

/** Nálezy soklu skříně: nožka před soklem (vlastním i společným), řada nožek, různé výšky soklu v řadě. */
export function plinthFindings(m: Model, c: Cabinet): LegFinding[] {
  const a = assemblyOfMember(m, c.id);
  if (!a || !c.plinthShared) return legFindings(c);
  const out = legFindings(c, sharedSetback(m, a, c));
  const hs = plinthMembers(m, a)
    .map((x) => x.corpus?.plinth ?? 0)
    .filter((h) => h > 0);
  const height = hs[0];
  if (height !== undefined && hs.some((h) => h !== height))
    out.push({
      code: 'plinth-heights',
      message: `Různé výšky soklu v řadě ${a.mark}: ${[...new Set(hs)].join(', ')} mm`,
      fix: { command: 'assembly.setPlinthStyle', params: { id: a.id, height } },
    });
  return out;
}
