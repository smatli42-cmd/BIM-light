// Panel Vlastnosti okna Editoru 2D (ED2b, vzor CADcraft „Vlastnosti“): vybraná kresba = Barva, Hladina, Typ
// čáry, Tloušťka (výchozí Dle hladiny) a ostatní vlastnosti z info boxu 2D kresby; bez výběru vlastnosti nové
// kresby (nástroj kreslení: i metoda). Stejné komponenty jako info box v půdorysu – jedna implementace.
import { DRAFT_TOOL_KIND } from '../../interaction/tools/draft/draft-kinds.ts';
import { draftDefaults, type DraftDefaults } from '../../session/draft-defaults.ts';
import { currentDraftLayer } from '../../session/editor2d-layers.ts';
import type { Session } from '../../session/session.ts';
import { DraftSelection, NewDraftInfo } from '../infobox/DraftInfo.tsx';
import { Section } from '../infobox/Section.tsx';
import { LinePropRows } from '../line-pick/LineProps.tsx';

function NoSelection({ s }: { s: Session }) {
  const d = draftDefaults(s);
  const set = (patch: Partial<DraftDefaults>) => (Object.assign(d, patch), s.changed());
  return (
    <Section title="Žádný výběr" info="Vlastnosti, se kterými se nakreslí nová kresba (AutoCAD: bez výběru).">
      <LinePropRows
        s={s}
        v={d}
        prefix="draft-default"
        layer={{ value: currentDraftLayer(s), on: (layerId) => set({ layerId }) }}
        on={set}
      />
    </Section>
  );
}

export function PropertiesPanel({ s }: { s: Session }) {
  const sel = s.selection.drafts.length > 0;
  return (
    <section class="ed2-side-sec infobox" data-testid="editor2d-properties">
      <h3>Vlastnosti</h3>
      {sel ? (
        <DraftSelection s={s} />
      ) : DRAFT_TOOL_KIND[s.tool.id] ? (
        <NewDraftInfo s={s} />
      ) : (
        <NoSelection s={s} />
      )}
    </section>
  );
}
