// Dlaždice prvků krovu s obrázkem (maketa panelu trámů): výběr prvku nového trámu, nabídka Prvek vybraného
// trámu a souhrn výběru více trámů (s počty; klik zúží výběr na ten prvek).
import { BEAM_ROLES, type BeamRole } from '@bim-light/core';
import { Popover } from '../kit/Popover.tsx';
import { memberThumb } from './picture.ts';
import { SHORT_NAMES } from './texts.ts';
import { svgHtml } from '../kit/svg-html.ts';

export function Thumb({ role, w, h }: { role: BeamRole; w: number; h: number }) {
  return <span class="bmp-thumb" dangerouslySetInnerHTML={svgHtml(memberThumb(role, w, h))} />;
}

export function RoleGrid(p: {
  testid: string;
  /** Vybraný prvek; null = žádný. */
  value: BeamRole | null;
  /** Souhrn: jen tyto prvky s počty. */
  counts?: ReadonlyMap<BeamRole, number>;
  onPick: (r: BeamRole) => void;
}) {
  const roles = p.counts ? BEAM_ROLES.filter((r) => p.counts?.has(r)) : BEAM_ROLES;
  return (
    <div class="bmp-roles" data-testid={p.testid}>
      {roles.map((r) => (
        <button
          key={r}
          type="button"
          class="bmp-role"
          aria-pressed={p.counts ? undefined : r === p.value}
          data-testid={`${p.testid}-${r}`}
          title={p.counts ? `Nechat vybrané jen: ${SHORT_NAMES[r]}` : undefined}
          onClick={() => p.onPick(r)}
        >
          <Thumb role={r} w={76} h={46} />
          {p.counts && <em>{p.counts.get(r)}</em>}
          <span>{SHORT_NAMES[r]}</span>
        </button>
      ))}
    </div>
  );
}

/** Pole Prvek: název s obrázkem, klik otevře nabídku dvanácti prvků vedle panelu. */
export function RolePick(p: { value: BeamRole | null; onPick: (r: BeamRole) => void }) {
  return (
    <Popover
      class="fp-pick"
      testid="beam-role"
      card
      beside=".fp-aside"
      panelClass="bmp-menu"
      button={
        <>
          {p.value && <Thumb role={p.value} w={34} h={25} />}
          <span>{p.value ? SHORT_NAMES[p.value] : '— různé —'}</span>
        </>
      }
    >
      {(close) => (
        <>
          <h5>Prvek krovu</h5>
          <RoleGrid testid="beam-role-menu" value={p.value} onPick={(r) => (close(), p.onPick(r))} />
        </>
      )}
    </Popover>
  );
}
