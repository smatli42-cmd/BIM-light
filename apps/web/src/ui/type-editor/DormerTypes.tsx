// Editor typů – záložka Vikýře (etapa 1 návrhu vikýře, základ 21): vlevo seznam typů (značka, název, počet
// vikýřů), uprostřed skladby čela, bočnic a střechy vikýře (vrstvy od vnějšího líce), vpravo název, značka,
// tvar, typ stěny čela a bočnic, typ střechy (Jako hlavní střecha); Nový, Duplikovat, Smazat (jen
// nepoužitý typ). Vše přes příkazy dormerType.*; změna typu přestaví všechny vikýře typu.
import { dormerTypeUsage, type DormerType, type Model } from '@bim-light/core';
import type { Session } from '../../session/session.ts';

/** Hodnota s.typeEditor pro záložku bez vybraného typu (projekt ještě žádný typ vikýře nemá). */
export const DORMERS_TAB = '#vikyre';

const pick = (s: Session, id: string) => ((s.typeEditor = id), s.changed());

function List({ s, current }: { s: Session; current: string | null }) {
  const types = Object.values(s.model.dormerTypes).sort((a, b) =>
    a.mark.localeCompare(b.mark, 'cs', { numeric: true }),
  );
  return (
    <div class="te-list" data-testid="dormer-types">
      <ul class="material-list">
        {types.map((t) => (
          <li key={t.id}>
            <button
              class={`material-row${current === t.id ? ' active' : ''}`}
              data-testid="dormer-type-row"
              onClick={() => pick(s, t.id)}
            >
              <span>
                <b class="te-mark">{t.mark}</b> {t.name}
              </span>
              <span class="muted">{dormerTypeUsage(s.model, t.id)}×</span>
            </button>
          </li>
        ))}
      </ul>
      <button
        data-testid="dormer-type-new"
        onClick={() => {
          const r = s.run('dormerType.create', {});
          const id = r.ok ? r.created?.[0] : undefined;
          if (id) pick(s, id);
        }}
      >
        + Nový typ
      </button>
    </div>
  );
}

/** Vrstvy typu stěny od vnějšího líce (materiál, tloušťka). */
function Layers({ m, title, typeId }: { m: Model; title: string; typeId: string }) {
  const t = m.wallTypes[typeId];
  const layers = t?.bands[0]?.layers ?? [];
  const total = layers.reduce((sum, l) => sum + l.thickness, 0);
  return (
    <>
      <h3>
        {title}: {t?.name ?? '?'} ({total} mm)
      </h3>
      <ol class="muted">
        {layers.map((l, i) => (
          <li key={i}>
            {m.materials[l.materialId]?.name ?? '?'} {l.thickness} mm
          </li>
        ))}
      </ol>
    </>
  );
}

function Preview({ s, t }: { s: Session; t: DormerType }) {
  const roof = t.roofTypeId ? s.model.roofTypes[t.roofTypeId] : undefined;
  return (
    <div class="te-preview" data-testid="dormer-type-preview">
      <p class="muted">Vrstvy od vnějšího líce (exteriér → interiér).</p>
      <Layers m={s.model} title="Čelo" typeId={t.frontWallTypeId} />
      <Layers m={s.model} title="Bočnice" typeId={t.cheekWallTypeId} />
      <h3>Střecha vikýře: {roof ? `${roof.mark} ${roof.name}` : 'jako hlavní střecha'}</h3>
    </div>
  );
}

type Update = (p: Record<string, unknown>) => void;

function TextField({
  t,
  label,
  k,
  update,
}: {
  t: DormerType;
  label: string;
  k: 'name' | 'mark';
  update: Update;
}) {
  return (
    <label>
      {label}
      <input
        data-testid={`dormer-type-${k}`}
        key={t[k]}
        defaultValue={t[k]}
        onKeyDown={(e) => e.key === 'Enter' && update({ [k]: e.currentTarget.value })}
      />
    </label>
  );
}

function WallSelect(p: {
  s: Session;
  t: DormerType;
  label: string;
  k: 'frontWallTypeId' | 'cheekWallTypeId';
  testid: string;
  update: Update;
}) {
  return (
    <label>
      {p.label}
      <select
        data-testid={p.testid}
        value={p.t[p.k]}
        onChange={(e) => p.update({ [p.k]: e.currentTarget.value })}
      >
        {Object.values(p.s.model.wallTypes).map((w) => (
          <option key={w.id} value={w.id}>
            {w.mark} {w.name}
          </option>
        ))}
      </select>
    </label>
  );
}

function RoofSelect({ s, t, update }: { s: Session; t: DormerType; update: Update }) {
  return (
    <label>
      Typ střechy vikýře
      <select
        data-testid="dormer-type-roof"
        value={t.roofTypeId ?? ''}
        onChange={(e) => update({ roofTypeId: e.currentTarget.value || null })}
      >
        <option value="">Jako hlavní střecha</option>
        {Object.values(s.model.roofTypes).map((r) => (
          <option key={r.id} value={r.id}>
            {r.mark} {r.name}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Duplikovat a Smazat (jen nepoužitý typ). */
function Actions({ s, t, used }: { s: Session; t: DormerType; used: number }) {
  return (
    <div class="te-actions">
      <button
        data-testid="dormer-type-duplicate"
        onClick={() => {
          const r = s.run('dormerType.duplicate', { typeId: t.id });
          const id = r.ok ? r.created?.[0] : undefined;
          if (id) pick(s, id);
        }}
      >
        Duplikovat
      </button>
      <button
        data-testid="dormer-type-delete"
        disabled={used > 0}
        title={used ? 'Typ je použitý – nejdřív vikýřům změň typ' : 'Smazat typ'}
        onClick={() => s.run('dormerType.delete', { typeId: t.id })}
      >
        Smazat
      </button>
    </div>
  );
}

function Editor({ s, t }: { s: Session; t: DormerType }) {
  const update = (p: Record<string, unknown>) => s.run('dormerType.update', { typeId: t.id, ...p });
  const used = dormerTypeUsage(s.model, t.id);
  return (
    <div class="te-props" data-testid="dormer-type-editor">
      <TextField t={t} label="Název" k="name" update={update} />
      <TextField t={t} label="Značka" k="mark" update={update} />
      <label>
        Tvar
        <select data-testid="dormer-type-kind" value={t.kind} disabled>
          <option value="shed">Pultový</option>
        </select>
      </label>
      <WallSelect
        s={s}
        t={t}
        label="Typ stěny čela"
        k="frontWallTypeId"
        testid="dormer-type-front"
        update={update}
      />
      <WallSelect
        s={s}
        t={t}
        label="Typ stěny bočnic"
        k="cheekWallTypeId"
        testid="dormer-type-cheek"
        update={update}
      />
      <RoofSelect s={s} t={t} update={update} />
      <p class="muted">Používá {used} vikýřů – změna je přestaví všechny.</p>
      <Actions s={s} t={t} used={used} />
    </div>
  );
}

export function DormerTypesBody({ s }: { s: Session }) {
  const t = s.typeEditor ? s.model.dormerTypes[s.typeEditor] : undefined;
  return (
    <div class="te-body">
      <List s={s} current={t?.id ?? null} />
      {t ? (
        <Preview s={s} t={t} />
      ) : (
        <p class="hint">Projekt zatím nemá typ vikýře – vznikne s prvním vikýřem, nebo vytvoř nový.</p>
      )}
      <div class="te-props">{t && <Editor key={t.id} s={s} t={t} />}</div>
    </div>
  );
}
