// Záložka Střechy v okně Editor typů (hlášení uživatele 2026-11-28, vzor záložky Desky): vlevo hledání
// a seznam typů (značka, tloušťka skladby, počet střech), uprostřed náhled řezu skladbou (šrafy, kóty,
// referenční rovina = spodní líc nosné vrstvy), dole Duplikovat a Smazat. Vše přes příkazy roofType.*.
import {
  roofLayerOffsets,
  roofTypeThickness,
  roofTypeUsage,
  type RoofType,
  uniqueName,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { CompositionPreview } from './CompositionPreview.tsx';
import { roofDeleteReason, roofUsageText } from './usage-text.ts';

export function RoofTypeList({ s }: { s: Session }) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const all = Object.values(s.model.roofTypes).filter(
    (t) => !q || t.name.toLowerCase().includes(q) || t.mark.toLowerCase() === q,
  );
  const pick = (id: string) => ((s.typeEditor = id), s.changed());
  return (
    <div class="te-list" data-testid="roof-types">
      <input
        data-testid="type-search"
        placeholder="Hledat typ…"
        value={query}
        onInput={(e) => setQuery(e.currentTarget.value)}
      />
      <p class="te-group muted">Šikmé střechy</p>
      <ul class="material-list">
        {all.map((t) => (
          <li key={t.id}>
            <button
              class={`material-row${s.typeEditor === t.id ? ' active' : ''}`}
              data-testid="type-row"
              onClick={() => pick(t.id)}
            >
              <span>
                <b class="te-mark">{t.mark}</b> {t.name}
              </span>
              <span class="muted">
                {roofTypeThickness(s.model, t.id)} mm · {roofTypeUsage(s.model, t.id)}×
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Řez skladbou střechy shora dolů; referenční rovina na spodním líci nosné vrstvy (krokví). */
export function RoofTypePreview(p: {
  s: Session;
  type: RoofType;
  selected: number | null;
  onSelect: (layer: number | null) => void;
}) {
  const layers = p.s.model.compositions[p.type.compositionId]?.layers ?? [];
  const n = layers.length;
  const total = roofTypeThickness(p.s.model, p.type.id);
  const below = -(roofLayerOffsets(layers)[0] ?? 0);
  const flip = (i: number | null) => (i === null ? null : n - 1 - i);
  return (
    <div class="te-preview" data-testid="roof-preview">
      <CompositionPreview
        model={p.s.model}
        layers={[...layers].reverse()}
        refDepth={total - below}
        minLength={600}
        mode="plan"
        modes={['plan']}
        onMode={() => undefined}
        selected={flip(p.selected)}
        onSelect={(i) => p.onSelect(flip(i))}
      />
      <p>
        Tloušťka kolmo k rovině <strong>{total} mm</strong> · vrstev {n} · referenční rovina = spodní líc
        nosné vrstvy (krokve), pod ní {below} mm
      </p>
    </div>
  );
}

/** Volné jméno typu (jedna funkce jádra, R1207-6). */
const freeName = (s: Session, base: string) =>
  uniqueName(
    Object.values(s.model.roofTypes).map((t) => t.name),
    base,
  );

/** Použití, Duplikovat (vlastní kopie skladby) a Smazat (jen typ bez střech). */
export function RoofTypeActions({ s, type }: { s: Session; type: RoofType }) {
  const used = roofTypeUsage(s.model, type.id);
  const select = (id: string | null) => ((s.typeEditor = id), s.changed());
  const duplicate = () => {
    const r = s.run('roofType.duplicate', {
      typeId: type.id,
      name: freeName(s, type.name),
      ownComposition: true,
    });
    if (r.ok && r.created[0]) select(r.created[0]);
  };
  const remove = () => {
    const next = Object.keys(s.model.roofTypes).find((id) => id !== type.id) ?? null;
    if (s.run('roofType.delete', { typeId: type.id }).ok) select(next);
  };
  return (
    <div class="type-actions">
      <p class="muted" data-testid="type-usage">
        {roofUsageText(s.model, type.id, used)}
      </p>
      <span class="row">
        <button data-testid="type-duplicate" onClick={duplicate}>
          Duplikovat
        </button>
        <button
          data-testid="type-delete"
          disabled={used > 0}
          title={used > 0 ? roofDeleteReason(s.model, type.id, used) : 'Smazat typ'}
          onClick={remove}
        >
          Smazat
        </button>
      </span>
    </div>
  );
}
