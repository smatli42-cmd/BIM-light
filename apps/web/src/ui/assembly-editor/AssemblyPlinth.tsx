// Druh a výška soklu všech kusů sestavy najednou (navrh-nozky 3.5) a hlášky soklu kusů s opravou („různé
// výšky soklu v řadě“, „nožka před soklem“). Příkaz assembly.setPlinthStyle = jeden krok Zpět.
import { plinthFindings, plinthMembers, type FurnitureAssembly, type PlinthStyle } from '@bim-light/core';
import '../../styles/cabinet-e4.css';
import type { Session } from '../../session/session.ts';
import { Num, Select } from '../cabinet-panel/fields.tsx';
import { PLINTH_ITEMS } from '../cabinet/PlinthStyle.tsx';

/** Hlášky celé řady – stejné u každého kusu. */
const ALL_ROW = new Set(['plinth-heights', 'plinth-locked']);

/** Hlášky kusů bez opakování (různé výšky hlásí každý kus stejně). */
function findingsOf(s: Session, a: FurnitureAssembly) {
  const all = plinthMembers(s.model, a).flatMap((c) =>
    plinthFindings(s.model, c).map((f) => ({ ...f, mark: ALL_ROW.has(f.code) ? '' : `${c.mark}: ` })),
  );
  return all.filter((f, i) => all.findIndex((g) => g.mark + g.message === f.mark + f.message) === i);
}

export function AssemblyPlinth({ s, a }: { s: Session; a: FurnitureAssembly }) {
  const members = plinthMembers(s.model, a);
  const first = members[0]?.corpus;
  if (!first) return null;
  const styles = new Set(members.map((c) => (c.corpus?.plinth ? (c.corpus.plinthStyle ?? 'recessed') : '')));
  const mixed = styles.size > 1 || styles.has('');
  const set = (p: { style?: PlinthStyle; height?: number }) =>
    s.run('assembly.setPlinthStyle', { id: a.id, ...p });
  return (
    <>
      <div class="cp-row2">
        <Select
          label="Sokl všech kusů"
          testid="asm-plinth-style"
          value={mixed ? '' : (first.plinthStyle ?? 'recessed')}
          items={[...(mixed ? [['', 'různý'] as const] : []), ...PLINTH_ITEMS]}
          on={(v) => v && set({ style: v as PlinthStyle })}
        />
        <Num
          label="Výška soklu"
          testid="asm-plinth-height"
          value={first.plinth}
          mixed={new Set(members.map((c) => c.corpus?.plinth)).size > 1}
          on={(height) => set({ height })}
        />
      </div>
      {findingsOf(s, a).map((f, i) => (
        <p key={i} class="cab-warn" data-testid={`asm-plinth-${f.code}`} role="status">
          ⚠ {f.mark}
          {f.message}{' '}
          {f.fix && (
            <button type="button" class="link" onClick={() => f.fix && s.run(f.fix.command, f.fix.params)}>
              Opravit
            </button>
          )}
        </p>
      ))}
    </>
  );
}
