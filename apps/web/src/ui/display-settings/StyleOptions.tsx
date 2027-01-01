// Nabídka stylu v hlavičce sloupce (návrh šablon a pohledů 2.3, etapa SP1): styl jako úplná sada – předloha
// podrobnosti, kombinace vrstev (✎ = upravit ji v panelu Vrstvy), kombinace přepisů, výchozí filtr
// rekonstrukce, výchozí měřítko, šrafy, skupina anotací pro nové kóty, pořadí a skrytí v přepínači sad.
// Každá změna = příkaz style.setOptions (stejný, jaký pošle AI); správu stylu přidává StyleManage.tsx.
import { DETAIL_NAMES, orderedStyles, type Detail, type Style } from '@bim-light/core';
import type { ComponentChildren } from 'preact';
import type { Session } from '../../session/session.ts';
import { editLayerCombination } from '../layers-edit.ts';
import { closeDisplaySettings } from './state.ts';
import { ScaleSelect } from '../ScaleSelect.tsx';
import { Input } from '../kit/Input.tsx';
import { typedNumber } from '../kit/typed-number.ts';
import { slovo } from '../../session/sada-okna.ts';

type Option = readonly [value: string, label: string];

function Field(props: {
  label: string;
  testid: string;
  value: string;
  options: readonly Option[];
  onPick: (v: string) => void;
  children?: ComponentChildren;
}) {
  return (
    <label class="ds-style-field">
      <span>{props.label}</span>
      <select
        data-testid={`ds-style-${props.testid}`}
        value={props.value}
        onChange={(e) => props.onPick(e.currentTarget.value)}
      >
        {props.options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      {props.children}
    </label>
  );
}

const DETAILS: readonly Detail[] = ['coarse', 'medium', 'fine'];

/** Nabídky výběru z nastavení zobrazení projektu. */
function choices(s: Session) {
  const d = s.model.display;
  const combos = Object.values(d.overrideCombinations);
  return {
    details: DETAILS.map((x): Option => [x, DETAIL_NAMES[x]]),
    layers: Object.values(d.layerCombinations).map((c): Option => [c.id, c.name]),
    overrides: combos.filter((c) => !c.phase).map((c): Option => [c.id, c.name]),
    phases: [['', 'Vše'] as Option, ...combos.filter((c) => c.phase).map((c): Option => [c.id, c.name])],
    groups: Object.values(d.layers)
      .filter((l) => l.kind === 'annotation')
      .map((l): Option => [l.id, l.name]),
  };
}

/** Pořadí v přepínači sad: posun o jedno místo vlevo / vpravo. */
function Order({ s, style }: { s: Session; style: Style }) {
  const list = orderedStyles(s.model.display);
  const at = list.findIndex((x) => x.id === style.id);
  const move = (order: number) => s.run('style.setOptions', { styleId: style.id, order });
  return (
    <div class="ds-style-field">
      <span>Pořadí v přepínači</span>
      <button
        data-testid="ds-style-left"
        disabled={at <= 0}
        title="O místo dřív"
        onClick={() => move(at - 1)}
      >
        ◀
      </button>
      <span>{at + 1}.</span>
      <button
        data-testid="ds-style-right"
        disabled={at >= list.length - 1}
        title="O místo dál"
        onClick={() => move(at + 1)}
      >
        ▶
      </button>
      <label
        title={slovo(
          'Styl jen pro výkresy: v přepínači sad nahoře nebude',
          'Sada jen pro výkresy: v nabídce Sada nahoře nebude',
        )}
      >
        <input
          type="checkbox"
          data-testid="ds-style-hidden"
          checked={style.hidden === true}
          onChange={(e) => s.run('style.setOptions', { styleId: style.id, hidden: e.currentTarget.checked })}
        />
        skrýt z přepínače
      </label>
    </div>
  );
}

interface FieldSpec {
  readonly label: string;
  readonly testid: string;
  readonly value: string;
  readonly options: readonly Option[];
  patch(v: string): Record<string, unknown>;
}

/** Výběrová pole nabídky stylu v pořadí nákresu (návrh 2.3). */
function fieldSpecs(s: Session, style: Style): FieldSpec[] {
  const c = choices(s);
  return [
    {
      label: 'Předloha podrobnosti',
      testid: 'detail',
      value: style.detail,
      options: c.details,
      patch: (detail) => ({ detail }),
    },
    {
      // Revit V/G › Úroveň detailu u kategorie: stěny hrubě = jen obrys bez hranic vrstev (sady Nábytek, Elektro).
      label: 'Stěny',
      testid: 'wall-detail',
      value: style.categoryDetail?.wall ?? '',
      options: [['', 'podle předlohy'], ...c.details],
      patch: (v) => ({ categoryDetail: v ? { ...style.categoryDetail, wall: v } : null }),
    },
    {
      label: 'Kombinace vrstev',
      testid: 'layers',
      value: style.layerCombinationId,
      options: c.layers,
      patch: (layerCombinationId) => ({ layerCombinationId }),
    },
    {
      label: 'Kombinace přepisů',
      testid: 'overrides',
      value: style.overrideCombinationId,
      options: c.overrides,
      patch: (overrideCombinationId) => ({ overrideCombinationId }),
    },
    {
      label: 'Filtr rekonstrukce',
      testid: 'phase',
      value: style.phaseFilterId ?? '',
      options: c.phases,
      patch: (v) => ({ phaseFilterId: v || null }),
    },
    {
      label: 'Kóty do',
      testid: 'annotations',
      value: style.defaultAnnotationLayerId,
      options: c.groups,
      patch: (defaultAnnotationLayerId) => ({ defaultAnnotationLayerId }),
    },
  ];
}

function HatchField({ s, style }: { s: Session; style: Style }) {
  return (
    <label
      class="ds-style-field"
      title={slovo(
        'Násobí rozteče a velikosti všech šraf stylu (0,5–3)',
        'Násobí rozteče a velikosti všech šraf sady (0,5–3)',
      )}
    >
      <span>Šrafy ×</span>
      <Input
        type="number"
        data-testid="ds-style-hatch"
        min={0.5}
        max={3}
        step={0.1}
        value={style.hatchScale}
        onChange={(e) => {
          const v = typedNumber(e.currentTarget.value, { min: 0.5, max: 3 });
          if (Number.isFinite(v)) s.run('style.setOptions', { styleId: style.id, hatchScale: v });
        }}
      />
    </label>
  );
}

export function StyleOptions({ s, style }: { s: Session; style: Style }) {
  const editLayers = () => {
    closeDisplaySettings(s);
    editLayerCombination(s, style.layerCombinationId, style.name);
  };
  return (
    <div class="ds-style-options" data-testid="ds-style-options">
      {fieldSpecs(s, style).map((f) => (
        <Field
          key={f.testid}
          {...f}
          onPick={(v) => s.run('style.setOptions', { styleId: style.id, ...f.patch(v) })}
        >
          {f.testid === 'layers' && (
            <button
              data-testid="ds-style-layers-edit"
              title="Upravit kombinaci vrstev v panelu Vrstvy"
              onClick={editLayers}
            >
              ✎
            </button>
          )}
        </Field>
      ))}
      <label class="ds-style-field">
        <span>Výchozí měřítko</span>
        <ScaleSelect
          testid="ds-style-scale"
          value={style.defaultScale}
          onPick={(defaultScale) => s.run('style.setOptions', { styleId: style.id, defaultScale })}
        />
      </label>
      <HatchField s={s} style={style} />
      <Order s={s} style={style} />
    </div>
  );
}
