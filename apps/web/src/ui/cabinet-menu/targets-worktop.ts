// Pracovní deska a věci na ni z editoru jedné skříňky (maketa: Vestavby › Pracovní deska a na ni). Deska patří sestavě:
// jediné skříňce ji program založí sám, jedním krokem Zpět, a pokračuje se v editoru sestavy.
import { assemblyOfMember, type Cabinet } from '@bim-light/core';
import { openAssemblyEditor, setAssemblyPick } from '../../session/assembly-editor.ts';
import type { Session } from '../../session/session.ts';
import type { AsmFn } from './assembly/catalog.ts';
import { runFn } from './assembly/targets.ts';
import type { Target, Targets } from './targets.ts';

const topOver = (s: Session, c: Cabinet) =>
  Object.values(s.model.worktops).find((w) => w.cabinetIds.includes(c.id));

/** Editor sestavy téhle skříňky s vybraným kusem nebo deskou. */
function openWith(s: Session, c: Cabinet, pick: string) {
  const a = assemblyOfMember(s.model, c.id);
  if (!a) return null;
  openAssemblyEditor(s, a.id);
  setAssemblyPick(s, a.id, pick);
  return a;
}

function layTop(s: Session, c: Cabinet) {
  const own = topOver(s, c);
  const r = own ? null : s.run('worktop.create', { cabinetIds: [c.id], assembly: true });
  // Deska starší nebo od AI může ležet na skříňkách bez sestavy: panel desky žije v ní.
  if (own && !assemblyOfMember(s.model, c.id)) s.run('assembly.create', { memberIds: own.cabinetIds });
  const id = own?.id ?? (r?.ok ? r.created[0] : undefined);
  if (id) openWith(s, c, id);
}

/** Věc na desku: bez desky řekne, co chybí; s deskou pokračuje v editoru sestavy s věcí v ruce. */
const onTop = (id: Extract<AsmFn, 'varna' | 'drez' | 'umyvadlo' | 'digestor'>): Target => ({
  can: ({ c }) => !!c.corpus,
  run: ({ s, c }) => {
    if (!topOver(s, c)) return s.toast('Nejdřív dejte na skříňku pracovní desku – dlaždice vedle.', 'bad');
    if (!assemblyOfMember(s.model, c.id)) layTop(s, c);
    const a = openWith(s, c, c.id);
    if (a) runFn({ s, a }, id);
  },
});

export const WORKTOP_TARGETS: Targets = {
  pracDeska: {
    can: ({ c }) => !!c.corpus,
    on: ({ s, c }) => !!topOver(s, c),
    run: ({ s, c }) => layTop(s, c),
  },
  varna: onTop('varna'),
  drez: onTop('drez'),
  umyvadlo: onTop('umyvadlo'),
  digestor: onTop('digestor'),
};
