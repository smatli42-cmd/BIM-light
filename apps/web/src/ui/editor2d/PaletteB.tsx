// Paleta okna Editoru 2D podle schválené makety (revize rozhraní R3, sada d2; přepínač rozhrani-paleta):
// stejná komponenta jako hlavní paleta – Výběr, Kreslit (rodiny Kreslit 2D), Popsat (Kóta, Text, Bod vložení).
// Úpravy 2D jsou v maketě v liště B (Upravit 2D ▾); dokud Editor 2D nemá lištu B (R7), zůstávají ve skupině
// Upravit (Rozhodl Code R3). Akce a zvýraznění jsou z dosavadní palety (palette.ts, testid editor2d-tool-<id>).
import type { Editor2DInput } from '../../interaction/editor2d/host.ts';
import { runTarget } from '../../interaction/editor2d/keys.ts';
import type { Session } from '../../session/session.ts';
import { GroupPalette, type PalEntry } from '../palette/GroupPalette.tsx';
import { DRAW_FAMILIES } from '../palette/main-sets.ts';
import type { PalGroup, PalTool } from '../palette/pal-model.ts';
import { EDITOR_PALETTE, type PaletteItem } from './palette.ts';
import { isOn } from './palette-on.ts';

const ID = (id: string) => `editor2d-tool-${id}`;
const t = (id: string, label: string): PalTool => ({ id: ID(id), label });
const fam = (id: string, label: string, family: readonly PalTool[]): PalTool => ({
  id,
  label,
  family,
  arm: true,
});

/** Nástroj z hlavní sady (`tool-<nástroj>`) pod klíčem palety Editoru 2D. */
const own = (x: PalTool): PalTool =>
  x.family ? { ...x, family: x.family.map(own) } : { id: ID(x.tool ?? x.id), label: x.label };

const ITEMS = EDITOR_PALETTE.flatMap((g) => g.items);

export const D2_SELECT = t('select', 'Výběr');

export const D2_GROUPS: readonly PalGroup[] = [
  { id: 'draw', name: 'Kreslit', tools: DRAW_FAMILIES.map(own) },
  {
    id: 'note',
    name: 'Popsat',
    tools: [
      fam('dim', 'Kóta', [
        t('dim', 'Kóta'),
        t('draftDimAligned', 'Zarovnaná'),
        t('draftDimRadius', 'Poloměr'),
        t('draftDimDiameter', 'Průměr'),
        t('draftDimAngle', 'Úhel'),
        t('draftDimArc', 'Délka oblouku'),
        t('draftDimValue', 'Přepsat hodnotu'),
      ]),
      fam('text', 'Text', [t('draftText', 'Text'), t('draftLabel', 'Popiska')]),
      t('base', 'Bod vložení'),
    ],
  },
  {
    id: 'edit',
    name: 'Upravit',
    tools: (EDITOR_PALETTE.find((g) => g.id === 'edit')?.items ?? []).map((it) => t(it.id, it.target.label)),
  },
];

export function PaletteB({ s, h }: { s: Session; h: Editor2DInput | null }) {
  const go = (it: PaletteItem) => {
    if (!h) return;
    h.line.remember(it.target);
    runTarget(h, it.target);
    s.changed();
  };
  const tools = new Map<string, PalEntry>(
    ITEMS.map((it) => [
      ID(it.id),
      { icon: it.icon, hint: it.title, pressed: isOn(s, h, it), run: () => go(it) },
    ]),
  );
  return (
    <GroupPalette
      label="Nástroje Editoru 2D"
      testid="editor2d-palette"
      select={D2_SELECT}
      groups={D2_GROUPS}
      tools={tools}
    />
  );
}
