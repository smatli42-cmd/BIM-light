// Sestavené kusy (menu nábytku E4, STAV-nabytek-atyp „Lavice, pult a doplňky na bok“): lavice a recepční pult jsou
// skříňka s korpusem a několika dílci navíc (sedák, opěrák, pracovní a návštěvnická deska, čelní deska). Dílce nesou
// klíč `kit:…`; při každé přestavbě se spočítají znovu z rozměrů korpusu, ručně upravený (zamčený) zůstane, jak je.
import { roleThickness } from './roles.ts';
import type { GridRect } from '../panel-grid/types.ts';
import type { Board, Cabinet, CabinetSpace, CorpusParams } from './types.ts';

export const KIT_GEN = 'kit:';
export const isKitGen = (gen?: string): boolean => !!gen?.startsWith(KIT_GEN);
export const KIT_SEAT = 'kit:seat';
export const KIT_BACK = 'kit:backrest';
export const KIT_WORKTOP = 'kit:worktop';
export const KIT_LEDGE = 'kit:ledge';

/** Lavice: `back` = výška opěráku nad skříňkou (null = bez opěráku). */
export interface BenchSpec {
  readonly kind: 'bench';
  readonly back: number | null;
}
/** Pult: `ledge` = horní líc návštěvnické desky nad skříňkou, `ledgeDepth` = její hloubka. */
export interface CounterSpec {
  readonly kind: 'counter';
  readonly ledge: number;
  readonly ledgeDepth: number;
}
export type KitSpec = BenchSpec | CounterSpec;

/** Přesah návštěvnické desky před čelní desku (mm) – jako cabinet.addLedge. */
export const LEDGE_OVERHANG = 50;
const LEDGE_THICKNESS = 25;

type Gen = Omit<Board, 'id'>;
type Panel = { readonly rect: GridRect; readonly panel: CabinetSpace };
type Roles = Cabinet['roles'];

const byGen = (boards: readonly Board[], gen: string) => boards.find((b) => b.gen === gen);

/** Co je kus zač podle jeho dílců; null = běžná skříň. */
export function kitOf(c: Pick<Cabinet, 'boards' | 'corpus'>): KitSpec | null {
  if (!c.corpus) return null;
  const H = c.corpus.height;
  if (byGen(c.boards, KIT_SEAT)) {
    const back = byGen(c.boards, KIT_BACK);
    return { kind: 'bench', back: back ? back.z + back.width - H : null };
  }
  const ledge = byGen(c.boards, KIT_LEDGE);
  if (!byGen(c.boards, KIT_WORKTOP) || !ledge) return null;
  return { kind: 'counter', ledge: ledge.z + ledge.thickness - H, ledgeDepth: ledge.width };
}

function benchBoards(p: CorpusParams, roles: Roles, back: number | null): Gen[] {
  const t = roleThickness(roles, 'panel');
  const [W, D, H] = [p.width, p.depth, p.height];
  const flat = { role: 'panel', orientation: 'flat' } as const;
  const deep = back === null ? D : D - t;
  const seat: Gen = {
    ...{ ...flat, gen: KIT_SEAT, name: 'sedák', x: 0, y: 0, z: H },
    ...{ length: W, width: deep, thickness: t },
  };
  if (back === null) return [seat];
  return [
    seat,
    {
      ...{ role: 'panel', orientation: 'front', gen: KIT_BACK, name: 'opěrák', x: 0, y: D - t, z: H },
      ...{ length: W, width: back, thickness: t },
    },
  ];
}

/** Souvislé úseky skříňky s čelem (zásuvky, dvířka) u podlahy; mezi nimi je volno na nohy. */
function closedRuns(panels: readonly Panel[], s: number): { x0: number; x1: number }[] {
  const low = Math.min(...panels.map((x) => x.rect.z0));
  const own = panels
    .filter((x) => x.panel.front !== 'none' && x.rect.z0 <= low + 1)
    .map((x) => ({ x0: x.rect.x0, x1: x.rect.x1 }))
    .sort((a, b) => a.x0 - b.x0);
  const runs: { x0: number; x1: number }[] = [];
  for (const r of own) {
    const last = runs[runs.length - 1];
    if (last && r.x0 - last.x1 <= s + 1) runs[runs.length - 1] = { x0: last.x0, x1: Math.max(last.x1, r.x1) };
    else runs.push(r);
  }
  return runs;
}

