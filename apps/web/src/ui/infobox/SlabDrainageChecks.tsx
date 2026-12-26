// Info box ploché střechy – odvodnění (plocha-strecha P3): typy vpustí, ruční
// dělicí čáry spádu (nástroj Dělicí čára), pojistné přepady (nástroj Přepad) a hlášky kontroly odvodnění.
// Model mění jen příkazy drainType.*, drain.update, slab.*DrainageLine a scupper.place (jako AI).
import {
  DRAIN_KIND_NAMES,
  DRAIN_KINDS,
  drainageReport,
  drainageRules,
  slabDrainageIssues,
  type DrainageLineKind,
  type DrainKind,
  type DrainType,
  type Slab,
} from '@bim-light/core';
import { setDrainageLineKind } from '../../interaction/tools/drainage-line-tool.ts';
import type { Session } from '../../session/session.ts';
import { DeleteUsed } from '../kit/DeleteUsed.tsx';
import { LimitsCard } from '../kit/LimitsCard.tsx';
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

/** Co se stane s vpustmi smazaného typu; null = žádná ho nemá. */
function freed(s: Session, t: DrainType): string | null {
  const n = Object.values(s.model.drains).filter((d) => d.typeId === t.id).length;
  if (!n) return null;
  const text = n === 1 ? 'vpusť zůstane' : n < 5 ? 'vpusti zůstanou' : 'vpustí zůstane';
  return `${n} ${text} bez typu s DN ${t.diameter}.`;
}

/** První volné V1, V2… (po smazání typu by pořadí podle počtu dalo jméno, které už je). */
function nextName(types: readonly DrainType[]): string {
  let n = types.length + 1;
  while (types.some((t) => t.name === `V${n}`)) n++;
  return `V${n}`;
}

function DrainTypes({ s }: { s: Session }) {
  const types = Object.values(s.model.drainTypes);
  const create = () => s.run('drainType.create', { name: nextName(types) });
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
            <DeleteUsed
              what={`typ vpusti ${t.name}`}
              note={freed(s, t)}
              testid={`drain-type-delete-${t.name}`}
              onDelete={() => s.run('drainType.delete', { typeId: t.id })}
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

function DrainageLimits({ s }: { s: Session }) {
  return (
    <div class="btn-row">
      <LimitsCard
        testid="drainage-limits"
        title="Odvodnění střech"
        values={drainageRules(s.model)}
        limits={[
          { key: 'minSlope', label: 'Nejmenší spád ploch', unit: '%' },
          { key: 'minValleySlope', label: 'Nejmenší spád úžlabí', unit: '%' },
          { key: 'clearance', label: 'Vpusť od atiky a prostupu', unit: 'mm' },
          { key: 'areaPerDrain', label: 'Plocha k vpusti DN 100', unit: 'm²' },
        ]}
        onSet={(key, v) => s.run('project.setDrainageRules', { [key]: v })}
      />
    </div>
  );
}

export function SlabDrainageChecks({ s, slab }: { s: Session; slab: Slab }) {
  return (
    <>
      <DrainTypes s={s} />
      <Lines s={s} slab={slab} />
      <Scuppers s={s} slab={slab} />
      <Issues s={s} slab={slab} />
      <DrainageLimits s={s} />
    </>
  );
}
