// Knihovna skříní v dialogu Nová skříň (připomínka uživatele 2026-12-11 – 2): seznam typů skříní projektu;
// Vložit = cabinetType.place v počátku aktivního podlaží a otevřený editor, × = smazat typ z knihovny.
import { useSession } from '../use-session.ts';
import type { Session } from '../../session/session.ts';
import { openCabinetEditor } from '../../session/section-windows.ts';
import { IconButton } from '../icons/Icon.tsx';

export function CabinetLibrary({ s, onDone }: { s: Session; onDone: () => void }) {
  useSession(s);
  const types = Object.values(s.model.cabinetTypes ?? {});
  const place = (typeId: string) => {
    const r = s.run('cabinetType.place', {
      typeId,
      storeyId: s.storeyId,
      point: { x: 0, y: 0 },
      status: s.options.newStatus,
    });
    if (!r.ok || !r.created[0]) return;
    onDone();
    openCabinetEditor(s, r.created[0]);
  };
  return (
    <section class="cabinet-library" data-testid="cabinet-library">
      <strong>Z knihovny skříní</strong>
      {!types.length && (
        <p class="muted">Knihovna je prázdná – skříň uložíš v editoru tlačítkem Uložit do knihovny.</p>
      )}
      <ul>
        {types.map((t) => {
          const k = t.body.corpus;
          return (
            <li key={t.id} data-testid="cabinet-type">
              <span>
                {t.name}
                {k && (
                  <span class="muted">
                    {' '}
                    · {k.width} × {k.height} × {k.depth}
                  </span>
                )}
              </span>
              <button data-testid="cabinet-type-place" onClick={() => place(t.id)}>
                Vložit
              </button>
              <IconButton
                icon="close"
                label="Smazat z knihovny skříní"
                onClick={() => s.run('cabinetType.delete', { typeId: t.id })}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
