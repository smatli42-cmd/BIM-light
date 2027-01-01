// Vikýř v info boxu (prvky stavby 15): u nástroje Vikýř výchozí nastavení nového vikýře a okna v čele;
// u výběru dílu vikýře (stěna, střecha) nastavení celého vikýře, spočítané výšky, zámky a Odpojit / Smazat.
import { dormerOf, WINDOW_TEMPLATES, type Dormer } from '@bim-light/core';
import { dormerDefaults } from '../../session/dormer-defaults.ts';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import { Section } from '../infobox/Section.tsx';
import { DormerFields } from './DormerFields.tsx';
import { openTypeEditor } from '../type-editor/TypeEditorDialog.tsx';
import { DORMERS_TAB } from '../type-editor/member-types/tabs.ts';

const NEW_KEYS = [
  'typeId',
  'front',
  'frontBase',
  'width',
  'frontHeight',
  'roofTo',
  'ridgeDrop',
  'slope',
  'overhangFront',
  'overhangSide',
  'eave',
  'eaveHeight',
  'eaveBoard',
  'eaveMaterialId',
  'flatCeiling',
  'clearHeight',
];
const level = (mm: number) => `${mm >= 0 ? '+' : '−'}${(Math.abs(mm) / 1000).toFixed(3).replace('.', ',')}`;

/** Nástroj Vikýř: nastavení nového vikýře. */
export function NewDormerInfo({ s }: { s: Session }) {
  const d = dormerDefaults(s);
  const set = (key: string, v: unknown) => {
    Object.assign(d, { [key]: v });
    s.changed();
  };
  const windows = WINDOW_TEMPLATES.filter((t) => t.kind === 'window');
  return (
    <Section
      title="Vikýř"
      testid="dormer-new"
      info="Pultový vikýř: čelo, bočnice, střecha vikýře a otvor v hlavní střeše najednou; krov dostane výměny. Skladby dílů určuje typ vikýře."
    >
      <DormerFields model={s.model} values={{ ...d }} keys={NEW_KEYS} testid="dormer-new" on={set} />
      <TypeButton s={s} typeId={d.typeId} />
      <label>
        Okna v čele (počet)
        <NumberInput
          testid="dormer-new-windows"
          value={d.windows}
          rule={{ min: 0, max: 40, whole: true }}
          onSet={(v) => set('windows', v)}
        />
      </label>
      <label>
        Okno
        <select
          data-testid="dormer-new-template"
          value={d.template}
          onChange={(e) => set('template', e.currentTarget.value)}
        >
          <option value="">Podle čela (francouzské / dvoukřídlé)</option>
          {windows.map((t) => (
            <option key={t.key} value={t.key}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <p class="muted">Klikni do roviny střechy – střed čela vikýře.</p>
    </Section>
  );
}

/** Otevře Editor typů na typu vikýře (skladby čela, bočnic a střechy). */
function TypeButton({ s, typeId }: { s: Session; typeId: string }) {
  return (
    <button
      data-testid="dormer-type-edit"
      onClick={() => openTypeEditor(s, s.model.dormerTypes[typeId] ? typeId : DORMERS_TAB)}
    >
      Upravit typ vikýře…
    </button>
  );
}

interface Eave {
  readonly top: number;
  readonly bottom: number;
  readonly warning: string | null;
}

/** Spočítaný dutý okap: spodek podhledu a horní hrana čela nad podlahou, upozornění na okno. */
function EaveLevels({ eave }: { eave: Eave | null | undefined }) {
  if (!eave) return null;
  return (
    <>
      <div class="muted" data-testid="dormer-eave-levels">
        Spodek podhledu okapu {level(eave.bottom)}, horní hrana čela {level(eave.top)}
      </div>
      {eave.warning && (
        <p class="warn" data-testid="dormer-eave-warning">
          {eave.warning}
        </p>
      )}
    </>
  );
}

interface Ceiling {
  readonly on: boolean;
  readonly max: number;
  readonly depth: number;
  readonly face: number;
  readonly warning: string | null;
}

/** Spočítaný rovný podhled: hloubka, jak vzadu končí, a upozornění na jiný podhled v témže místě. */
function CeilingSizes({ ceiling: c }: { ceiling: Ceiling | null | undefined }) {
  if (!c?.on) return null;
  return (
    <>
      <div class="muted" data-testid="dormer-ceiling-sizes">
        Podhled hluboký {c.depth} mm, {c.face ? `čelo vzadu ${c.face} mm` : 'vzadu dojde k šikmině'}, světlá
        výška nejvýš {c.max} mm
      </div>
      {c.warning && (
        <p class="warn" data-testid="dormer-ceiling-warning">
          {c.warning}
        </p>
      )}
    </>
  );
}

/** Vybraný díl vikýře: nastavení celého vikýře. */
function DormerSection({ s, d }: { s: Session; d: Dormer }) {
  const info = s.editor.query('dormer.list', { dormerId: d.id });
  const row = info.ok ? (info.data as Record<string, unknown>[])[0] : undefined;
  const update = (key: string, v: unknown) => s.run('dormer.update', { dormerId: d.id, [key]: v });
  const locked = (row?.['locked'] as string[] | undefined) ?? [];
  return (
    <Section
      title="Vikýř"
      testid="dormer-info"
      info="Díly vikýře se počítají z nastavení; ručně upravený díl se zamkne (Vrátit generátoru ho odemkne)."
    >
      <DormerFields model={s.model} values={{ ...d.settings }} testid="dormer" on={update} />
      <TypeButton s={s} typeId={d.settings.typeId} />
      <label>
        Střed čela od začátku okapu (mm)
        <NumberInput testid="dormer-along" value={d.along} onSet={(v) => update('along', v)} />
      </label>
      {row?.['error'] ? (
        <p class="warn" data-testid="dormer-error">
          {String(row['error'])}
        </p>
      ) : (
        <div class="muted" data-testid="dormer-levels">
          Spodek čela {level(Number(row?.['frontBase'] ?? 0))}, spodní líc krokví nad čelem{' '}
          {level(Number(row?.['frontTop'] ?? 0))}, hloubka {Number(row?.['depth'] ?? 0)} mm
        </div>
      )}
      <EaveLevels eave={row?.['eave'] as Eave | null | undefined} />
      <CeilingSizes ceiling={row?.['ceiling'] as Ceiling | null | undefined} />
      {locked.length > 0 && <p class="muted">Ručně upravené díly: {locked.length}</p>}
      <div class="ib-buttons">
        <button data-testid="dormer-restore" onClick={() => s.run('dormer.restore', { dormerId: d.id })}>
          Vrátit generátoru
        </button>
        <button data-testid="dormer-detach" onClick={() => s.run('dormer.detach', { dormerIds: [d.id] })}>
          Odpojit
        </button>
        <button data-testid="dormer-delete" onClick={() => s.run('dormer.delete', { dormerIds: [d.id] })}>
          Smazat vikýř
        </button>
      </div>
    </Section>
  );
}

/** Vikýř vybraných dílů (jediný vikýř ve výběru). */
export function SelectedDormerInfo({ s }: { s: Session }) {
  const sel = s.selection;
  const ids = [...sel.walls, ...sel.roofs, ...sel.slabOpenings, ...sel.of('ceilingIds')];
  const found = [...new Set(ids.map((id) => dormerOf(s.model, id)).filter((d): d is Dormer => !!d))];
  const d = found.length === 1 ? found[0] : undefined;
  return d ? <DormerSection key={d.id} s={s} d={d} /> : null;
}
