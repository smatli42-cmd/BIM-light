// Editor typů – záložka Popisky (docs/navrh-editor-popisek.md, kap. 5; docs/maketa-editor-popisek.md, schváleno
// 2026-12-22): vlevo typy, uprostřed náhled na skutečném kusu, vpravo Obsah, Tvar a velikost, Písmo, čára
// a výplň, Odkazová čára. Každá změna je jeden příkaz labelType.* (jako AI) a platí hned.
import {
  defaultLabelType,
  defaultSpotsOf,
  LABEL_TARGET_DEFS,
  labelTypesOf,
  type LabelType,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { Group } from '../infopanel/parts.tsx';
import { DeleteLabelType } from './DeleteLabelType.tsx';
import { LabelPreview } from './LabelPreview.tsx';
import { LabelTypeList } from './LabelTypeList.tsx';
import { LeaderSection } from './LeaderSection.tsx';
import { RowsSection } from './RowsSection.tsx';
import { ShapeSection } from './ShapeSection.tsx';
import { labelUi, setLabelUi } from './state.ts';
import { axisOnly, previewOn, stylePen, withoutLeader } from './subject.ts';
import { TextSection } from './TextSection.tsx';
import { leaderSummary, rowsSummary, shapeSummary, textSummary } from './texts.ts';
import '../../styles/label-editor.css';

function Name({ s, type }: { s: Session; type: LabelType }) {
  const [error, setError] = useState('');
  const isDefault = defaultSpotsOf(s.model.display, type).length > 0;
  return (
    <div class="le-name">
      <input
        type="text"
        aria-label="Název typu"
        data-testid="label-type-name"
        value={type.name}
        ref={(el) => {
          // Nový typ: název připravený k přepsání (maketa P11).
          if (!el || labelUi(s).fresh !== type.id) return;
          labelUi(s).fresh = null;
          el.focus();
          el.select();
        }}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        onChange={(e) => {
          const name = e.currentTarget.value.trim();
          const r = name ? s.run('labelType.update', { typeId: type.id, name }) : null;
          setError(r && !r.ok ? r.error.message : '');
          if (!r?.ok) e.currentTarget.value = type.name;
        }}
      />
      {error ? (
        <small class="bad" data-testid="label-type-name-error">
          {error}
        </small>
      ) : (
        <small>
          popiska {axisOnly(s.model, type) ? 'v ose dveří' : LABEL_TARGET_DEFS[type.target].genitive}
          {isDefault ? ' · výchozí' : ''}
        </small>
      )}
    </div>
  );
}

function Props({ s, type }: { s: Session; type: LabelType }) {
  const upd = (patch: Record<string, unknown>) =>
    void s.run('labelType.update', { typeId: type.id, ...patch });
  const on = previewOn(s, type);
  const pen = stylePen(s, on, type);
  // Popiska v ose dveří leží podél nich (maketa 9); odkazovou čáru nemá ona ani značka u líce stěny.
  const axis = axisOnly(s.model, type);
  return (
    <div class="te-props le-props" data-testid="label-type-props">
      <Name key={type.id} s={s} type={type} />
      <div class="ib5-acc le-secs">
        <Group s={s} k="pop-obsah" icon="contents" title="Obsah" sum={rowsSummary(type)}>
          <RowsSection s={s} type={type} subject={on.subject} upd={upd} />
        </Group>
        <Group s={s} k="pop-tvar" icon="rect" title="Tvar a velikost" sum={shapeSummary(type)}>
          <ShapeSection type={type} scale={on.scale} upd={upd} />
        </Group>
        <Group
          s={s}
          k="pop-pismo"
          icon="draft-text"
          title="Písmo, čára a výplň"
          sum={textSummary(type, pen, axis)}
        >
          <TextSection s={s} type={type} stylePen={pen} upd={upd} />
        </Group>
        {!withoutLeader(s.model, type) && (
          <Group s={s} k="pop-cara" icon="draft-line" title="Odkazová čára" sum={leaderSummary(type)}>
            <LeaderSection type={type} upd={upd} />
          </Group>
        )}
      </div>
    </div>
  );
}

export function LabelTypesBody({ s }: { s: Session }) {
  const types = labelTypesOf(s.model.display);
  const type = (s.typeEditor && types[s.typeEditor]) || defaultLabelType(s.model.display, 'furniture');
  const { deleting } = labelUi(s);
  const gone = deleting ? types[deleting] : undefined;
  if (deleting && !gone) setLabelUi(s, { deleting: null });
  return (
    <div class="te-body le-body ib5">
      <LabelTypeList s={s} type={type} />
      <LabelPreview s={s} type={type} />
      <Props s={s} type={type} />
      {gone && <DeleteLabelType key={gone.id} s={s} type={gone} />}
    </div>
  );
}
