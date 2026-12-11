// Nová skříň od nuly (připomínka uživatele 2026-12-11 – 1): tlačítko „Nová skříň“ v horní liště otevře
// dialog se základními parametry; skříň vznikne příkazem cabinet.create v počátku aktivního podlaží (jde
// i v prázdném projektu bez stěn) a rovnou se otevře editor skříně.
import { parseNumber } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { openCabinetEditor } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import { IconButton } from '../icons/Icon.tsx';
import { CabinetLibrary } from './CabinetLibrary.tsx';

interface Form {
  width: number;
  height: number;
  depth: number;
  thickness: number;
  plinthOn: boolean;
  plinth: number;
  back: boolean;
}

const START: Form = {
  width: 800,
  height: 2000,
  depth: 600,
  thickness: 18,
  plinthOn: true,
  plinth: 80,
  back: true,
};

function Field(p: { label: string; testid: string; value: number; on: (v: number) => void; off?: boolean }) {
  return (
    <label>
      {p.label}
      <input
        data-testid={p.testid}
        disabled={p.off}
        defaultValue={String(p.value)}
        onInput={(e) => {
          const v = parseNumber(e.currentTarget.value);
          if (Number.isFinite(v)) p.on(v);
        }}
      />
    </label>
  );
}

/** Vytvoří skříň z formuláře; vrátí id, nebo null (chybu ukáže hláška). */
export function createCabinet(s: Session, f: Form): string | null {
  const r = s.run('cabinet.create', {
    storeyId: s.storeyId,
    point: { x: 0, y: 0 },
    angle: 0,
    width: f.width,
    height: f.height,
    depth: f.depth,
    thickness: f.thickness,
    plinth: f.plinthOn ? f.plinth : 0,
    back: f.back,
    status: s.options.newStatus,
  });
  return r.ok ? (r.created[0] ?? null) : null;
}

export function NewCabinetDialog({ s, onClose }: { s: Session; onClose: () => void }) {
  const [f, setF] = useState<Form>(START);
  const set = (patch: Partial<Form>) => setF((x) => ({ ...x, ...patch }));
  const create = () => {
    const id = createCabinet(s, f);
    if (!id) return;
    onClose();
    openCabinetEditor(s, id);
  };
  return (
    <div class="dialog-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div class="dialog panel new-cabinet" role="dialog" data-testid="new-cabinet-dialog">
        <div class="find-head">
          <strong>Nová skříň</strong>
          <IconButton icon="close" label="Zavřít" onClick={onClose} />
        </div>
        <p class="muted">Prázdný korpus v počátku podlaží; police, dvířka a zásuvky přidáš v editoru.</p>
        <Fields f={f} set={set} />
        <div class="dialog-buttons">
          <button data-testid="new-cab-create" class="primary" onClick={create}>
            Vytvořit a otevřít editor
          </button>
          <button onClick={onClose}>Zrušit</button>
        </div>
        <CabinetLibrary s={s} onDone={onClose} />
      </div>
    </div>
  );
}

/** Tlačítko v horní liště (za přepínačem nabytek) – vidět bez hledání. */
export function NewCabinetButton({ s }: { s: Session }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        data-testid="new-cabinet"
        title="Nová skříň od nuly – zadat rozměry a otevřít editor"
        onClick={() => setOpen(true)}
      >
        Nová skříň
      </button>
      {open && <NewCabinetDialog s={s} onClose={() => setOpen(false)} />}
    </>
  );
}

function Check(p: { label: string; testid: string; on: boolean; set: (v: boolean) => void }) {
  return (
    <label>
      <input
        type="checkbox"
        data-testid={p.testid}
        checked={p.on}
        onChange={(e) => p.set(e.currentTarget.checked)}
      />
      {p.label}
    </label>
  );
}

function Fields({ f, set }: { f: Form; set: (patch: Partial<Form>) => void }) {
  return (
    <div class="fields">
      <Field label="Šířka (mm)" testid="new-cab-width" value={f.width} on={(v) => set({ width: v })} />
      <Field label="Výška (mm)" testid="new-cab-height" value={f.height} on={(v) => set({ height: v })} />
      <Field label="Hloubka (mm)" testid="new-cab-depth" value={f.depth} on={(v) => set({ depth: v })} />
      <Field
        label="Tloušťka desek (mm)"
        testid="new-cab-thickness"
        value={f.thickness}
        on={(v) => set({ thickness: v })}
      />
      <Check label="Sokl" testid="new-cab-plinth-on" on={f.plinthOn} set={(v) => set({ plinthOn: v })} />
      <Field
        label="Výška soklu (mm)"
        testid="new-cab-plinth"
        value={f.plinth}
        off={!f.plinthOn}
        on={(v) => set({ plinth: v })}
      />
      <Check label="Záda" testid="new-cab-back" on={f.back} set={(v) => set({ back: v })} />
    </div>
  );
}