/** Dno, sokl a patka příčky pod skříňkou pultu (korpus pultu je dole otevřený – místo na nohy). */
function pedestal(p: CorpusParams, roles: Roles, panels: readonly Panel[]): Gen[] {
  const s = roleThickness(roles, 'carcass');
  const tp = roleThickness(roles, 'plinth');
  const y0 = roleThickness(roles, 'door');
  return closedRuns(panels, s).flatMap((r, i): Gen[] => {
    const inside = [r.x0 > s + 1, r.x1 < p.width - s - 1] as const;
    const [x0, x1] = [r.x0 - (inside[0] ? s : 0), r.x1 + (inside[1] ? s : 0)];
    const at = { x: x0, y: y0, length: x1 - x0 };
    const foot = (k: string, x: number): Gen => ({
      ...{ role: 'carcass', orientation: 'side', gen: `kit:foot:${i}:${k}`, name: 'patka příčky', x },
      ...{ y: y0 + tp, z: 0, length: p.depth - y0 - tp, width: p.plinth, thickness: s },
    });
    const floor: Gen = {
      ...{ role: 'carcass', orientation: 'flat', gen: `kit:bottom:${i}`, name: 'dno', ...at },
      ...{ z: p.plinth, width: p.depth - y0, thickness: s },
    };
    if (p.plinth <= 0) return [floor];
    const skirt: Gen = {
      ...{ role: 'plinth', orientation: 'front', gen: `kit:plinth:${i}`, name: 'sokl', ...at },
      ...{ z: 0, width: p.plinth, thickness: tp },
    };
    return [floor, skirt, ...(inside[0] ? [foot('l', x0)] : []), ...(inside[1] ? [foot('r', x1 - s)] : [])];
  });
}

function counterBoards(p: CorpusParams, roles: Roles, k: CounterSpec): Gen[] {
  const [W, D, H] = [p.width, p.depth, p.height];
  const top = roleThickness(roles, 'tableTop');
  const t = roleThickness(roles, 'panel');
  const under = H + k.ledge - LEDGE_THICKNESS;
  const side = (g: string, name: string, x: number): Gen => ({
    ...{ role: 'panel', orientation: 'side', gen: g, name, x, y: D - k.ledgeDepth + LEDGE_OVERHANG + t + 30 },
    ...{ z: H + top, length: k.ledgeDepth - LEDGE_OVERHANG - t - 30, width: under - H - top, thickness: t },
  });
  return [
    {
      ...{
        role: 'tableTop',
        orientation: 'flat',
        gen: KIT_WORKTOP,
        name: 'pracovní deska',
        x: 0,
        y: 0,
        z: H,
      },
      ...{ length: W, width: D, thickness: top },
    },
    {
      ...{ role: 'panel', orientation: 'front', gen: 'kit:front', name: 'čelní deska', x: 0, y: D, z: 0 },
      ...{ length: W, width: under, thickness: t },
    },
    side('kit:ledge-l', 'bok nástavby levý', 0),
    side('kit:ledge-r', 'bok nástavby pravý', W - t),
    {
      ...{ role: 'cover', orientation: 'flat', gen: KIT_LEDGE, name: 'návštěvnická deska', x: 0, z: under },
      ...{ y: D + t + LEDGE_OVERHANG - k.ledgeDepth, length: W, width: k.ledgeDepth },
      thickness: LEDGE_THICKNESS,
    },
  ];
}

/** Dílce navíc podle druhu kusu; `open` = korpus nemá dno, skříňka pultu dostane vlastní. */
export const kitBoards = (
  p: CorpusParams,
  roles: Roles,
  k: KitSpec,
  panels: readonly Panel[],
  open = true,
): Gen[] =>
  k.kind === 'bench'
    ? benchBoards(p, roles, k.back)
    : [...counterBoards(p, roles, k), ...(open ? pedestal(p, roles, panels) : [])];

/** Dílce navíc po přestavbě: nové míry, id, název a materiál zůstanou; zamčené a smazané se nemění. */
export function rebuildKit(
  c: Cabinet,
  p: CorpusParams,
  spec: KitSpec,
  panels: readonly Panel[],
  taken: readonly Board[],
  nextId: (taken: readonly Pick<Board, 'id'>[]) => string,
): Board[] {
  const removed = new Set(c.removed ?? []);
  const ids: Pick<Board, 'id'>[] = [...taken, ...c.boards];
  return kitBoards(p, c.roles, spec, panels, removed.has('bottom'))
    .filter((g) => !removed.has(g.gen as string))
    .map((g) => {
      const was = byGen(c.boards, g.gen as string);
      if (was?.locked) return was;
      const id = was?.id ?? nextId(ids);
      if (!was) ids.push({ id });
      return {
        ...g,
        id,
        ...(was && { name: was.name }),
        ...(was?.materialId !== undefined && { materialId: was.materialId }),
        ...(was?.cutouts?.length && { cutouts: was.cutouts }),
      };
    });
}

/** Dílec kusu podle klíče (sedák, opěrák, pracovní deska). */
export const kitBoard = (c: Pick<Cabinet, 'boards'>, gen: string): Board | undefined => byGen(c.boards, gen);
