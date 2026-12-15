// Spodní lišta okna Editoru 2D (ED2, návrh -2 4.4): přepínače F3 přichytávání, F7 rastr, F8 ortho,
// F10 polární úhly, F11 vodítka (stejné volby obrazovky jako v celém programu) a Skutečná tloušťka čar
// (vypnutá = vlasové čáry, 4.6). Vpravo přiblížení v px/mm.
import { FKEYS } from '../../session/fkeys.ts';
import type { Session } from '../../session/session.ts';
import { setScreen } from '../bottom/groups.tsx';
import type { Editor2DInput } from '../../interaction/editor2d/host.ts';

export function StatusBar({ s, h }: { s: Session; h: Editor2DInput | null }) {
  const zoom = h ? h.v.s : 0;
  return (
    <div class="ed2-status" data-testid="editor2d-status">
      {FKEYS.map((d) => (
        <button
          key={d.key}
          class={d.on(s) ? 'on' : ''}
          aria-pressed={d.on(s)}
          data-testid={`editor2d-${d.key}`}
          title={`${d.label} (${d.key})`}
          onClick={() => (d.toggle(s), s.changed())}
        >
          {d.label} <span class="muted">{d.key}</span>
        </button>
      ))}
      <button
        class={s.screen.trueWeight ? 'on' : ''}
        aria-pressed={s.screen.trueWeight}
        data-testid="editor2d-true-weight"
        title="Skutečná tloušťka čar (vypnuto = vlasové čáry)"
        onClick={() => setScreen(s, { trueWeight: !s.screen.trueWeight })}
      >
        Skutečná tloušťka
      </button>
      <span class="muted ed2-zoom" data-testid="editor2d-zoom">
        {zoom >= 1 ? zoom.toFixed(1) : zoom.toFixed(3)} px/mm
      </span>
    </div>
  );
}
