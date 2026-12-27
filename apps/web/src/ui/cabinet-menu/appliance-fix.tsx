// Hlášky vestavěných spotřebičů s tlačítkem opravy (navrh-linka-spotrebice 4, příklady 4–8): Nastavit 600, Prohloubit
// linku, Přidat krycí bok, Přidat krycí záda a Vrátit skříňku. Vše jsou příkazy, které má i AI.
import { allApplianceFacts, type ApplianceFix, type Cabinet } from '@bim-light/core';
import { useEffect, useRef } from 'preact/hooks';
import { applyFix, kitchenFit, refusalOf } from '../../session/appliance-fit.ts';
import { placeInSlot } from '../../session/assembly-tool.ts';
import type { Session } from '../../session/session.ts';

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

export function ApplianceFixes({ s, c }: { s: Session; c: Cabinet }) {
  const lines = kitchenFit() ? linesOf(s, c) : [];
  const at = useRef<HTMLDivElement>(null);
  const said = lines.map((l) => l.key + l.message).join('|');
  // Hláška je nahoře nad dlaždicemi: po kliknutí dole v panelu se k ní stránka posune.
  useEffect(() => at.current?.scrollIntoView?.({ block: 'nearest' }), [said]);
  if (!lines.length) return null;
  return (
    <div ref={at} class="cm-oprava" data-testid="appliance-fixes">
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
