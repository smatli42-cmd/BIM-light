// Sekce Typ info panelu: hodnoty typu jen ke čtení a cesta k jejich změně (docs/maketa-editor-typu.md, pravidlo 7).
// Souhrny jsou z týchž sekcí jako Editor typů, takže se nemůžou rozejít.
import type { WindowType } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Btn } from '../field-picture/parts.tsx';
import { Icon } from '../icons/Icon.tsx';
import { openTypeEditor } from '../type-editor/TypeEditorDialog.tsx';
import { gridText } from '../type-editor/window-types/summary.ts';
import { windowSections } from '../type-editor/window-types/WindowShell.tsx';
import type { PanelSection } from './parts.tsx';
import { instanceCount, piecesText } from './pieces.ts';

/** Kratší názvy sekcí do úzkého sloupce. */
const SHORT: Readonly<Record<string, string>> = {
  'Rozměry a tvar': 'Rozměry',
  'Členění a otevírání': 'Členění',
  'Zárubeň, křídlo a práh': 'Zárubeň a práh',
  'Osazení a ostění': 'Osazení',
  'Parapety a zábradlí': 'Parapety',
  'Montáž ve střeše': 'Montáž',
  'Ostění a obložení': 'Ostění',
};

function TypeSummary({ s, t }: { s: Session; t: WindowType }) {
  const none = { s, t, set: () => undefined, typed: () => undefined, dim: null };
  return (
    <div class="wnp-sum" data-testid="window-type-summary">
      {windowSections(none, null)
        .filter((x) => x.id !== 'props')
        .map((x) => (
          <div key={x.id} class="wnp-kv" data-v={x.view}>
            <span>{SHORT[x.title] ?? x.title}</span>
            <b>{x.sum.split(' · ').slice(0, 2).join(' · ')}</b>
          </div>
        ))}
    </div>
  );
}

export function typeSection(
  s: Session,
  t: WindowType,
  copy: { readonly label: string; readonly run: () => void },
  isNew = false,
): PanelSection {
  const n = instanceCount(s.model, t.id);
  const real = !!s.model.windowTypes[t.id];
  const sum = isNew
    ? real
      ? 'výchozí pro nové kusy'
      : 'do projektu se zkopíruje prvním vložením'
    : `${piecesText(n)} · ${gridText(t.grid).split(':')[0]}`;
  return {
    id: 'type',
    icon: 'window-types',
    title: real ? `Typ ${t.mark}` : 'Typ ze šablony',
    sum,
    body: (
      <>
        <TypeSummary s={s} t={t} />
        {real && (
          <>
            <div class="fp-buttons">
              <Btn testid="window-open-types" kind="main" onClick={() => openTypeEditor(s, t.id)}>
                <Icon name="pen" size={15} /> Upravit typ…
              </Btn>
              <Btn testid="window-type-copy" onClick={copy.run}>
                <Icon name="copy" size={15} /> {copy.label}
              </Btn>
            </div>
            <p class="fp-note">
              Pole typu se mění v Editoru typů{n > 1 ? ` – úprava změní všech ${piecesText(n)}` : ''}.
            </p>
          </>
        )}
      </>
    ),
  };
}
