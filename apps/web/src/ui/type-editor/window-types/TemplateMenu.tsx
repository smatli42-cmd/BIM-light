// Nabídka Nový ▾: šablony oken, dveří a střešních oken jako obrázky; klik typ založí a otevře (pravidlo 7).
import { ROOF_WINDOW_TEMPLATES, WINDOW_TEMPLATES, type WindowTemplate } from '@bim-light/core';
import { templateTile } from '../../window-picture/tiles.ts';
import { TileButton } from '../shell/inputs.tsx';

/** Název bez druhu, ten říká nadpis skupiny („Okno pevné“ → „pevné“). */
export const shortName = (name: string): string => {
  const cut = name.replace(/^(Střešní okno|Střešní|Okno|Dveře) /, '');
  return cut || name;
};

const GROUPS: readonly (readonly [string, readonly WindowTemplate[]])[] = [
  ['Okna', WINDOW_TEMPLATES.filter((t) => t.kind === 'window')],
  ['Dveře', WINDOW_TEMPLATES.filter((t) => t.kind === 'door')],
  ['Střešní okna', ROOF_WINDOW_TEMPLATES],
];

export function TemplateMenu({ onPick }: { onPick: (key: string) => void }) {
  return (
    <>
      {GROUPS.map(([title, list]) => (
        <section key={title}>
          <h5>{title}</h5>
          <div class="fp-tiles-grid" style={{ '--cols': 8 }}>
            {list.map((t) => (
              <TileButton
                key={t.key}
                testid={`type-template-${t.key}`}
                label={shortName(t.name)}
                title={`${t.name} – ${t.description}`}
                svg={templateTile(t.key)}
                onClick={() => onPick(t.key)}
              />
            ))}
          </div>
        </section>
      ))}
      <p>Klik založí nový typ ze šablony a rovnou ho otevře. Rozměry a členění se pak mění vpravo.</p>
    </>
  );
}
