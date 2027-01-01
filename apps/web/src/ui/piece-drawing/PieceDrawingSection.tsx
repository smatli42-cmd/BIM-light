// Oddíl Výkres kusu v info boxu vybraného kusu nábytku a zakryté dílce kusu v otevřeném pohledu.
import { assemblyMembers, hiddenPartsShown, type Id } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { activeViewId } from '../../session/temporary.ts';
import { Section } from '../infobox/Section.tsx';
import { PieceDrawingBox } from './PieceDrawingBox.tsx';
import { slovo } from '../../session/sada-okna.ts';

/** Čárkované zakryté dílce jen u tohoto kusu a jen v otevřeném půdorysu, řezu nebo pohledu (view.setHiddenParts). */
function HiddenParts({ s, id }: { s: Session; id: Id }) {
  const viewId = activeViewId(s);
  if (!s.model.views[viewId] && !s.model.sections[viewId]) return null;
  const assembly = s.model.furnitureAssemblies[id];
  const ids = assembly ? assemblyMembers(s.model, assembly).map((c) => c.id) : [id];
  return (
    <label
      class="check"
      title={slovo(
        'Jen v otevřeném pohledu; ostatní kusy zůstanou podle stylu',
        'Jen v otevřeném pohledu; ostatní kusy zůstanou podle sady',
      )}
    >
      <input
        type="checkbox"
        data-testid="piece-hidden-parts"
        checked={ids.some((x) => hiddenPartsShown(s.model, viewId, x))}
        onChange={(e) =>
          s.run('view.setHiddenParts', { viewId, elementIds: ids, shown: e.currentTarget.checked })
        }
      />
      Zakryté dílce v tomto pohledu čárkovaně
    </label>
  );
}

export const PieceDrawingSection = ({ s, id }: { s: Session; id: Id }) => (
  <Section
    title="Výkres kusu"
    info="Samostatný výkres přímo z modelu: jen tento kus, rovně podle jeho os. Posun v místnosti ho nezmění."
    testid="piece-drawing-section"
  >
    <PieceDrawingBox key={id} s={s} id={id} />
    <HiddenParts s={s} id={id} />
  </Section>
);
