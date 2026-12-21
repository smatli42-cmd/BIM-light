// Pracovní deska u vybraných skříní (E4e): skříňka, která už desku má, nabídne její výběr. Novou desku
// v projektu nezakládá – deska patří nábytkové sestavě a zakládá se v editoru nábytku (pokyn uživatele
// 2026-12-21, navrh-skupina-sestava Rozhodl Code 9); místo tlačítka je nápověda, kudy tam.
import type { Cabinet } from '@bim-light/core';
import type { Session } from '../../session/session.ts';

export function WorktopButton({ s, cabinets }: { s: Session; cabinets: readonly Cabinet[] }) {
  if (!cabinets.length) return null;
  const ids = new Set(cabinets.map((c) => c.id));
  const have = Object.values(s.model.worktops).find((w) => w.cabinetIds.some((id) => ids.has(id)));
  if (have)
    return (
      <button
        data-testid="worktop-select"
        title="Vybrat pracovní desku, která leží na vybrané skříni"
        onClick={() => s.selection.only('worktopIds', [have.id])}
      >
        Pracovní deska {have.mark}
      </button>
    );
  return (
    <p class="hint" data-testid="worktop-in-editor">
      Pracovní deska se zakládá v editoru nábytku: Seskupit (nábytková sestava) › Upravit v editoru › Pracovní
      desky.
    </p>
  );
}
