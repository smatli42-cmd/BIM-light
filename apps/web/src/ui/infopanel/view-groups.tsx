// Skupiny info boxu pohledu (revize rozhraní R5, maketa var. A): Vrstvy a kóty (i Nastavení kót), Co jde
// vybrat (štítky), Popsat najednou a Kontrola jako řádky-odkazy. Volají tytéž příkazy a dotazy jako dřív
// (wallTag.tagAll, label.addAll, model.check, model.integrity).
import {
  activeAnnotationLayer,
  openingDimOptions,
  openingsWithoutLevels,
  styleOfView,
  type Id,
} from '@bim-light/core';
import { useMemo } from 'preact/hooks';
import { openDimensionSettings } from '../../session/dimension-settings-dialog.ts';
import { windowSection } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import { active3d } from '../../view3d/state.ts';
import {
  LABEL_ALL_TITLE,
  RENUMBER_TITLE,
  runFurnitureLabels,
  runRenumberFurniture,
} from '../furniture/FurnitureLabels.tsx';
import { LabelWhere } from '../furniture/LabelWhere.tsx';
import { Chip, Chips, Group, Link, Row } from './parts.tsx';
import { SectionLabelParts } from './section-labels.tsx';
import { slovo } from '../../session/sada-okna.ts';

/** Kombinace vrstev pohledu (prázdná = podle sady). */
function LayersRow({ s, v }: { s: Session; v: { id: Id; layerCombinationId?: Id | null | undefined } }) {
  const combos = Object.values(s.model.display.layerCombinations).sort((a, b) =>
    a.name.localeCompare(b.name, 'cs'),
  );
  return (
    <Row label="Vrstvy">
      <select
        data-testid="ib-layers"
        value={v.layerCombinationId ?? ''}
        onChange={(e) =>
          s.run('view.setLayerCombination', {
            viewId: v.id,
            combinationId: (e.currentTarget.value || null) as Id | null,
          })
        }
      >
        <option value="">Podle sady</option>
        {combos.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
    </Row>
  );
}

/** Skupina anotací, do které jdou nové kóty a popisky (základ 28). */
function AnnotationRow({ s }: { s: Session }) {
  const groups = Object.values(s.model.display.layers).filter((l) => l.kind === 'annotation');
  return (
    <Row label="Kóty do">
      <select
        data-testid="ib-annotation-group"
        value={activeAnnotationLayer(s.model, s.view)}
        onChange={(e) =>
          s.run('view.setActiveAnnotationLayer', { viewId: s.view.id, layerId: e.currentTarget.value })
        }
      >
        {groups.map((g) => (
          <option key={g.id} value={g.id}>
            {g.name}
          </option>
        ))}
      </select>
    </Row>
  );
}

/** Vrstvy, Kóty do, Nastavení kót. */
export function LayersGroup({ s, kind }: { s: Session; kind: 'plan' | 'section' | '3d' }) {
  const d = s.model.display;
  const v = kind === '3d' ? active3d(s) : kind === 'plan' ? s.view : null;
  const style = v ? styleOfView(d, v) : null;
  const combo = v?.layerCombinationId ? d.layerCombinations[v.layerCombinationId] : undefined;
  const sum = combo ? `vrstvy ${combo.name}` : `vrstvy podle sady ${style?.name ?? ''}`.trim();
  const sec = kind === 'section' ? windowSection(s, s.active) : null;
  return (
    <Group s={s} k="vrst" icon="layers" title="Vrstvy a kóty" sum={v ? sum : 'kóty řezu'}>
      {v && <LayersRow s={s} v={v} />}
      {kind === 'plan' && <AnnotationRow s={s} />}
      {kind !== '3d' && (
        <Link
          icon="dimension"
          testid="ib-dim-settings"
          onClick={() => openDimensionSettings(s, sec?.id ?? null)}
        >
          Nastavení kót
        </Link>
      )}
    </Group>
  );
}

const PICK = [
  ['walls', 'wall', 'Stěny', 'filter-walls'],
  ['dimensions', 'dimension', 'Kóty', 'filter-dims'],
  ['slabs', 'slab', 'Desky', 'filter-slabs'],
  ['rooms', 'room', 'Místnosti', 'filter-rooms'],
] as const;

/** Co jde vybrat klikem a rámečkem: štítky (filtr výběru obrazovky). */
export function PickGroup({ s }: { s: Session }) {
  const all = PICK.every(([k]) => s.filter[k]);
  return (
    <Group s={s} k="vyber" icon="select" title="Co jde vybrat" sum={all ? 'všechno' : 'jen něco'}>
      <Chips>
        {PICK.map(([k, icon, label, testid]) => (
          <Chip
            key={k}
            icon={icon}
            testid={testid}
            on={s.filter[k]}
            set={(v) => ((s.filter = { ...s.filter, [k]: v }), s.changed())}
          >
            {label}
          </Chip>
        ))}
      </Chips>
    </Group>
  );
}

/** Výškové kóty parapetů a nadpraží všech oken a dveří řezu; bez nekótovaného otvoru řádek není. */
function OpeningLevelsLink({ s, sectionId }: { s: Session; sectionId: Id }) {
  const sec = s.model.sections[sectionId];
  const missing = useMemo(() => (sec ? openingsWithoutLevels(s.model, sec) : []), [s.model, sec]);
  if (!sec || !missing.length) return null;
  const run = () => {
    const shown = openingDimOptions(s.model.display, sec).levels;
    if (s.run('levelDim.openings', { sectionId }).ok && !shown)
      s.toast(
        slovo(
          'Kóty jsou vložené, ale styl tohoto řezu výškové kóty otvorů nekreslí.',
          'Kóty jsou vložené, ale sada tohoto řezu výškové kóty otvorů nekreslí.',
        ),
      );
  };
  return (
    <Link
      icon="level-dim"
      testid="section-opening-levels"
      title="Doplní výškové kóty parapetu a nadpraží všem oknům a dveřím, které je v tomto řezu ještě nemají"
      onClick={run}
    >
      Okótovat parapety a nadpraží
    </Link>
  );
}

/** Popsat najednou v řezu / pohledu: popiska nábytku, který je v něm vidět. */
function SectionLabelGroup({ s, sectionId }: { s: Session; sectionId: Id }) {
  return (
    <Group s={s} k="popis" icon="comp-tag" title="Popsat najednou" sum="okna, dveře, nábytek">
      <SectionLabelParts s={s} sectionId={sectionId} />
      <OpeningLevelsLink s={s} sectionId={sectionId} />
      <Link
        icon="cabinet"
        testid="section-furniture-labels"
        title={LABEL_ALL_TITLE}
        onClick={() => runFurnitureLabels(s, 'label.addAll', { sectionId })}
      >
        Popsat všechen nábytek
      </Link>
      <LabelWhere s={s} scope={{ sectionId }} />
      <Link
        icon="contents"
        testid="furniture-renumber"
        title={RENUMBER_TITLE}
        onClick={() => runRenumberFurniture(s)}
      >
        Přečíslovat nábytek
      </Link>
    </Group>
  );
}

/** Popsat najednou: značka typu všem stěnám podlaží a popiska všemu nábytku podlaží. */
export function LabelGroup({ s }: { s: Session }) {
  const sectionId = windowSection(s, s.active)?.id;
  if (sectionId) return <SectionLabelGroup s={s} sectionId={sectionId} />;
  return (
    <Group s={s} k="popis" icon="comp-tag" title="Popsat najednou" sum="stěny, nábytek">
      <Link
        icon="wall"
        testid="tag-all"
        title="Přidá značku typu všem stěnám podlaží, které ji ještě nemají"
        onClick={() => s.run('wallTag.tagAll', { viewId: s.viewId })}
      >
        Označit všechny stěny
      </Link>
      <Link
        icon="cabinet"
        testid="storey-furniture-labels"
        title={LABEL_ALL_TITLE}
        onClick={() => runFurnitureLabels(s, 'label.addAll', { storeyId: s.storeyId })}
      >
        Popsat všechen nábytek
      </Link>
      <LabelWhere s={s} scope={{ storeyId: s.storeyId }} />
      <Link
        icon="contents"
        testid="furniture-renumber"
        title={RENUMBER_TITLE}
        onClick={() => runRenumberFurniture(s)}
      >
        Přečíslovat nábytek
      </Link>
    </Group>
  );
}
