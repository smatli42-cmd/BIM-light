// Střešní okno v info boxu (návrh střešních oken 3.6): u nástroje výchozí nastavení nového okna (typ /
// šablona, výška spodní hrany, ukotvení, pole mezi krokvemi); u vybraného okna typ, výška spodní a horní
// hrany, sklon, ukotvení, Do pole mezi krokve a Smazat. Každá změna = příkaz roofWindow.* (Zpět).
import { parseNumber, ROOF_WINDOW_TEMPLATES, type SlabOpening } from '@bim-light/core';
import { roofWindowDefaults, roofWindowTypeValue } from '../../session/roof-window-defaults.ts';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import { Check } from '../infobox/LevelDimSection.tsx';
import { Section } from '../infobox/Section.tsx';
import { openTypeEditor } from '../type-editor/TypeEditorDialog.tsx';

interface RoofWindowRow {
  id: string;
  sill: number;
  head: number;
  slope: number;
  code: string | null;
  tag: string | null;
  typeId: string | null;
  anchor: 'height' | 'plan';
  inRafterBay: boolean;
  warnings: string[];
}

/** Typy střešních oken projektu a šablony (hodnota = id typu, nebo klíč šablony). */
function typeOptions(s: Session) {
  const own = Object.values(s.model.windowTypes).filter((t) => t.roof);
  const used = new Set(own.map((t) => t.library?.itemId));
  return [
    ...own.map((t) => ({ value: t.id, label: `${t.mark} – ${t.name}` })),
    ...ROOF_WINDOW_TEMPLATES.filter((t) => !used.has(t.key)).map((t) => ({ value: t.key, label: t.name })),
  ];
}

function TypeSelect(p: { s: Session; value: string; testid: string; onPick: (v: string) => void }) {
  return (
    <label>
      Typ
      <select data-testid={p.testid} value={p.value} onChange={(e) => p.onPick(e.currentTarget.value)}>
        {typeOptions(p.s).map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function AnchorSelect(p: {
  value: 'height' | 'plan';
  testid: string;
  onPick: (v: 'height' | 'plan') => void;
}) {
  return (
    <label>
      Při změně střechy drží
      <select
        data-testid={p.testid}
        value={p.value}
        onChange={(e) => p.onPick(e.currentTarget.value as 'height' | 'plan')}
      >
        <option value="height">výšku spodní hrany</option>
        <option value="plan">polohu ve střeše</option>
      </select>
    </label>
  );
}

/** Nástroj Střešní okno: nastavení nového okna. */
export function NewRoofWindowInfo({ s }: { s: Session }) {
  const d = roofWindowDefaults(s);
  const set = (patch: Partial<typeof d>) => {
    Object.assign(d, patch);
    s.changed();
  };
  return (
    <Section
      title="Střešní okno"
      testid="roof-window-new"
      info="Okno kolmo do roviny střechy: otvor s ostěním (nahoře vodorovně, dole svisle), krov dostane výměny."
    >
      <TypeSelect
        s={s}
        value={roofWindowTypeValue(s, d.type)}
        testid="roof-window-new-type"
        onPick={(type) => set({ type })}
      />
      <label>
        Spodní hrana nad podlažím (mm, prázdné = okno v bodě kliku)
        <input
          data-testid="roof-window-new-sill"
          key={d.sill ?? ''}
          defaultValue={d.sill === null ? '' : String(d.sill)}
          placeholder="z bodu kliku"
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            const v = parseNumber(e.currentTarget.value);
            set({ sill: Number.isFinite(v) && v > 0 ? v : null });
          }}
        />
      </label>
      <AnchorSelect value={d.anchor} testid="roof-window-new-anchor" onPick={(anchor) => set({ anchor })} />
      <Check
        label="Do pole mezi krokve"
        testid="roof-window-new-fit"
        checked={d.fitRafters}
        onSet={(fitRafters) => set({ fitRafters })}
      />
      <p class="muted">Klikni do šikmé roviny střechy – střed okna v bodě kliku.</p>
    </Section>
  );
}

function rowOf(s: Session, id: string): RoofWindowRow | undefined {
  const q = s.editor.query('roofWindow.list', {});
  return q.ok ? (q.data as RoofWindowRow[]).find((r) => r.id === id) : undefined;
}

/** Vybrané střešní okno (jedno). */
export function SelectedRoofWindow({ s, o }: { s: Session; o: SlabOpening }) {
  const r = rowOf(s, o.id);
  if (!r) return null;
  const update = (p: Record<string, unknown>) => s.run('roofWindow.update', { id: o.id, ...p });
  return (
    <section data-testid="sel-roof-window">
      <h2>
        Střešní okno {r.tag ?? ''} {r.code ? `(${r.code})` : ''}
      </h2>
      <TypeSelect
        s={s}
        value={r.typeId ?? ''}
        testid="roof-window-type"
        onPick={(v) => update(s.model.windowTypes[v] ? { typeId: v } : { template: v })}
      />
      <label>
        Spodní hrana nad podlažím (mm)
        <NumberInput testid="roof-window-sill" value={r.sill} onSet={(sill) => update({ sill })} />
      </label>
      <div class="ib-row">
        <span class="muted">Horní hrana / sklon</span>
        <span data-testid="roof-window-head">
          {r.head} mm / {r.slope}°
        </span>
      </div>
      <AnchorSelect value={r.anchor} testid="roof-window-anchor" onPick={(anchor) => update({ anchor })} />
      {r.warnings.map((w) => (
        <p key={w} class="warn" data-testid="roof-window-warning">
          {w}
        </p>
      ))}
      <button
        data-testid="roof-window-fit"
        disabled={r.inRafterBay === false}
        onClick={() => s.run('roofWindow.fitRafters', { id: o.id })}
      >
        Do pole mezi krokve
      </button>
      <Actions s={s} o={o} r={r} />
    </section>
  );
}

/** Upravit typ v editoru, Smazat. */
function Actions({ s, o, r }: { s: Session; o: SlabOpening; r: RoofWindowRow }) {
  return (
    <>
      {r.typeId && (
        <button data-testid="roof-window-edit-type" onClick={() => openTypeEditor(s, r.typeId as string)}>
          Upravit typ v editoru…
        </button>
      )}
      {o.fill?.tagOffset && (
        <button
          data-testid="roof-window-tag-reset"
          onClick={() => s.run('opening.setTagOffset', { openingIds: [o.id], offset: null })}
        >
          Popis na výchozí místo
        </button>
      )}
      <button
        data-testid="roof-window-delete"
        onClick={() => s.run('selection.delete', { slabOpeningIds: [o.id] })}
      >
        Smazat <kbd>Del</kbd>
      </button>
    </>
  );
}
