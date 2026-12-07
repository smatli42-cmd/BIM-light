// Výškové kóty v záhlaví okna řezu (Revit: typ Spot Elevation – plný symbol; Archicad: nastavení výškové
// kóty): přepínač stylu „Plné praporky“ (style.setLevelMarkFill – všechny praporky plné jako Ardit, jinak
// ČSN 01 3420: relativní prázdné) a rozbalovač Okótovat… – kóty terénu a otvorů (levelDim.terrain,
// levelDim.openings). Každá volba je jeden příkaz jádra; Ctrl+Z ho vrátí.
import { styleOfView, type Section } from '@bim-light/core';
import type { Session } from '../../session/session.ts';

/** Zavřený rozbalovač ukazuje jen „Okótovat…“ – úzký, aby v záhlaví zůstalo místo pro výběr řezu. */
const ADD_WIDTH = { width: '7.5em' };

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
      <select
        data-testid={`section-level-add${suffix}`}
        value=""
        style={ADD_WIDTH}
        title={
          'Okótovat výškově: terén = UT nad a RT pod čarou u rohů s kótou terénu v půdorysu; otvory = parapet ' +
          'a nadpraží oken a dveří viditelných v řezu'
        }
        onChange={(e) => {
          const v = e.currentTarget.value;
          e.currentTarget.value = '';
          // Názvy příkazů vypsané (hlídač tools/ui-commands.test.mjs je hledá v kódu).
          if (v === 'terrain') s.run('levelDim.terrain', { sectionId: sec.id });
          if (v === 'openings') s.run('levelDim.openings', { sectionId: sec.id });
        }}
      >
        <option value="">Okótovat…</option>
        <option value="terrain">Terén (RT / UT)</option>
        <option value="openings">Parapety a nadpraží</option>
      </select>
    </>
  );
}
