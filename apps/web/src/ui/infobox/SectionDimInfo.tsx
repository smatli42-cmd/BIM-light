// Vybraná délková kóta v řezu a pohledu: hodnota z modelu a odkaz Kótovací styl… (Revit: Upravit typ) – otevře
// Nastavení kót stylu toho pohledu (připomínka uživatele 2026-12-12: „neprisel jsem na to kde se meni kotovaci
// styl u kot nabytku“). Platí pro všechny kóty v řezu, i ke dílcům skříně.
import { formatLength, sectionDimValue, type SectionDimension } from '@bim-light/core';
import { openDimensionSettings } from '../../session/dimension-settings-dialog.ts';
import { centerSectionDims } from '../../interaction/section/dim-menu.ts';
import type { Session } from '../../session/session.ts';
import { Section } from './Section.tsx';
import { slovo } from '../../session/sada-okna.ts';

export function SectionDimsInfo({ s, dims }: { s: Session; dims: readonly SectionDimension[] }) {
  const d = dims[0];
  const sec = d ? s.model.sections[d.sectionId] : undefined;
  if (!d || !sec) return null;
  const value = dims.length === 1 ? sectionDimValue(s.model, sec, d) : null;
  const center = centerSectionDims(
    s,
    dims.map((x) => x.id),
  );
  return (
    <Section title={dims.length > 1 ? `Kóty v řezu (${dims.length})` : 'Kóta v řezu'}>
      {value !== null && <div data-testid="section-dim-value">Hodnota: {formatLength(value)} mm</div>}
      <button
        data-testid="section-dim-style"
        title={slovo(
          'Barva, typ čáry, pera, značka a písmo kót stylu tohoto pohledu',
          'Barva, typ čáry, pera, značka a písmo kót v sadě tohoto pohledu',
        )}
        onClick={() => openDimensionSettings(s, sec.id)}
      >
        Kótovací styl…
      </button>
      {center && (
        <button data-testid="section-dim-center" onClick={center}>
          Číslo kóty doprostřed
        </button>
      )}
    </Section>
  );
}
