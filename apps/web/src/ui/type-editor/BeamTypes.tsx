// Editor typů → záložka Trámy (S4a): vlevo seznam typů (značka, průřez, počet trámů), uprostřed náhled
// průřezu (obdélník s úhlopříčkami jako v hrubé podrobnosti, kóty šířky a výšky), vpravo název, značka,
// šířka, výška a materiál; Nový, Duplikovat, Smazat (jen nepoužitý typ). Vše přes příkazy beamType.*.
import { beamTypeUsage, profileLabel, type BeamType } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import { BeamProfileFields, profileRects } from './BeamProfileFields.tsx';

const pick = (s: Session, id: string) => ((s.typeEditor = id), s.changed());

export function BeamTypeList({ s }: { s: Session }) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const all = Object.values(s.model.beamTypes).filter(
    (t) => !q || t.name.toLowerCase().includes(q) || t.mark.toLowerCase() === q,
  );
  return (
    <div class="te-list" data-testid="beam-types">
      <input
        data-testid="type-search"
        placeholder="Hledat typ…"
        value={query}
        onInput={(e) => setQuery(e.currentTarget.value)}
      />
      <ul class="material-list">
        {all.map((t) => (
          <li key={t.id}>
            <button
              class={`material-row${s.typeEditor === t.id ? ' active' : ''}`}
              data-testid="type-row"
              onClick={() => pick(s, t.id)}
            >
              <span>
                <b class="te-mark">{t.mark}</b> {t.name}
              </span>
              <span class="muted">{beamTypeUsage(s.model, t.id)}×</span>
            </button>
          </li>
        ))}
      </ul>
      <button
        data-testid="beam-type-new"
        onClick={() => {
          const r = s.run('beamType.create', { width: 100, height: 160 });
          const id = r.ok ? r.created?.[0] : undefined;
          if (id) pick(s, id);
        }}
      >
        + Nový typ
      </button>
    </div>
  );
}

/** Náhled průřezu v měřítku okna: obdélník, úhlopříčky, kóty. */
export function BeamTypePreview({ type }: { type: BeamType }) {
  const k = 160 / Math.max(type.width, type.height);
  const [w, h] = [type.width * k, type.height * k];
  const [x, y] = [100 - w / 2, 100 - h / 2];
  return (
    <div class="te-preview" data-testid="beam-type-preview">
      <svg viewBox="0 0 200 220" width="200" height="220" role="img" aria-label="Průřez trámu">
        {type.profile.kind === 'rect' ? (
          <>
            <rect x={x} y={y} width={w} height={h} fill="#e8d3b0" stroke="currentColor" stroke-width="2" />
            <path d={`M${x} ${y}L${x + w} ${y + h}M${x + w} ${y}L${x} ${y + h}`} stroke="currentColor" />
          </>
        ) : (
          profileRects(type, k, x, y).map((r, i) => (
            <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} fill="currentColor" />
          ))
        )}
        <text x="100" y={y + h + 16} text-anchor="middle" font-size="12" fill="currentColor">
          {type.width}
        </text>
        <text x={x - 6} y="104" text-anchor="end" font-size="12" fill="currentColor">
          {type.height}
        </text>
      </svg>
      <p>
        Průřez <strong>{profileLabel(type.profile, type.width, type.height)} mm</strong>
      </p>
    </div>
  );
}

export function BeamTypeEditor({ s, type }: { s: Session; type: BeamType }) {
  const update = (p: Record<string, unknown>) => s.run('beamType.update', { typeId: type.id, ...p });
  const used = beamTypeUsage(s.model, type.id);
  const text = (label: string, key: 'name' | 'mark', testid: string) => (
    <label>
      {label}
      <input
        data-testid={testid}
        key={type[key]}
        defaultValue={type[key]}
        onKeyDown={(e) => e.key === 'Enter' && update({ [key]: e.currentTarget.value })}
      />
    </label>
  );
  return (
    <div class="te-props" data-testid="beam-type-editor">
      {text('Název', 'name', 'beam-type-name')}
      {text('Značka', 'mark', 'beam-type-mark')}
      <label>
        Šířka průřezu (mm)
        <NumberInput testid="beam-type-width" value={type.width} onSet={(width) => update({ width })} />
      </label>
      <label>
        Výška průřezu (mm)
        <NumberInput testid="beam-type-height" value={type.height} onSet={(height) => update({ height })} />
      </label>
      <BeamProfileFields s={s} type={type} />
      <label>
        Materiál
        <select
          data-testid="beam-type-material"
          value={type.materialId}
          onChange={(e) => update({ materialId: e.currentTarget.value })}
        >
          {Object.values(s.model.materials).map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </label>
      <p class="muted">Používá {used} trámů – změna se projeví u všech.</p>
      <Actions s={s} type={type} used={used} />
    </div>
  );
}

/** Duplikovat a Smazat (jen nepoužitý typ). */
function Actions({ s, type, used }: { s: Session; type: BeamType; used: number }) {
  return (
    <div class="te-actions">
      <button
        data-testid="beam-type-duplicate"
        onClick={() => {
          const r = s.run('beamType.duplicate', { typeId: type.id });
          const id = r.ok ? r.created?.[0] : undefined;
          if (id) pick(s, id);
        }}
      >
        Duplikovat
      </button>
      <button
        data-testid="beam-type-delete"
        disabled={used > 0}
        title={used ? 'Typ je použitý – nejdřív trámům změň typ' : 'Smazat typ'}
        onClick={() => s.run('beamType.delete', { typeId: type.id })}
      >
        Smazat
      </button>
    </div>
  );
}
