// Nástroje členění nad náhledem (docs/maketa-editor-typu.md, pravidlo 5): Výběr, Sloupek, Štulp, Příčka; při
// otevřené sekci stojí místo přepínače Zevnitř / Zvenku, v úzkém náhledu jen ikony.
import { Icon } from '../../../icons/Icon.tsx';
import type { IconName } from '../../../icons/paths.ts';
import type { GridEdit, GridTool } from './state.ts';

const TOOLS: readonly (readonly [GridTool, string, IconName, string])[] = [
  ['select', 'Výběr', 'select', 'Klik na pole ho vybere, sloupek a příčku přetáhneš'],
  ['cols', 'Sloupek', 'organizer', 'Klik do pole ho rozdělí svislým sloupkem'],
  ['stulp', 'Štulp', 'stulp', 'Klik do pole ho rozdělí na dvě křídla bez sloupku'],
  ['rows', 'Příčka', 'place-under', 'Klik do pole ho rozdělí vodorovnou příčkou'],
];

export const GRID_HINT = [
  'Členění',
  'klikni na pole a vyber otevírání; nástrojem Sloupek, Štulp nebo Příčka pole rozděl. Sloupek jde táhnout myší.',
] as const;

export function GridTools({ g }: { g: GridEdit }) {
  return (
    <>
      {TOOLS.map(([id, label, icon, title]) => (
        <button
          key={id}
          type="button"
          class="ts-tool"
          aria-pressed={g.tool === id}
          aria-label={label}
          title={title}
          data-testid={`grid-tool-${id}`}
          onClick={(e) => {
            g.setTool(id);
            // Fokus zpátky oknu: číslice a Esc patří nástroji, ne tlačítku.
            e.currentTarget.blur();
          }}
        >
          <Icon name={icon} size={15} />
          <span>{label}</span>
        </button>
      ))}
    </>
  );
}
