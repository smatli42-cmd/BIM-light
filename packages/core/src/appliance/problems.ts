// Co spotřebiči ve skříňce nebo v lince chybí a jak to spravit jedním krokem (navrh-linka-spotrebice 4, příklady 4–7):
// jiná šířka, mělká linka, deska bez podpory na konci s myčkou, otevřená záda trouby v ostrůvku. Oprava jsou obyčejné
// příkazy – panel z nich udělá tlačítko, AI je zavolá.
import { cabinetFrame, toPlan, boxOutline, cabinetBox } from '../cabinet/frame.ts';
import type { Cabinet } from '../cabinet/types.ts';
import { takenAt, walledIn } from '../furniture-assembly/floor-around.ts';
import { assemblyOfMember } from '../furniture-assembly/members.ts';
import { rowMembers } from '../furniture-assembly/shared-range.ts';
import { ROW_KINDS } from '../furniture-assembly/row-kinds.ts';
import { slotOf } from '../item/mount-types.ts';
import type { Item } from '../item/types.ts';
import type { Model } from '../model/types.ts';
import { pointInPolygon } from '../selection/pick.ts';
import { hostSlot, nicheProblem, type HostSlot } from './host.ts';
import type { ApplianceNiche } from './types.ts';

export interface ApplianceFix {
  /** Popisek tlačítka („Nastavit 600“). */
  readonly label: string;
  /** Příkazy jednoho kroku Zpět. */
  readonly commands: readonly { readonly name: string; readonly params: Readonly<Record<string, unknown>> }[];
}

export interface ApplianceProblem {
  readonly message: string;
  readonly fix?: ApplianceFix;
}

/** Tloušťka krycího boku, o kterou deska na konci s myčkou přesáhne. */
const COVER = 18;
/** Místa za hranou, kde se hledá stěna nebo další kus (mm). */
const PROBES = [10, 60];

/** Vnější šířka skříňky pro niku: místo pro myčku přesně, korpus s boky na celé desítky (596–604 → 600). */
export function widthFor(c: Cabinet, n: ApplianceNiche, bay: boolean): number {
  return bay ? n.width.min : Math.ceil((n.width.min + 2 * c.roles.carcass.thickness) / 10) * 10;
}

/** Tlačítko „Nastavit 600“: sousedé v řadě se posunou. */
export function widthFix(m: Model, c: Cabinet, width: number): ApplianceFix {
  const a = assemblyOfMember(m, c.id);
  return {
    label: `Nastavit ${width}`,
    commands: [
      a
        ? { name: 'assembly.setSize', params: { assemblyId: a.id, memberId: c.id, width } }
        : { name: 'cabinet.setCorpus', params: { cabinetId: c.id, width } },
    ],
  };
}

/** Výška linky, do které se myčka vejde: běžná výška nové linky, když stačí, jinak nejbližší možná. */
function heightFix(m: Model, c: Cabinet, n: ApplianceNiche): ApplianceFix | undefined {
  const a = assemblyOfMember(m, c.id);
  const top = Object.values(m.worktops ?? {}).find((w) => w.cabinetIds.includes(c.id));
  if (!c.corpus?.bay || !a || !top) return undefined;
  const now = c.elevation + c.corpus.height + top.thickness;
  const [lo, hi] = [n.height.min, n.height.max].map((h) => Math.round(c.elevation + h + top.thickness)) as [
    number,
    number,
  ];
  const height = Math.min(hi, Math.max(lo, ROW_KINDS.kitchen.height));
  return {
    label: `${height < now ? 'Snížit' : 'Zvýšit'} linku na ${height}`,
    commands: [{ name: 'assembly.setSize', params: { assemblyId: a.id, worktopId: top.id, height } }],
  };
}

/** Hloubka, se kterou nika vyjde: hloubka nové linky, když stačí; zadní líc zůstane na místě. */
function depthFix(m: Model, slot: HostSlot, n: ApplianceNiche): ApplianceFix | undefined {
  const c = slot.cabinet;
  const now = c.corpus?.depth ?? 0;
  const need = Math.ceil(now + n.depth - slot.depth);
  const low = c.elevation < 1;
  const depth = low ? Math.max(ROW_KINDS.kitchen.depth, need) : need;
  // Hloubku sestavy řídí spodní řada; horní skříňka se prohloubí sama.
  const a = low ? assemblyOfMember(m, c.id) : undefined;
  if (a)
    return {
      label: `Prohloubit linku na ${depth}`,
      commands: [{ name: 'assembly.setSize', params: { assemblyId: a.id, depth } }],
    };
  const position = toPlan(cabinetFrame(m, c), 0, now - depth);
  return {
    label: `Prohloubit skříňku na ${depth}`,
    commands: [
      { name: 'cabinet.setCorpus', params: { cabinetId: c.id, depth } },
      { name: 'cabinet.update', params: { cabinetId: c.id, position } },
    ],
  };
}

