// Editor typů – záložka Materiály (rozhodnutí uživatele 2026-12-08; Ardit seznam a detail materiálu, Revit
// Material Browser, Archicad Stavební materiály): vlevo materiály po kategoriích, uprostřed náhled nebo
// knihovna, vpravo vlastnosti. Otevřená přes „…“ u výběru materiálu ukáže lištu Použít / Zpět.
import { MATERIAL_PHYSICS, type Material } from '@bim-light/core';
import { useState } from 'preact/hooks';
import {
  cancelMaterialPick,
  confirmMaterialPick,
  MATERIALS_TAB,
  materialPickOf,
} from '../../session/material-pick.ts';
import type { Session } from '../../session/session.ts';
import { MaterialDetail } from './MaterialDetail.tsx';
import { MaterialLibrary } from './MaterialLibrary.tsx';
import { MaterialList, selectMaterial } from './MaterialList.tsx';
import { MaterialSwatch } from './MaterialSwatch.tsx';

const num = (v: number) => v.toLocaleString('cs-CZ', { maximumFractionDigits: 4 });

function Preview({ s, m }: { s: Session; m: Material }) {
  return (
    <div class="te-preview" data-testid="mat-tab-preview">
      <MaterialSwatch model={s.model} m={m} size={160} />
      <span
        class="mat-color-3d"
        title="Barva ve 3D"
        style={{ background: m.color, opacity: m.transparent3D ? 0.45 : 1 }}
      />
      <strong>{m.name}</strong>
      <span class="muted">{m.category}</span>
      <dl class="mat-physics">
        {MATERIAL_PHYSICS.map((p) => (
          <div key={p.key}>
            <dt>{p.label}</dt>
            <dd>{m[p.key] === null ? '–' : `${num(m[p.key] as number)} ${p.unit}`}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Lišta výběru přes „…“: zapíše vybraný materiál tam, odkud se přišlo. */
export function PickBar({ s, m }: { s: Session; m: Material | undefined }) {
  const pick = materialPickOf(s);
  if (!pick) return null;
  return (
    <div class="mat-pick-bar" data-testid="mat-pick-bar">
      <span>Výběr: {pick.label}</span>
      <button
        class="primary"
        data-testid="mat-pick-use"
        disabled={!m}
        onClick={() => m && confirmMaterialPick(s, m.id)}
      >
        {m ? `Použít „${m.name}“` : 'Vyberte materiál'}
      </button>
      <button data-testid="mat-pick-cancel" onClick={() => cancelMaterialPick(s)}>
        Zpět bez změny
      </button>
    </div>
  );
}

export function MaterialsTabBody({ s }: { s: Session }) {
  const [library, setLibrary] = useState(false);
  const m = s.typeEditor ? s.model.materials[s.typeEditor] : undefined;
  const toTab = () => ((s.typeEditor = MATERIALS_TAB), s.changed());
  return (
    <div class="mat-tab">
      <PickBar s={s} m={m} />
      <div class="te-body">
        <MaterialList s={s} current={m} library={library} onLibrary={setLibrary} />
        {library ? (
          <MaterialLibrary s={s} onDone={() => setLibrary(false)} />
        ) : m ? (
          <Preview s={s} m={m} />
        ) : (
          <p class="hint">Vyberte materiál vlevo, založte nový nebo ho načtěte z knihovny.</p>
        )}
        <div class="te-props">
          {m && (
            <MaterialDetail
              key={m.id}
              s={s}
              m={m}
              onDuplicated={(id) => selectMaterial(s, id)}
              onDeleted={toTab}
            />
          )}
        </div>
      </div>
    </div>
  );
}
