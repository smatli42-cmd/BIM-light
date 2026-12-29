// Info box výškové kóty (ČSN 01 3420): nástroj = výchozí relativní / absolutní kóta; vybraná kóta = hodnota
// spočítaná z modelu, na co ukazuje, absolutní, praporek pod hranou (v řezu) / značka (v půdorysu), zámek,
// smazání (příkazy levelDim.*, planLevelDim.*).
import {
  elevationText,
  planLevelTexts,
  viewLevelLook,
  rtSourceOf,
  terrainUnder,
  type PlanLevelDimension,
  type RtSource,
} from '@bim-light/core';
import { levelDimDefaults } from '../../session/section-defaults.ts';
import { Check, refLabel, SectionLevelDim, SectionMarkerSelect } from './LevelDimSection.tsx';
import type { Session } from '../../session/session.ts';
import { Section } from './Section.tsx';
import { SectionDimsInfo } from './SectionDimInfo.tsx';
import { Input } from '../kit/Input.tsx';
import { typedNumber } from '../kit/typed-number.ts';

/** Nástroj Výšková kóta: výchozí nastavení nové kóty. */
export function NewLevelDimInfo({ s }: { s: Session }) {
  const d = levelDimDefaults(s);
  return (
    <Section title="Výšková kóta" info="ČSN 01 3420: relativní k ±0,000 nevyplněná, absolutní (Bpv) plná.">
      <p class="muted">
        Jeden klik vloží kótu: v půdorysu na podlahu nebo roh stavby, v okně řezu na hranu nebo úroveň.
      </p>
      <Check
        label="Absolutní kóta (m n. m. Bpv)"
        testid="level-absolute-default"
        checked={d.absolute}
        onSet={(v) => ((d.absolute = v), s.changed())}
      />
      <MarkerSelect
        value={d.marker}
        testid="level-marker-default"
        onPick={(m) => ((d.marker = m), s.changed())}
      />
      <SectionMarkerSelect
        value={d.sectionMarker}
        testid="level-section-marker-default"
        onPick={(m) => ((d.sectionMarker = m), s.changed())}
      />
      <Check
        label="S odkazovou čarou (druhý klik = poloha hodnoty)"
        testid="level-leader-default"
        checked={d.leader}
        onSet={(v) => ((d.leader = v), s.changed())}
      />
      {d.marker === 'circle' && (
        <TerrainFields
          rt={d.rt}
          ut={d.ut}
          prefix="level-default"
          onSet={(patch) => (Object.assign(d, patch), s.changed())}
        />
      )}
    </Section>
  );
}

/** Značka výškové kóty v půdorysu: hodnota v rámečku (hlavní), nebo kroužek s poličkou. */
function MarkerSelect(p: { value: 'box' | 'circle'; testid: string; onPick: (m: 'box' | 'circle') => void }) {
  return (
    <label>
      Značka v půdorysu
      <select
        data-testid={p.testid}
        value={p.value}
        onChange={(e) => p.onPick(e.currentTarget.value as 'box' | 'circle')}
      >
        <option value="box">výška podlahy v rámečku</option>
        <option value="circle">kóta terénu RT / UT (nároží)</option>
      </select>
    </label>
  );
}

/** Vybraná výšková kóta v půdorysu: hodnota, značka, absolutní, zámek. */
function PlanOne({ s, d }: { s: Session; d: PlanLevelDimension }) {
  const upd = (patch: Record<string, unknown>) =>
    s.run('planLevelDim.update', { levelDimId: d.id, ...patch });
  const t = planLevelTexts(s.model, d, viewLevelLook(s.model.display, s.view));
  const terrain = d.marker === 'circle';
  const under = terrain ? terrainUnder(s.model, d) : null;
  return (
    <Section
      title="Výšková kóta"
      info="Rámeček: horní líc desky pod bodem z modelu. Kóta terénu: RT z terénu projektu nebo zadané ručně, UT ručně."
    >
      <div class="ib-row">
        <span class="muted">Hodnota</span>
        <strong data-testid="level-value">{t?.join(' / ') ?? '–'}</strong>
      </div>
      {terrain ? (
        <TerrainFields rt={d.rt ?? null} ut={d.ut ?? null} under={under} prefix="level" onSet={upd} />
      ) : (
        <div class="ib-row">
          <span class="muted">Kótuje</span>
          <span>{refLabel(s, d.ref)}</span>
        </div>
      )}
      <MarkerSelect value={d.marker} testid="level-marker" onPick={(marker) => upd({ marker })} />
      <Check
        label="Absolutní (m n. m. Bpv)"
        testid="level-absolute"
        checked={d.absolute}
        onSet={(v) => upd({ absolute: v })}
      />
      <Check label="Zamknout" testid="level-locked" checked={d.locked} onSet={(v) => upd({ locked: v })} />
    </Section>
  );
}

/**
 * Rostlý a upravený terén (mm k ±0,000); prázdné = neznámý („?“). S terénem v projektu (`under` = jeho výška) má RT
 * volbu „z terénu / ručně“.
 */
function TerrainFields(p: {
  rt: number | null;
  ut: number | null;
  under?: number | null;
  prefix: string;
  onSet: (patch: { rt?: number | null; ut?: number | null; rtSource?: RtSource }) => void;
}) {
  const num = (label: string, key: 'rt' | 'ut', value: number | null) => (
    <label>
      {label}
      <Input
        type="number"
        step={10}
        data-testid={`${p.prefix}-${key}`}
        value={value ?? ''}
        empty
        onChange={(e) => {
          const t = e.currentTarget.value.trim();
          const v = t === '' ? null : typedNumber(t);
          if (v === null || Number.isFinite(v)) p.onSet({ [key]: v });
        }}
      />
    </label>
  );
  return (
    <>
      {typeof p.under === 'number' && (
        <label>
          RT – rostlý terén
          <select
            data-testid={`${p.prefix}-rt-source`}
            value={rtSourceOf(p)}
            onChange={(e) => p.onSet({ rtSource: e.currentTarget.value as RtSource })}
          >
            <option value="terrain">z terénu ({elevationText(p.under)})</option>
            <option value="manual">ručně</option>
          </select>
        </label>
      )}
      {(typeof p.under !== 'number' || p.rt !== null) && num('RT – rostlý terén (mm k ±0,000)', 'rt', p.rt)}
      {num('UT – upravený terén (mm k ±0,000)', 'ut', p.ut)}
    </>
  );
}

/** Vybrané výškové kóty: jedna = úpravy, vždy smazání. */
export function SelectedLevelDimsInfo({ s }: { s: Session }) {
  const ids = s.selection.levelDims.filter((id) => s.model.levelDims[id] || s.model.planLevelDims[id]);
  const dims = s.selection.levelDims.flatMap((id) => s.model.sectionDims[id] ?? []);
  if (!ids.length && !dims.length) return null;
  const section = ids.length === 1 ? s.model.levelDims[ids[0] as string] : undefined;
  const plan = ids.length === 1 ? s.model.planLevelDims[ids[0] as string] : undefined;
  return (
    <>
      {section && <SectionLevelDim key={section.id} s={s} d={section} />}
      {plan && <PlanOne key={plan.id} s={s} d={plan} />}
      {dims.length > 0 && <SectionDimsInfo s={s} dims={dims} />}
      <section>
        <button
          data-testid="level-delete"
          onClick={() => s.run('selection.delete', { levelDimIds: s.selection.levelDims })}
        >
          Smazat <kbd>Del</kbd>
        </button>
      </section>
    </>
  );
}
