// Hlášky vestavěných spotřebičů s tlačítkem opravy (navrh-linka-spotrebice 4, příklady 4–8): Nastavit 600, Prohloubit
// linku, Přidat krycí bok, Přidat krycí záda a Vrátit skříňku. Vše jsou příkazy, které má i AI.
import {
  allApplianceFacts,
  orderedMembers,
  shownName,
  type ApplianceFix,
  type Cabinet,
} from '@bim-light/core';
import { applyFix, kitchenFit, refusalOf } from '../../session/appliance-fit.ts';
import { placeInSlot } from '../../session/assembly-tool.ts';
import { assemblyPick, assemblyPicks, setAssemblyPick } from '../../session/assembly-editor.ts';
import { softItem } from '../../session/assembly-soft.ts';
import type { Session } from '../../session/session.ts';
import { markIn } from './assembly/names.ts';
import type { AsmCtx } from './assembly/parts.tsx';

interface Line {
  readonly key: string;
  readonly message: string;
  readonly fix?: ApplianceFix | undefined;
  readonly then?: () => boolean;
}

function linesOf(s: Session, c: Cabinet): Line[] {
  const here = allApplianceFacts(s.model).filter((f) => f.cabinetId === c.id);
  const no = refusalOf(s, c.id);
  const empty = c.corpus?.bay && !here.length;
  return [
    ...(no
      ? [{ key: 'refused', message: no.message, fix: no.fix, then: () => placeInSlot(s, c.id, no.template) }]
      : []),
    ...here.flatMap((f) =>
      f.problems.map((p, i) => ({ key: `${f.id}-${i}`, message: `${f.mark}: ${p.message}`, fix: p.fix })),
    ),
    ...(empty
      ? [
          {
            key: 'empty',
            message: 'Místo pro myčku je prázdné',
            fix: {
              label: 'Vrátit skříňku',
              commands: [{ name: 'appliance.restoreCabinet', params: { cabinetId: c.id } }],
            },
          },
        ]
      : []),
  ];
}

/** Pod stránkou panelu na obou záložkách, dokud je kus vybraný: hláška nesmí čekat na otevření Vestaveb. */
export function ApplianceFixes({ s, c }: { s: Session; c: Cabinet }) {
  const lines = kitchenFit() ? linesOf(s, c) : [];
  if (!lines.length) return null;
  return (
    <div class="cm-oprava" data-testid="appliance-fixes">
      {lines.map(({ key, message, fix, then }) => (
        <div key={key}>
          <p class="cab-warn">⚠ {message}</p>
          {fix && (
            <button
              type="button"
              class="cp-b cm-b"
              data-testid={`appliance-fix-${key}`}
              onClick={() => applyFix(s, fix, then)}
            >
              {fix.label}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

/** Editor sestavy: hlášky vybrané skříňky; bez výběru řekne, který kus opravu potřebuje, a klik ho vybere. */
export function AssemblyFixes({ x: { s, a } }: { x: AsmCtx }) {
  const m = s.model;
  const pick = assemblyPick(a.id);
  if (pick || softItem(s, a)) {
    const c = m.cabinets[pick ?? ''];
    return c && assemblyPicks(a.id).length === 1 ? <ApplianceFixes s={s} c={c} /> : null;
  }
  const bad = kitchenFit() ? orderedMembers(m, a).filter((c) => linesOf(s, c).length) : [];
  if (!bad.length) return null;
  return (
    <div class="cm-oprava" data-testid="asm-fix-list">
      {bad.map((c) => (
        <p key={c.id} class="cab-warn">
          ⚠{' '}
          <button
            type="button"
            class="cab-warn-id"
            data-testid={`asm-fix-pick-${markIn(m, a, c)}`}
            onClick={() => setAssemblyPick(s, a.id, c.id)}
          >
            {markIn(m, a, c)} {shownName(m, c)}
          </button>
          : {linesOf(s, c)[0]?.message.replace(/^[^:]+: /, '')}
        </p>
      ))}
    </div>
  );
}

/** Smazání spotřebiče přímo z panelu; po myčce zůstane prázdné místo, které jde vrátit na skříňku. */
export function ApplianceDrop({ s, c }: { s: Session; c: Cabinet }) {
  const here = kitchenFit() ? allApplianceFacts(s.model).filter((f) => f.cabinetId === c.id) : [];
  return (
    <>
      {here.map((f) => (
        <button
          key={f.id}
          type="button"
          class="cp-b cm-b"
          data-testid={`appliance-drop-${f.id}`}
          onClick={() => s.run('item.delete', { itemIds: [f.id] })}
        >
          {`Smazat ${f.mark}`}
        </button>
      ))}
    </>
  );
}
