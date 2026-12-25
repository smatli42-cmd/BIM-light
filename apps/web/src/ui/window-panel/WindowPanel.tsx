// Info panel okna, dveří a střešního okna (docs/maketa-editor-typu.md, pravidlo 7): nástroj,
// nebo vybrané kusy. U smíšeného výběru s jinými prvky a u celé skupiny zůstává společný info box.
import { setFieldHint } from '../../session/field-hint.ts';
import type { Session } from '../../session/session.ts';
import type { FieldHint } from '../field-picture/active-field.ts';
import { FieldScope, useDrafts } from '../field-picture/FieldScope.tsx';
import { HELP } from '../type-editor/window-types/help.ts';
import { NewPanel } from './NewPanel.tsx';
import type { NewKind, Piece } from './pieces.ts';
import { SelectedPanel } from './SelectedPanel.tsx';

const OWN = 'jen u těchto kusů; prázdné pole = podle typu.';

/** Stejné věty jako Editor typů; pole kusu říkají, že typ nemění. */
const PANEL_HELP: Readonly<Record<string, FieldHint>> = {
  ...HELP,
  sill: ['Výška nad podlahou', 'spodní hrana otvoru (parapet) nebo střešního okna; typ se nezmění.'],
  overlap: ['Zateplení přes rám na stranách', OWN],
  overlaptop: ['Zateplení přes rám nahoře', OWN],
  'overlap insreveal': ['Zateplení v ostění na stranách', OWN],
  'overlaptop insrevealtop': ['Zateplení v ostění nahoře', OWN],
  op: [
    'Otevírání tohoto kusu',
    'levé nebo pravé při pohledu zevnitř; obrátit = otevírat na druhou stranu stěny.',
  ],
};

/**
 * Zapsaná hodnota (Enter v poli, volba z nabídky) vrátí klávesy výkresu: mezerník hned zrcadlí a Ctrl+Z vrací krok
 * modelu. Až po překreslení, aby pole nezapsalo tutéž hodnotu podruhé.
 */
const release = (el: EventTarget | null) => {
  if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement) setTimeout(() => el.blur());
};

export function WindowPanel({ s, mode }: { s: Session; mode: NewKind | Piece[] }) {
  const [drafts, setDraft] = useDrafts();
  return (
    <aside
      class="infobox panel fp-aside wnp"
      data-testid="infobox"
      onKeyDown={(e) => e.key === 'Enter' && release(e.target)}
      onChange={(e) => release(e.target)}
    >
      <FieldScope help={PANEL_HELP} setDraft={setDraft} onHint={(h) => setFieldHint(s, h)}>
        {typeof mode === 'string' ? (
          <NewPanel key={mode} s={s} kind={mode} drafts={drafts} />
        ) : (
          <SelectedPanel key={mode.map((p) => p.id).join()} s={s} list={mode} drafts={drafts} />
        )}
      </FieldScope>
    </aside>
  );
}
