// Sokl na nožkách v sestavě (navrh-nozky 3.5, S6, S10): společná soklová lišta se přeruší v šířce spotřebiče
// bez soklu (myčka má vlastní nožky), klipy a běžné metry se počítají z jejích dílů, kontrola nožek měří
// k ní a různé výšky soklu v řadě hlásí s opravou „sjednotit“.
import { clipCount, isLegs, legFindings, type LegFinding, type LegRail } from '../cabinet/legs.ts';
import type { Board, Cabinet } from '../cabinet/types.ts';
import type { Model } from '../model/types.ts';
import { assemblyOfMember, membersByAxis } from './members.ts';
import { lockedPlinthFindings } from './plinth-locked.ts';
import { plinthGap } from './plinth-gap.ts';
import { memberBox } from './shared-box.ts';
import { paramsOf, plinthOverhang } from './shared-params.ts';
import { partRows, rangeMembers } from './shared-range.ts';
import type { FurnitureAssembly, SharedBinding } from './types.ts';

/** Kusy sestavy na podlaze, kterým jde nastavit druh soklu (bez stolů a spotřebičů bez soklu). */
export const plinthMembers = (m: Model, a: FurnitureAssembly): Cabinet[] =>
  membersByAxis(m, a).filter((c) => !!c.corpus && c.kind !== 'table' && c.elevation < 1 && !plinthGap(m, c));

/** Kusy pod společným dílem. */
function covered(m: Model, s: SharedBinding): Cabinet[] {
  const a = m.furnitureAssemblies?.[s.assemblyId];
  return a ? rangeMembers(m, a, s) : [];
}

/** Stojí kus na společném soklu své sestavy? */
export const onSharedPlinth = (m: Model, id: string): boolean =>
  Object.values(m.cabinets).some(
    (x) => x.shared?.kind === 'plinth' && covered(m, x.shared).some((c) => c.id === id),
  );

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

/** Společný sokl, který vede přes kus `c`. */
const plinthOver = (m: Model, a: FurnitureAssembly, c: Cabinet): Cabinet | undefined =>
  Object.values(m.cabinets).find(
    (x) =>
      x.shared?.assemblyId === a.id &&
      x.shared.kind === 'plinth' &&
      rangeMembers(m, a, x.shared).some((y) => y.id === c.id),
  );

/** Lišta společného soklu před kusem: líc za lícem čel kusu v řadě, ve které stojí, a tloušťka. */
function sharedRail(m: Model, a: FurnitureAssembly, c: Cabinet, s: SharedBinding): LegRail | undefined {
  const row = partRows(m, a, s)?.rows.find((r) => r.cabs.some((x) => x.id === c.id));
  if (!row) return undefined;
  const setback = row.box.yc + plinthOverhang(s, row.box) - memberBox(m, row.frame, c).y0;
  return { setback, thickness: paramsOf(s).thickness };
}

/** Nálezy soklu skříně: nožka před soklem (vlastním i společným), řada nožek, různé výšky soklu v řadě. */
export function plinthFindings(m: Model, c: Cabinet): LegFinding[] {
  const a = assemblyOfMember(m, c.id);
  if (!a || !c.plinthShared) return legFindings(c);
  const part = plinthOver(m, a, c);
  const out = legFindings(c, part?.shared && sharedRail(m, a, c, part.shared));
  if (part) out.push(...lockedPlinthFindings(m, part));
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
