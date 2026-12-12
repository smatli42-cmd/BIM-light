// Titulek kresby v okně výkresu (připomínka uživatele 2026-12-12): celý řádek titulku je text s poli – v panelu
// i přepisem na plátně (dvojklik na titulek) uživatel vidí a mění celý řádek včetně čísla a měřítka; vzor
// titulků výkresu; návrat textu a polohy. Každá změna = jeden příkaz = jeden krok Zpět.
import { sheetLook, TITLE_FIELD_NAMES, titleTemplate, type Sheet, type SheetDrawing } from '@bim-light/core';
import { useRef } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import type { TitleEdit } from './SheetCanvas.tsx';

const FIELDS_HINT = `Pole: ${TITLE_FIELD_NAMES.map((f) => `{${f}}`).join(' ')} – smaž, přesuň nebo připiš text.`;

/** Vzor výkresu (bez přepisu kresby): kresba, která ho má, žádný přepis nepotřebuje. */
const lookTemplate = (s: Session) => sheetLook(s.model.display).g.titleTemplate;
const sheetTemplate = (s: Session, sh: Sheet) => sh.titleTemplate ?? lookTemplate(s);

/** Zápis celého řádku: prázdný nebo stejný jako vzor výkresu = bez přepisu. */
function setTitle(s: Session, sh: Sheet, d: SheetDrawing, value: string) {
  const v = value.trim();
  const title = !v || v === sheetTemplate(s, sh) ? null : v;
  if (title !== (d.title ?? null)) s.run('sheet.setDrawingTitle', { sheetId: sh.id, drawingId: d.id, title });
}

function TextRow(p: { label: string; testid: string; value: string; onSet: (v: string) => void }) {
  return (
    <label class="pi-row" title={FIELDS_HINT}>
      <span class="pi-label">{p.label}</span>
      <input
        type="text"
        data-testid={p.testid}
        value={p.value}
        onChange={(e) => {
          p.onSet(e.currentTarget.value);
          e.currentTarget.value = p.value;
        }}
      />
    </label>
  );
}

/** Titulek vybrané kresby v panelu: celý řádek, výchozí text, výchozí poloha. */
export function TitleRows({ s, sh, d }: { s: Session; sh: Sheet; d: SheetDrawing }) {
  const run = (cmd: string, patch: Record<string, unknown>) =>
    s.run(cmd, { sheetId: sh.id, drawingId: d.id, ...patch });
  return (
    <>
      <TextRow
        label="Text titulku"
        testid="sheet-drawing-title"
        value={titleTemplate(s.model, sh, d)}
        onSet={(v) => setTitle(s, sh, d, v)}
      />
      <p class="muted">Titulek přesuneš tahem (Alt = bez přichycení), přepíšeš dvojklikem.</p>
      {d.title && (
        <button
          type="button"
          data-testid="sheet-title-reset-text"
          onClick={() => run('sheet.setDrawingTitle', { title: null })}
        >
          Výchozí text titulku
        </button>
      )}
      {d.titlePos && (
        <button
          type="button"
          data-testid="sheet-title-reset-pos"
          onClick={() => run('sheet.setTitlePos', { pos: null })}
        >
          Vrátit polohu titulku
        </button>
      )}
    </>
  );
}

/** Vzor titulků výkresu (kresby bez vlastního řádku). */
export function TitleTemplateRow({ s, sh }: { s: Session; sh: Sheet }) {
  const set = (v: string) => {
    const t = v.trim() && v.trim() !== lookTemplate(s) ? v.trim() : null;
    if (t !== (sh.titleTemplate ?? null)) s.run('sheet.setTitleTemplate', { sheetId: sh.id, template: t });
  };
  return (
    <TextRow label="Vzor titulků" testid="sheet-title-template" value={sheetTemplate(s, sh)} onSet={set} />
  );
}

/** Přepis celého titulku přímo na plátně: Enter nebo opuštění zapíše, Esc zruší. */
export function TitleEditor(p: { s: Session; sh: Sheet; edit: TitleEdit; done: () => void }) {
  const d = p.sh.drawings.find((x) => x.id === p.edit.id);
  const closed = useRef(false);
  if (!d) return null;
  const close = () => {
    closed.current = true;
    p.done();
  };
  const commit = (v: string) => {
    if (closed.current) return;
    setTitle(p.s, p.sh, d, v);
    close();
  };
  const e = p.edit;
  return (
    <input
      type="text"
      class="sheet-title-edit"
      data-testid="sheet-title-edit"
      title={FIELDS_HINT}
      style={{
        left: `${e.x}px`,
        top: `${e.y}px`,
        minWidth: `${Math.max(e.w, 160)}px`,
        height: `${Math.max(e.h, 22)}px`,
      }}
      value={titleTemplate(p.s.model, p.sh, d)}
      ref={(el) => el?.focus()}
      onBlur={(x) => commit(x.currentTarget.value)}
      onKeyDown={(x) => {
        if (x.key === 'Enter') commit(x.currentTarget.value);
        if (x.key === 'Escape') close();
        x.stopPropagation();
      }}
    />
  );
}
