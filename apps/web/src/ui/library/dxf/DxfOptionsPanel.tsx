// Volby importu DXF (Z4): název, jednotky, druh, kategorie, bod vložení a velikost (poměr nebo cílový rozměr).
import { dxfUnits, type BlockUnits, type DxfBase, type DxfUnit } from '@bim-light/core';
import type { ComponentChildren } from 'preact';
import { dxfName, setDxfImport, type DxfImportUi, type DxfPreview } from '../../../session/dxf-import.ts';
import type { Session } from '../../../session/session.ts';
import { NumberInput } from '../../NumberInput.tsx';

const UNITS: readonly (readonly [DxfUnit, string])[] = [
  ['mm', 'milimetry'],
  ['cm', 'centimetry'],
  ['dm', 'decimetry'],
  ['m', 'metry'],
  ['in', 'palce'],
  ['ft', 'stopy'],
];
const KINDS: readonly (readonly [BlockUnits, string])[] = [
  ['model', 'Modelová – skutečná velikost'],
  ['paper', 'Výkresová – pevná na papíře'],
];
const BASES: readonly (readonly [DxfBase | '', string])[] = [
  ['', 'Automaticky'],
  ['origin', 'Počátek DXF / bloku'],
  ['bottomCenter', 'Dole uprostřed'],
  ['center', 'Střed'],
  ['bottomLeft', 'Levý dolní roh'],
];

function Select<T extends string>(p: {
  label: string;
  value: T;
  testid: string;
  items: readonly (readonly [T, string])[];
  on: (v: T) => void;
  hint?: ComponentChildren;
}) {
  return (
    <label>
      {p.label}
      <select data-testid={p.testid} value={p.value} onChange={(e) => p.on(e.currentTarget.value as T)}>
        {p.items.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
      {p.hint}
    </label>
  );
}

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Cílový rozměr jedné značky; se zámkem druhý rozměr dopočítá poměr stran. */
function TargetSize({ s, ui, prev }: { s: Session; ui: DxfImportUi; prev: DxfPreview }) {
  if (!prev.ok) return null;
  const set = (side: 'width' | 'height', v: number) => {
    const other = side === 'width' ? 'height' : 'width';
    setDxfImport(s, { factor: 1, [side]: v, [other]: ui.keepRatio ? null : r1(prev[other]) });
  };
  return (
    <>
      <label>
        Šířka [mm]
        <NumberInput
          testid="dxf-width"
          value={r1(prev.width)}
          rule="positive"
          onSet={(v) => set('width', v)}
        />
      </label>
      <label>
        Výška [mm]
        <NumberInput
          testid="dxf-height"
          value={r1(prev.height)}
          rule="positive"
          onSet={(v) => set('height', v)}
        />
      </label>
      <label class="dxf-check">
        <input
          type="checkbox"
          data-testid="dxf-ratio"
          checked={ui.keepRatio}
          onChange={() =>
            setDxfImport(s, {
              keepRatio: !ui.keepRatio,
              ...(!ui.keepRatio && ui.width !== null && { height: null }),
            })
          }
        />
        Zachovat poměr stran
      </label>
    </>
  );
}

function Size({ s, ui, prev }: { s: Session; ui: DxfImportUi; prev: DxfPreview }) {
  const single = ui.blocks.length === 1 && ui.blocks[0] === ui.active;
  return (
    <>
      <h4>Velikost</h4>
      <label>
        Poměr
        <NumberInput
          testid="dxf-factor"
          value={ui.factor}
          rule="positive"
          onSet={(v) => setDxfImport(s, { factor: v, width: null, height: null })}
        />
      </label>
      {single ? (
        <TargetSize s={s} ui={ui} prev={prev} />
      ) : (
        <p class="muted">
          Cílový rozměr jde zadat, když je zaškrtnutá jediná značka. Poměr platí pro všechny.
        </p>
      )}
    </>
  );
}

export function DxfOptionsPanel({ s, ui, prev }: { s: Session; ui: DxfImportUi; prev: DxfPreview }) {
  const { guessed } = dxfUnits(ui.drawing);
  const cats = Object.values(s.model.symbolCategories)
    .filter((c) => c.kind === ui.kind)
    .sort((a, b) => a.order - b.order);
  const custom = cats.find((c) => c.name === 'Vlastní')?.id ?? '';
  const resize = { width: null, height: null };
  return (
    <aside class="dxf-opts fields">
      {ui.blocks.length === 1 && (
        <label>
          Název
          <input
            data-testid="dxf-name"
            value={dxfName(ui)}
            onInput={(e) => setDxfImport(s, { name: e.currentTarget.value })}
          />
        </label>
      )}
      <Select
        label="Jednotky výkresu"
        testid="dxf-units"
        value={ui.units}
        items={UNITS}
        on={(units) => setDxfImport(s, { units, ...resize })}
        hint={
          guessed && <span class="muted">Soubor je neuvádí – odhad podle rozměru, zkontroluj velikost.</span>
        }
      />
      <Select
        label="Druh"
        testid="dxf-kind"
        value={ui.kind}
        items={KINDS}
        on={(kind) => setDxfImport(s, { kind, category: null })}
        hint={ui.kind === 'paper' && <span class="muted">Malá kresba – zkontroluj, že nejde o předmět.</span>}
      />
      <Select
        label="Kategorie"
        testid="dxf-category"
        value={ui.category ?? custom}
        items={cats.map((c) => [c.id, c.name] as const)}
        on={(category) => setDxfImport(s, { category })}
      />
      <Select
        label="Bod vložení"
        testid="dxf-base"
        value={ui.base ?? ''}
        items={BASES}
        on={(b) => setDxfImport(s, { base: b || null })}
      />
      <Size s={s} ui={ui} prev={prev} />
    </aside>
  );
}
