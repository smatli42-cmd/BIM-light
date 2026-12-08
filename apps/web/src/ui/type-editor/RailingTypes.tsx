// Editor typů – záložka Zábradlí (připomínka uživatele 2026-12-02; Ardit Správce typů, Revit Type Properties
// zábradlí): vlevo seznam typů (značka, název, počet zábradlí), uprostřed náhled pohledu na dvě pole
// zábradlí z jádra (railingParts – stejné díly jako ve 3D), vpravo název, značka a sekce typu (madlo, sloupky,
// výplň, madlo a úseky). Nový z knihovny, Duplikovat, Smazat (jen nepoužitý). Vše přes příkazy railingType.*.
import {
  RAILING_TYPE_LIBRARY,
  railingParts,
  railingTypePicture,
  railingTypeUsage,
  type RailingType,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { RailingTypeSections } from '../railing/RailingFields.tsx';
import { PictureContext } from './OptionPicture.tsx';

/** Hodnota s.typeEditor pro záložku bez vybraného typu (projekt ještě nemá typ zábradlí). */
export const RAILINGS_TAB = '#zabradli';

const pick = (s: Session, id: string) => ((s.typeEditor = id), s.changed());

function List({ s, current }: { s: Session; current: string | null }) {
  const types = Object.values(s.model.railingTypes).sort((a, b) =>
    a.mark.localeCompare(b.mark, 'cs', { numeric: true }),
  );
  const create = (from: string) => {
    const r = s.run('railingType.create', { from });
    const id = r.ok ? r.created?.[0] : undefined;
    if (id) pick(s, id);
  };
  return (
    <div class="te-list" data-testid="railing-types">
      <ul class="material-list">
        {types.map((t) => (
          <li key={t.id}>
            <button
              class={`material-row${current === t.id ? ' active' : ''}`}
              data-testid="railing-type-row"
              onClick={() => pick(s, t.id)}
            >
              <span>
                <b class="te-mark">{t.mark}</b> {t.name}
              </span>
              <span class="muted">{railingTypeUsage(s.model, t.id)}×</span>
            </button>
          </li>
        ))}
      </ul>
      <label>
        + Nový typ z knihovny
        <select data-testid="railing-type-new" value="" onChange={(e) => create(e.currentTarget.value)}>
          <option value="">vyber vzor…</option>
          {RAILING_TYPE_LIBRARY.map((t) => (
            <option key={t.key} value={t.key}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

const W = 2400;
const H = 1000;

/** Náhled: pohled na zábradlí délky 2,4 m a výšky 1 m (madlo, sloupky, výplň). */
export function RailingTypePreview({ t }: { t: RailingType }) {
  const path = [
    { x: 0, y: 0, z: 0 },
    { x: W, y: 0, z: 0 },
  ];
  const parts = railingParts(path, H, t, [0, 0]);
  const pad = 100;
  const glass = parts.panels.map((p, i) => (
    <polygon
      key={`g${i}`}
      points={p.quad.map((q) => `${q.x},${-q.z}`).join(' ')}
      class={p.kind === 'glass' ? 'rt-glass' : 'rt-panel'}
    />
  ));
  const bars = parts.bars.map((b, i) => {
    const vertical = Math.abs(b.a.x - b.b.x) < 1;
    const w = vertical ? b.w : b.d;
    return vertical ? (
      <rect key={i} x={b.a.x - w / 2} y={-b.b.z} width={w} height={b.b.z - b.a.z} class={`rt-${b.kind}`} />
    ) : (
      <rect key={i} x={b.a.x} y={-b.a.z - w / 2} width={b.b.x - b.a.x} height={w} class={`rt-${b.kind}`} />
    );
  });
  return (
    <div class="te-preview" data-testid="railing-type-preview">
      <svg viewBox={`${-pad} ${-H - pad} ${W + 2 * pad} ${H + 2 * pad}`} class="rt-svg">
        <line x1={-pad} y1={0} x2={W + pad} y2={0} class="rt-floor" />
        {glass}
        {bars}
      </svg>
      <p>Pohled na 2,4 m zábradlí výšky 1000 · sloupků {t.posts.width > 0 ? parts.posts.length : 0}</p>
    </div>
  );
}

function Editor({ s, t }: { s: Session; t: RailingType }) {
  const used = railingTypeUsage(s.model, t.id);
  const text = (k: 'name' | 'mark', label: string) => (
    <label>
      {label}
      <input
        data-testid={`railing-type-${k}`}
        value={t[k]}
        onChange={(e) => s.run('railingType.update', { typeId: t.id, [k]: e.currentTarget.value })}
      />
    </label>
  );
  return (
    <div class="te-props" data-testid="railing-type-editor">
      {text('name', 'Název typu')}
      {text('mark', 'Značka')}
      <PictureContext.Provider value={(key) => railingTypePicture(s.model, t, key)}>
        <RailingTypeSections s={s} t={t} />
      </PictureContext.Provider>
      <p class="muted">Používá {used} zábradlí – změna je překreslí.</p>
      <div class="row-buttons">
        <button onClick={() => s.run('railingType.duplicate', { typeId: t.id })}>Duplikovat</button>
        <button
          data-testid="railing-type-delete"
          disabled={used > 0}
          onClick={() => s.run('railingType.delete', { typeId: t.id })}
        >
          Smazat
        </button>
      </div>
    </div>
  );
}

export function RailingTypesBody({ s }: { s: Session }) {
  const t = s.typeEditor ? s.model.railingTypes[s.typeEditor] : undefined;
  return (
    <div class="te-body">
      <List s={s} current={t?.id ?? null} />
      {t ? (
        <RailingTypePreview t={t} />
      ) : (
        <p class="hint">
          Projekt zatím nemá typ zábradlí – vzniknou s prvním zábradlím, nebo vyber vzor z knihovny.
        </p>
      )}
      {t && <Editor key={t.id} s={s} t={t} />}
    </div>
  );
}
