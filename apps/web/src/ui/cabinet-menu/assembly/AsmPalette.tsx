// Úzká paleta sestavy (maketa PAL.sestava): šest nejčastějších funkcí se stejným obrázkem i chováním jako v panelu.
import type { FurnitureAssembly } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import { useSession } from '../../use-session.ts';
import { Pic } from '../Pic.tsx';
import { ASM_FN, ASM_SHORTCUTS } from './catalog.ts';
import { asmPic } from './parts.tsx';
import { ASM_TARGETS, runFn } from './targets.ts';
import '../../../styles/cabinet-menu.css';

export function AsmPalette({ s, a }: { s: Session; a: FurnitureAssembly }) {
  useSession(s);
  const x = { s, a };
  return (
    <nav class="cm-pal" aria-label="Zkratky sestavy" data-testid="asm-palette">
      {ASM_SHORTCUTS.map((id) => (
        <button
          key={id}
          type="button"
          class="cp-b"
          data-testid={`cm-pal-${id}`}
          title={ASM_FN[id].name}
          aria-label={ASM_FN[id].name}
          aria-pressed={ASM_TARGETS[id].on?.(x) ?? false}
          onClick={() => runFn(x, id)}
        >
          <Pic name={asmPic(id)} />
        </button>
      ))}
    </nav>
  );
}
