// Tlačítko „Pracovní deska“ u vybraných skříní (E4e, za přepínačem e4e): založí desku přes vybrané skříňky
// (worktop.create) a vybere ji; skříňka, která už desku má, nabídne její výběr.
import type { Cabinet } from '@bim-light/core';
import { flag } from '../../flags.ts';
import type { Session } from '../../session/session.ts';

export function WorktopButton({ s, cabinets }: { s: Session; cabinets: readonly Cabinet[] }) {
  if (!flag('e4e') || !cabinets.length) return null;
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
  const create = () => {
    const r = s.run('worktop.create', { cabinetIds: cabinets.map((c) => c.id) });
    const id = r.ok ? r.created[0] : undefined;
    if (id) s.selection.only('worktopIds', [id]);
  };
  return (
    <button
      data-testid="worktop-create"
      title="Jedna pracovní deska přes vybrané skříňky (obrys a výška ze skříněk, přesah vpředu 20 mm, 38 mm)"
      onClick={create}
    >
      Pracovní deska
    </button>
  );
}
