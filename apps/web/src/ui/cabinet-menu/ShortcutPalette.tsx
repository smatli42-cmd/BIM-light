// Úzká paleta nábytku (maketa 1.7): zkratky deseti nejčastějších funkcí, stejný obrázek i chování jako v panelu.
import type { Cabinet } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { useSession } from '../use-session.ts';
import { menuKind, SHORTCUTS } from './catalog.ts';
import { FN } from './fn-texts.ts';
import { picOf } from './parts.tsx';
import { Pic } from './Pic.tsx';
import { TARGETS, usable } from './targets.ts';
import '../../styles/cabinet-menu.css';

export function ShortcutPalette({ s, c }: { s: Session; c: Cabinet }) {
  useSession(s);
  const x = { s, c };
  return (
    <nav class="cm-pal" aria-label="Zkratky nábytku" data-testid="cab-palette">
      {SHORTCUTS[menuKind(c)].map((id) => {
        const name = FN[id].name.replace(/\u00ad/g, '');
        return (
          <button
            key={id}
            type="button"
            class="cp-b"
            data-testid={`cm-pal-${id}`}
            title={name}
            aria-label={name}
            aria-pressed={TARGETS[id]?.on?.(x) ?? false}
            disabled={!usable(x, id)}
            onClick={() => TARGETS[id]?.run(x)}
          >
            <Pic name={picOf(id)} />
          </button>
        );
      })}
    </nav>
  );
}
