// Panel vlastností trámů a prvků krovu podle schválené makety (docs/maketa-panel-tramu.md, varianta A) za
// přepínačem ?flags=panel-tramu. Bez přepínače, u smíšeného výběru a u celé skupiny zůstává dnešní info box.
import { findBeam, type Beam } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { flag } from '../../flags.ts';
import { setFieldHint } from '../../session/field-hint.ts';
import { groupUi, selectedGroups } from '../../session/groups.ts';
import type { Session } from '../../session/session.ts';
import { FieldScope, useDrafts } from '../field-picture/FieldScope.tsx';
import { showsSelection } from '../infobox/InfoContent.tsx';
import { NewBeamPanel } from './NewBeamPanel.tsx';
import type { ArrayChoice } from './sections-member.tsx';
import { SelectedBeamsPanel } from './SelectedBeamsPanel.tsx';
import { HELP } from './texts.ts';

/** Vybrané trámy, když výběr tvoří jen ony (a ne celá skupina nebo úprava skupiny). */
export function onlyBeams(s: Session): Beam[] | null {
  const ids = s.selection.beams;
  if (!ids.length || ids.length !== s.selection.ids().length) return null;
  if (groupUi(s).edit || selectedGroups(s).length) return null;
  const beams = ids.map((id) => findBeam(s.model, id));
  return beams.every((b): b is Beam => !!b) ? beams : null;
}

/** Co panel ukáže: nový trám, vybrané trámy, nebo null = dnešní info box. */
export function beamPanelMode(s: Session): 'new' | Beam[] | null {
  if (!flag('panel-tramu')) return null;
  if (s.tool.id === 'beam') return 'new';
  return showsSelection(s) ? onlyBeams(s) : null;
}

export function BeamPanel({ s, mode }: { s: Session; mode: 'new' | Beam[] }) {
  const [drafts, setDraft] = useDrafts();
  const [array, setArray] = useState<ArrayChoice>({ dir: 'normal', spacing: 1000, count: 1 });
  return (
    <aside class="infobox panel fp-aside" data-testid="infobox">
      <FieldScope help={HELP} setDraft={setDraft} onHint={(h) => setFieldHint(s, h)}>
        {mode === 'new' ? (
          <NewBeamPanel s={s} drafts={drafts} />
        ) : (
          <SelectedBeamsPanel
            key={mode.map((b) => b.id).join()}
            {...{ s, drafts, array, setArray }}
            beams={mode}
          />
        )}
      </FieldScope>
    </aside>
  );
}
