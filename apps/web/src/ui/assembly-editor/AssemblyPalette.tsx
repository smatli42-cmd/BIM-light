// Paleta editoru sestavy podle schválené makety A5d (Rozhodl Code A5d-2): Výběr, skupina Sestava (Přidat kus,
// Společný díl ▸ s druhy dílů) a Kóty. Dílce kusů se upravují v editoru kusu (dvojklik), proto tu nejsou.
// Akce jsou tytéž jako tlačítka panelu (assembly.addSharedPart, režim Přidat kus); vzhled má GroupPalette.
import {
  assemblyPickIds,
  SHARED_PART_KINDS,
  SHARED_PART_NAMES,
  type FurnitureAssembly,
} from '@bim-light/core';
import { addingTo, startAdding, stopAdding } from '../../session/assembly-add.ts';
import { setAssemblyPick } from '../../session/assembly-editor.ts';
import type { Session } from '../../session/session.ts';
import { GroupPalette, type PalEntry } from '../palette/GroupPalette.tsx';
import type { PalGroup } from '../palette/pal-model.ts';
import { useSession } from '../use-session.ts';

const kindId = (k: string) => `asm-shared-${k}`;

const GROUPS: readonly PalGroup[] = [
  {
    id: 'sestava',
    name: 'Sestava',
    tools: [
      { id: 'asm-add-piece', label: 'Přidat kus' },
      {
        id: 'asm-shared',
        label: 'Společný díl',
        menu: SHARED_PART_KINDS.map((k) => ({ id: kindId(k), label: SHARED_PART_NAMES[k] })),
      },
    ],
  },
  { id: 'koty', name: 'Kóty', tools: [{ id: 'asm-dim', label: 'Kóta' }] },
];

function tools(s: Session, a: FurnitureAssembly): Map<string, PalEntry> {
  const adding = addingTo(s) === a.id;
  const add = (kind: (typeof SHARED_PART_KINDS)[number]) => {
    const before = new Set(assemblyPickIds(s.model, a));
    if (!s.run('assembly.addSharedPart', { assemblyId: a.id, kind }).ok) return;
    const now = s.model.furnitureAssemblies[a.id];
    const made = now && assemblyPickIds(s.model, now).find((id) => !before.has(id));
    if (made) setAssemblyPick(s, a.id, made);
  };
  return new Map<string, PalEntry>([
    [
      'asm-select',
      {
        icon: 'select',
        key: 'Esc',
        hint: 'Klik vybere kus nebo společný díl, dvojklik kus otevře',
        pressed: !adding,
        run: () => (stopAdding(s), setAssemblyPick(s, a.id, null)),
      },
    ],
    [
      'asm-add-piece',
      {
        icon: 'addPiece',
        hint: 'Klikej v půdorysu nebo ve 3D na atypy, které přidat; Esc ukončí',
        pressed: adding,
        run: () => (adding ? stopAdding(s) : startAdding(s, a.id)),
      },
    ],
    ['asm-shared', { icon: 'sharedPart', hint: 'Díl přes víc kusů: sokl, krycí deska, bok…', run: () => {} }],
    ...SHARED_PART_KINDS.map((k): [string, PalEntry] => [
      kindId(k),
      { icon: 'sharedPart', run: () => add(k) },
    ]),
    [
      'asm-dim',
      {
        icon: 'dimension',
        disabled: true,
        hint: 'Kóty sestavy jsou zatím automatické (celková délka, šířky kusů, výšky); vlastní kóta v další etapě',
        run: () => {},
      },
    ],
  ]);
}

export function AssemblyPalette({ s, a }: { s: Session; a: FurnitureAssembly }) {
  useSession(s);
  return (
    <GroupPalette
      label="Nástroje sestavy"
      testid="asm-palette"
      select={{ id: 'asm-select', label: 'Výběr' }}
      groups={GROUPS}
      tools={tools(s, a)}
    />
  );
}
