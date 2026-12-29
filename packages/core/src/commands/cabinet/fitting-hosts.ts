// Na jaký dílec které kování patří (nábytek E4b, STAV-calouneni 2).
import { alongAxis } from '../../cabinet/fitting-side.ts';
import {
  FITTING_NAMES,
  fittingBoxes,
  itemBox,
  type CabinetFitting,
  type FittingKind,
} from '../../cabinet/fittings.ts';
import { boardBox } from '../../cabinet/frame.ts';
import type { Board, Cabinet } from '../../cabinet/types.ts';
import { hardFace } from '../../cabinet/upholstery-side.ts';
import { fail } from '../types.ts';

const HOSTS: Record<FittingKind, [(b: Board) => boolean, string]> = {
  bracket: [(b) => b.orientation === 'flat', 'vodorovnou polici'],
  pin: [(b) => b.orientation === 'flat', 'vodorovnou polici'],
  hook: [(b) => b.orientation !== 'flat', 'svislou desku (obkladová deska, záda, bok, příčka, dvířka)'],
  hangerRail: [(b) => b.orientation !== 'flat', 'svislou desku (obkladová deska, záda, bok, příčka, dvířka)'],
  mirrorClip: [(b) => b.role === 'mirror', 'zrcadlo'],
  caster: [(b) => b.orientation === 'flat', 'vodorovnou desku (dno)'],
  foot: [(b) => b.orientation === 'flat', 'vodorovnou desku (dno)'],
  led: [(b) => b.role !== 'mirror', 'desku (ne na zrcadlo)'],
  base: [(b) => b.orientation === 'flat', 'vodorovnou desku (dno)'],
  graphic: [() => true, 'desku'],
  upholstery: [(b) => !hardFace(b), 'desku (ne na sklo ani zrcadlo)'],
};

/** Hostitel musí existovat a sedět k druhu kování (konzole na polici, háček na desku, úchyt na zrcadlo). */
export function checkHost(c: Cabinet, kind: FittingKind, host: string | undefined): void {
  if (host === undefined) return;
  const b = c.boards.find((x) => x.id === host) ?? fail('not-found', `Dílec ${host} ve skříni není`);
  const [ok, what] = HOSTS[kind];
  if (!ok(b)) fail('invalid', `${FITTING_NAMES[kind]} patří na ${what}, dílec ${b.name} to není`);
}

const PLACE = ['x', 'z', 'count', 'spacing', 'length'] as const;

/** Háčky a lišta zůstanou celé na své desce: míra z panelu nebo od AI je nesmí poslat do vzduchu. */
export function checkRow(c: Cabinet, f: CabinetFitting, given: Partial<Record<string, unknown>>): void {
  if (f.kind !== 'hook' && f.kind !== 'hangerRail') return;
  if (!PLACE.some((k) => typeof given[k] === 'number')) return;
  const host = c.boards.find((b) => b.id === f.host);
  const boxes = fittingBoxes(c, f).flat();
  if (!host || !boxes.length) return;
  const [k, row, axis] = [boardBox(host), itemBox(boxes), alongAxis(host)];
  const len = axis === 'x' ? 'dx' : 'dy';
  const out = (lo: number, size: number, from: number, room: number) =>
    lo < from - 1 || lo + size > from + room + 1;
  if (out(row[axis], row[len], k[axis], k[len]) || out(row.z, row.dz, k.z, k.dz))
    fail(
      'invalid',
      `${FITTING_NAMES[f.kind]} by vyšel mimo dílec ${host.name} (${Math.round(k[len])} × ${Math.round(k.dz)} mm)`,
    );
}
