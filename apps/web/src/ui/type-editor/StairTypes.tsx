// Editor typů – záložka Schodiště (katalog-schodiste 47, Ardit Správce typů): vlevo seznam typů (značka, název,
// počet schodišť), vpravo název, značka a sekce typu (konstrukce, zobrazení v půdorysu, ramena a stupně, sada
// pravidel). Nový, Duplikovat, Smazat (jen nepoužitý). Vše přes příkazy stairType.*. U každé sekce obrázek
// volby pod myší (OptionPicture.tsx, kreslí jádro type-picture/).
import {
  STAIR_STRUCTURE_NAMES,
  STAIR_TYPE_LIBRARY,
  stairPartPicture,
  stairTypePicture,
  stairTypeUsage,
  type StairType,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { StairTypeSections } from '../stair/StairTypeFields.tsx';
import { PictureContext, type PictureSource } from './OptionPicture.tsx';

/** Hodnota s.typeEditor pro záložku bez vybraného typu (projekt ještě nemá typ schodiště). */
export const STAIRS_TAB = '#schodiste';

const pick = (s: Session, id: string) => ((s.typeEditor = id), s.changed());

function List({ s, current }: { s: Session; current: string | null }) {
  const types = Object.values(s.model.stairTypes).sort((a, b) =>
    a.mark.localeCompare(b.mark, 'cs', { numeric: true }),
  );
  return (
    <div class="te-list" data-testid="stair-types">
      <ul class="material-list">
        {types.map((t) => (
          <li key={t.id}>
            <button
              class={`material-row${current === t.id ? ' active' : ''}`}
              data-testid="stair-type-row"
              onClick={() => pick(s, t.id)}
            >
              <span>
                <b class="te-mark">{t.mark}</b> {t.name}
              </span>
              <span class="muted">{stairTypeUsage(s.model, t.id)}×</span>
            </button>
          </li>
        ))}
      </ul>
      <label>
        + Nový typ z knihovny
        <select
          data-testid="stair-type-new"
          value=""
          onChange={(e) => {
            const r = s.run('stairType.create', { from: e.currentTarget.value });
            const id = r.ok ? r.created?.[0] : undefined;
            if (id) pick(s, id);
          }}
        >
          <option value="">vyber konstrukci…</option>
          {STAIR_TYPE_LIBRARY.map((x) => (
            <option key={x.key} value={x.key}>
              {STAIR_STRUCTURE_NAMES[x.structure]}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

/** Obrázky voleb (požadavek uživatele 2026-12-09): volba typu, nebo pole dílu `part:<díl>:<pole>`. */
const pictures =
  (s: Session, t: StairType): PictureSource =>
  (key) => {
    const [kind, part = '', field = ''] = key.split(':');
    return kind === 'part' ? stairPartPicture(s.model, t, part, field) : stairTypePicture(s.model, t, key);
  };

function Editor({ s, t }: { s: Session; t: StairType }) {
  const used = stairTypeUsage(s.model, t.id);
  const text = (k: 'name' | 'mark', label: string) => (
    <label>
      {label}
      <input
        data-testid={`stair-type-${k}`}
        value={t[k]}
        onChange={(e) => s.run('stairType.update', { typeId: t.id, [k]: e.currentTarget.value })}
      />
    </label>
  );
  return (
    <div class="te-props" data-testid="stair-type-editor">
      {text('name', 'Název typu')}
      {text('mark', 'Značka')}
      <PictureContext.Provider value={pictures(s, t)}>
        <StairTypeSections s={s} t={t} />
      </PictureContext.Provider>
      <p class="muted">
        Používá {used} schodišť – změna je přepočítá a překreslí (konstrukce ve 3D, řezu i půdorysu).
      </p>
      <div class="row-buttons">
        <button onClick={() => s.run('stairType.duplicate', { typeId: t.id })}>Duplikovat</button>
        <button disabled={used > 0} onClick={() => s.run('stairType.delete', { typeId: t.id })}>
          Smazat
        </button>
      </div>
    </div>
  );
}

export function StairTypesBody({ s }: { s: Session }) {
  const t = s.typeEditor ? s.model.stairTypes[s.typeEditor] : undefined;
  return (
    // Bez prostředního náhledu: vlastnosti přes celou šířku, u každé sekce obrázek volby vlevo (Archicad).
    <div class="te-body te-wide">
      <List s={s} current={t?.id ?? null} />
      {t ? (
        <Editor key={t.id} s={s} t={t} />
      ) : (
        <p class="hint">Projekt zatím nemá typ schodiště – vznikne s prvním schodištěm, nebo vytvoř nový.</p>
      )}
    </div>
  );
}
