// Úzká paleta nábytku (maketa 1.7): zkratky deseti nejčastějších funkcí, stejný obrázek i chování jako v panelu.
import type { Cabinet } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { useSession } from '../use-session.ts';
import { menuKind, SHORTCUTS } from './catalog.ts';
import { lastStepOf } from '../../session/cabinet-step.ts';
import { picOf } from './parts.tsx';
import { Less, plainName, stepTitle } from './step-tile.tsx';
import { Pic } from './Pic.tsx';
import { lessKey, press, TARGETS, usable } from './targets.ts';
import '../../styles/cabinet-menu.css';

export function ShortcutPalette({ s, c }: { s: Session; c: Cabinet }) {
  useSession(s);
  const x = { s, c };
  const last = lastStepOf(c)?.fn;
  return (
    <nav class="cm-pal" aria-label="Zkratky nábytku" data-testid="cab-palette">
      {SHORTCUTS[menuKind(c)].map((id) => {
        const name = plainName(id);
        const button = (
          <button
            key={id}
            type="button"
            class="cp-b"
            data-testid={`cm-pal-${id}`}
            title={stepTitle(id) ?? name}
            aria-label={name}
            aria-pressed={TARGETS[id]?.on?.(x) ?? false}
            disabled={!usable(x, id)}
            onClick={(e) => press(x, id, lessKey(e))}
          >
            <Pic name={picOf(id)} />
          </button>
        );
        // Počet s − jen u ikony, kterou se právě skládá, ať je paleta čitelná.
        return (
          <div key={id} class="cm-tw">
            {button}
            {last === id && <Less x={x} id={id} at="cm-pal" />}
          </div>
        );
      })}
    </nav>
  );
}
