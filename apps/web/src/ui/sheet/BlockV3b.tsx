// Razítko V3b (připomínky uživatele 2026-12-13, přepínač v3b): tlačítko *Nové razítko* (prázdné vlastní razítko
// zadané šířky a výšky rovnou na výkres – titleBlock.create › sheetId) a náhled razítka na listu v editoru
// (A4 / A3, na výšku / na šířku – jen zobrazení, formát dat se nemění). Volby se otevírají levým klikem.
import type { Sheet, SheetFormat } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';

/** *Nové razítko*: klik otevře šířku a výšku, *Vytvořit* založí razítko na výkres a otevře editor. */
export function NewBlockButton(p: { s: Session; sh: Sheet; onEdit: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [size, setSize] = useState({ w: 180, h: 40 });
  const create = () => {
    const r = p.s.run('titleBlock.create', { width: size.w, height: size.h, sheetId: p.sh.id });
    const id = r.ok ? r.created?.[0] : undefined;
    setOpen(false);
    if (id) p.onEdit(id);
  };
  if (!open)
    return (
      <button type="button" data-testid="sheet-title-block-new" onClick={() => setOpen(true)}>
        Nové razítko
      </button>
    );
  return (
    <div class="pi-subform" data-testid="title-block-new-form">
      <label class="pi-row">
        <span class="pi-label">Šířka (mm)</span>
        <NumberInput value={size.w} testid="title-block-new-w" onSet={(w) => setSize({ ...size, w })} />
      </label>
      <label class="pi-row">
        <span class="pi-label">Výška (mm)</span>
        <NumberInput value={size.h} testid="title-block-new-h" onSet={(h) => setSize({ ...size, h })} />
      </label>
      <button type="button" class="primary" data-testid="title-block-new-create" onClick={create}>
        Vytvořit
      </button>
      <button type="button" onClick={() => setOpen(false)}>
        Zrušit
      </button>
    </div>
  );
}

/** Náhled razítka na listu: bez listu, A4 nebo A3; na šířku. */
export function SheetPreviewRow(p: { value: SheetFormat | null; on: (f: SheetFormat | null) => void }) {
  const f = p.value;
  return (
    <>
      <label class="pi-row">
        <span class="pi-label">Náhled na listu</span>
        <select
          data-testid="title-block-preview"
          value={f?.key ?? ''}
          onChange={(e) => {
            const key = e.currentTarget.value;
            p.on(key ? { key, landscape: f?.landscape ?? key === 'A3' } : null);
          }}
        >
          <option value="">bez listu</option>
          <option value="A4">A4</option>
          <option value="A3">A3</option>
        </select>
      </label>
      {f && (
        <label class="pi-row">
          <span class="pi-label">Na šířku</span>
          <input
            type="checkbox"
            data-testid="title-block-preview-landscape"
            checked={f.landscape}
            onChange={(e) => p.on({ ...f, landscape: e.currentTarget.checked })}
          />
        </label>
      )}
    </>
  );
}
