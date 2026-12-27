// Úzká paleta sestavy (maketa PAL.sestava): nejčastější funkce se stejným obrázkem i chováním jako v panelu a skupina
// Společné díly.
import type { FurnitureAssembly } from '@bim-light/core';
import { asmMenuOf, openAsmPage } from '../../../session/assembly-menu.ts';
import type { Session } from '../../../session/session.ts';
import { useSession } from '../../use-session.ts';
import { Pic } from '../Pic.tsx';
import { ASM_FN, ASM_GROUPS, ASM_SHORTCUTS } from './catalog.ts';
import { asmPic } from './parts.tsx';
import { ASM_TARGETS, runFn } from './targets.ts';
import '../../../styles/cabinet-menu.css';

export function AsmPalette({ s, a }: { s: Session; a: FurnitureAssembly }) {
  useSession(s);
  const x = { s, a };
  const items = ASM_SHORTCUTS.map((id) =>
    id === 'spolecne'
      ? {
          ...{ id, name: ASM_GROUPS[id].name, pic: 'spolecne' },
          on: asmMenuOf(s, a).page === id,
          run: () => openAsmPage(s, a, id, 'pridat'),
        }
      : {
          ...{ id, name: ASM_FN[id].name, pic: asmPic(id) },
          on: ASM_TARGETS[id].on?.(x) ?? false,
          run: () => runFn(x, id),
        },
  );
  return (
    <nav class="cm-pal" aria-label="Zkratky sestavy" data-testid="asm-palette">
      {items.map(({ id, name, pic, on, run }) => (
        <button
          key={id}
          type="button"
          class="cp-b"
          data-testid={`cm-pal-${id}`}
          title={name}
          aria-label={name}
          aria-pressed={on}
          onClick={run}
        >
          <Pic name={pic} />
        </button>
      ))}
    </nav>
  );
}
