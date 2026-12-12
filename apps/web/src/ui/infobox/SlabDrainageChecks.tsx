// Info box ploché střechy – odvodnění (plocha-strecha P3, za přepínačem odvodneni): typy vpustí, ruční
// dělicí čáry spádu (nástroj Dělicí čára), pojistné přepady (nástroj Přepad) a hlášky kontroly odvodnění.
// Model mění jen příkazy drainType.*, drain.update, slab.*DrainageLine a scupper.place (jako AI).
import {
  DRAIN_KIND_NAMES,
  DRAIN_KINDS,
  drainageReport,
  slabDrainageIssues,
  type DrainageLineKind,
  type DrainKind,
  type Slab,
} from '@bim-light/core';
import { setDrainageLineKind } from '../../interaction/tools/drainage-line-tool.ts';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';

const LINE_NAMES: Record<DrainageLineKind, string> = {
  valley: 'úžlabí',
  counter: 'kontraspád',
  ridge: 'hřbet',
};

/** Typ vpusti u jedné vpusti (výběr ze seznamu typů projektu). */
export function DrainTypeSelect({
  s,
  drainId,
  typeId,
}: {
  s: Session;
  drainId: string;
  typeId: string | null;
}) {
  return (
    <select
      data-testid="drain-type"
      value={typeId ?? ''}
      onChange={(e) => s.run('drain.update', { drainIds: [drainId], typeId: e.currentTarget.value || null })}
    >
      <option value="">bez typu</option>
      {Object.values(s.model.drainTypes).map((t) => (
        <option key={t.id} value={t.id}>
          {t.name}
        </option>
      ))}
    </select>
  );
}

function DrainTypes({ s }: { s: Session }) {
  const types = Object.values(s.model.drainTypes);
  const create = () => s.run('drainType.create', { name: `V${types.length + 1}` });
  return (
    <>
      <div class="ib-row">
        <span class="muted">Typy vpustí</span>
        <button data-testid="drain-type-new" onClick={create}>
          Nový typ
        </button>
      </div>
      <ul class="ib-list" data-testid="drain-types">
        {types.map((t) => (
          <li key={t.id} class="ib-row">
            <strong>{t.name}</strong>
            <select
              value={t.kind}
              onChange={(e) =>
                s.run('drainType.update', { typeId: t.id, kind: e.currentTarget.value as DrainKind })
              }
            >
              {DRAIN_KINDS.map((k) => (
                <option key={k} value={k}>
                  {DRAIN_KIND_NAMES[k]}
                </option>
              ))}
            </select>
            <NumberInput
              testid="drain-type-dn"
              value={t.diameter}
              onSet={(v) => s.run('drainType.update', { typeId: t.id, diameter: v })}
            />
          </li>
        ))}
      </ul>
    </>
  );
}

function Lines({ s, slab }: { s: Session; slab: Slab }) {
  const lines = slab.drainage?.lines ?? [];
  const draw = (k: DrainageLineKind) => {
    setDrainageLineKind(k);
    s.setTool('drainageLine');
  };
  return (
    <>
      <div class="ib-row">
        <span class="muted">Dělicí čáry</span>
        <span>
          {(['valley', 'counter', 'ridge'] as const).map((k) => (
            <button key={k} data-testid={`drainage-line-${k}`} onClick={() => draw(k)}>
              {LINE_NAMES[k]}
            </button>
          ))}
        </span>
      </div>
      <ul class="ib-list" data-testid="drainage-lines">
        {lines.map((l, i) => (
          <li key={i} class="ib-row">
            <span>
              {LINE_NAMES[l.kind]}
              {l.slope !== undefined ? ` ${String(l.slope).replace('.', ',')} %` : ''}
            </span>
            <button
              data-testid={`drainage-line-delete-${i}`}
              onClick={() => s.run('slab.removeDrainageLine', { slabId: slab.id, index: i })}
            >
              Smazat
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function Scuppers({ s, slab }: { s: Session; slab: Slab }) {
  const n = drainageReport(s.model, slab).scuppers.length;
  return (
    <div class="ib-row">
      <span class="muted">Přepady</span>
      <strong data-testid="scupper-count">{n}</strong>
      <button data-testid="scupper-tool" onClick={() => s.setTool('scupper')}>
        Osadit přepad…
      </button>
    </div>
  );
}

function Issues({ s, slab }: { s: Session; slab: Slab }) {
  const issues = slabDrainageIssues(s.model, slab);
  return (
    <ul class="check-list" data-testid="drainage-issues">
      {issues.length === 0 ? (
        <li class="muted">Odvodnění bez varování.</li>
      ) : (
        issues.map((i, k) => (
          <li key={k} data-testid="drainage-issue">
            ⚠ {i.message}
          </li>
        ))
      )}
    </ul>
  );
}

export function SlabDrainageChecks({ s, slab }: { s: Session; slab: Slab }) {
  return (
    <>
      <DrainTypes s={s} />
      <Lines s={s} slab={slab} />
      <Scuppers s={s} slab={slab} />
      <Issues s={s} slab={slab} />
    </>
  );
}
