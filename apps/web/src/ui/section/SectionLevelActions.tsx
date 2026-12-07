// Výškové kóty v záhlaví okna řezu (Revit: typ Spot Elevation – plný symbol; Archicad: nastavení výškové
// kóty): přepínač stylu „Plné praporky“ (style.setLevelMarkFill – všechny praporky plné jako Ardit, jinak
// ČSN 01 3420: relativní prázdné) a hromadné vložení kót terénu a otvorů (levelDim.terrain, levelDim.openings).
// Každé tlačítko je jeden příkaz jádra; Ctrl+Z ho vrátí.
import { styleOfView, type Section } from '@bim-light/core';
import type { Session } from '../../session/session.ts';

export function SectionLevelActions({ s, sec, suffix }: { s: Session; sec: Section; suffix: string }) {
  const style = styleOfView(s.model.display, sec);
  const filled = style.levelMarkFilled === true;
  return (
    <>
      <button
        class={filled ? 'active' : ''}
        data-testid={`section-level-filled${suffix}`}
        aria-pressed={filled}
        title={
          `Plné praporky výškových kót ve stylu ${style.name} (vzor Arditu); vypnuto = ČSN 01 3420: ` +
          'relativní kóta prázdná, absolutní a terén plné. Platí pro všechny řezy se stylem.'
        }
        onClick={() => s.run('style.setLevelMarkFill', { styleId: style.id, filled: !filled })}
      >
        Plné praporky
      </button>
      <button
        data-testid={`section-level-terrain${suffix}`}
        title="Výškové kóty terénu (UT nad, RT pod čarou) u rohů s kótou terénu v půdorysu, které jsou v řezu vidět"
        onClick={() => s.run('levelDim.terrain', { sectionId: sec.id })}
      >
        Kóty terénu
      </button>
      <button
        data-testid={`section-level-openings${suffix}`}
        title="Výškové kóty parapetu a nadpraží všech oken a dveří viditelných v řezu"
        onClick={() => s.run('levelDim.openings', { sectionId: sec.id })}
      >
        Kóty otvorů
      </button>
    </>
  );
}