function nicheFix(m: Model, it: Item, slot: HostSlot): ApplianceFix | undefined {
  const n = m.itemTypes[it.typeId]?.appliance?.niche;
  const c = slot.cabinet;
  if (!n || !c.corpus) return undefined;
  const whole = c.corpus.width - slot.width <= 2 * c.roles.carcass.thickness + 1;
  if (slot.width < n.width.min - 0.5 || slot.width > n.width.max + 0.5)
    return whole ? widthFix(m, c, widthFor(c, n, !!c.corpus.bay)) : undefined;
  if (slot.height < n.height.min - 0.5 || slot.height > n.height.max + 0.5) return heightFix(m, c, n);
  return depthFix(m, slot, n);
}

/** Stojí u hrany skříňky (bod `x`, `y` její soustavy) stěna, další kus, nebo krycí díl sestavy? */
function backed(m: Model, c: Cabinet, at: (d: number) => readonly [number, number]): boolean {
  const f = cabinetFrame(m, c);
  const covers = Object.values(m.cabinets).filter(
    (x) => x.shared?.kind === 'sideCover' || x.shared?.kind === 'backCover' || x.shared?.kind === 'custom',
  );
  return PROBES.some((d) => {
    const p = toPlan(f, ...at(d));
    if (takenAt(m, c.storeyId, p, new Set([c.id]))) return true;
    return covers.some(
      (x) => x.storeyId === c.storeyId && pointInPolygon(p, boxOutline(cabinetFrame(m, x), cabinetBox(x))),
    );
  });
}

/** Konec linky s myčkou: pod deskou není nic, na čem by ležela (příklad 6). */
function endProblems(m: Model, c: Cabinet): ApplianceProblem[] {
  const k = c.corpus;
  const top = Object.values(m.worktops ?? {}).find((w) => w.cabinetIds.includes(c.id));
  if (!k?.bay || !top) return [];
  const a = assemblyOfMember(m, c.id);
  const line = a ? rowMembers(m, a, 'lower') : [];
  // Krycí bok patří na konec celé řady: jen u rovné linky a krajního kusu, jinak hláška bez tlačítka.
  const straight = line.every((x) => Math.abs(x.angle - c.angle) < 0.01);
  const atEnd = { left: straight && line[0]?.id === c.id, right: straight && line.at(-1)?.id === c.id };
  return (['left', 'right'] as const)
    .filter((side) => !backed(m, c, (d) => [side === 'left' ? -d : k.width + d, k.depth / 2]))
    .map((side) => ({
      message: `Myčka stojí na ${side === 'left' ? 'levém' : 'pravém'} konci linky – pracovní desku tam nemá co nést`,
      ...(a &&
        atEnd[side] && {
          fix: {
            label: 'Přidat krycí bok',
            commands: [
              { name: 'assembly.addSharedPart', params: { assemblyId: a.id, kind: 'sideCover', face: side } },
              {
                name: 'worktop.update',
                params: { worktopId: top.id, overhang: { [side]: top.overhang[side] + COVER } },
              },
            ],
          },
        }),
    }));
}

/** Trouba bez zad v místnosti, kde se za skříňku dá obejít (ostrůvek, příklad 7). */
function backProblems(m: Model, it: Item, c: Cabinet): ApplianceProblem[] {
  const k = c.corpus;
  const t = m.itemTypes[it.typeId];
  if (!k || k.bay || t?.appliance?.front !== 'own' || !c.removed?.includes('back')) return [];
  const f = cabinetFrame(m, c);
  const dirs = [f.ex, f.ey, { x: -f.ex.x, y: -f.ex.y }, { x: -f.ey.x, y: -f.ey.y }];
  if (backed(m, c, (d) => [k.width / 2, k.depth + d])) return [];
  if (!walledIn(m, c.storeyId, toPlan(f, k.width / 2, k.depth / 2), dirs)) return [];
  const a = assemblyOfMember(m, c.id);
  return [
    {
      message: 'Skříňka se spotřebičem je zezadu otevřená – v ostrůvku ji musí něco zakrýt',
      ...(a && {
        fix: {
          label: 'Přidat krycí záda',
          commands: [{ name: 'assembly.addSharedPart', params: { assemblyId: a.id, kind: 'backCover' } }],
        },
      }),
    },
  ];
}

/** Hlášky kusu ve skříňce nebo v lince; první je hláška niky. Volný kus žádnou nemá. */
export function applianceProblems(m: Model, it: Item): ApplianceProblem[] {
  const host = slotOf(it);
  const slot = host && hostSlot(m, host);
  if (!slot) return [];
  const niche = nicheProblem(m, it);
  const fix = niche ? nicheFix(m, it, slot) : undefined;
  return [
    ...(niche ? [{ message: niche, ...(fix && { fix }) }] : []),
    ...endProblems(m, slot.cabinet),
    ...backProblems(m, it, slot.cabinet),
  ];
}
