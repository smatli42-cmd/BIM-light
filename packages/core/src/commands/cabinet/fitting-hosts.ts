// Na jaký dílec které kování patří (nábytek E4b, STAV-calouneni 2).
import { FITTING_NAMES, type FittingKind } from '../../cabinet/fittings.ts';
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
