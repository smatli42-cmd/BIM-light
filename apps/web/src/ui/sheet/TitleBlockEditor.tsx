// Editor razítka (návrh výkresových listů 3.6, V3) = okno jako výkres, jen bez papíru: vlevo nástroje (Výběr,
// Čára, Obdélník, Šrafa, Text z jádra 2D kresby, Kóta, Pole, Logo), uprostřed razítko s vyplněnými poli, vpravo
// panel. Kóty jsou jen pomůcka editoru (tracker a pole čísla kóty: BlockOverlays.tsx).
// Nástroj Pole otevře nabídku *Vložit pole* po skupinách (titleBlock.addField); vlastnosti vybrané kresby
// (text, výška, pero) ukazuje info box vlevo jako u každé 2D kresby.
import { SurfaceFields } from '../Overlays.tsx';
import { fieldCatalog, type Sheet, type SheetFormat, type Vec2 } from '@bim-light/core';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import type { ToolId } from '../../interaction/types.ts';
import { Icon } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';
import { attachBlockCanvas } from './block-canvas.ts';
import { BlockInput, type BlockMode } from './block-input.ts';
import { BlockDimEdit, BlockTracker, type DimEdit } from './BlockOverlays.tsx';
import { TitleBlockHead, TitleBlockPanel } from './TitleBlockProps.tsx';
import { flag } from '../../flags.ts';
import { DraftEditButtons } from '../draft-edit/DraftEditButtons.tsx';

interface ToolDef {
  readonly key: string;
  readonly icon: IconName;
  readonly label: string;
  readonly tool?: ToolId;
  readonly mode: BlockMode;
}

const TOOLS: readonly ToolDef[] = [
  {
    key: 'select',
    icon: 'select',
    label: 'Výběr (klik vybere, tah úchytu posune bod)',
    tool: 'select',
    mode: 'draft',
  },
  { key: 'line', icon: 'draft-line', label: 'Čára', tool: 'draftLine', mode: 'draft' },
  { key: 'rect', icon: 'rect', label: 'Obdélník', tool: 'draftRect', mode: 'draft' },
  { key: 'hatch', icon: 'hatch', label: 'Šrafa / výplň', tool: 'draftHatch', mode: 'draft' },
  {
    key: 'text',
    icon: 'draft-text',
    label: 'Text (pole piš {Název pole})',
    tool: 'draftText',
    mode: 'draft',
  },
  {
    key: 'dim',
    icon: 'dimension',
    label: 'Kóta: klik na bod nebo okraj, na druhý, třetí klik umístí (jen pomůcka, netiskne se)',
    mode: 'dim',
  },
  { key: 'field', icon: 'card', label: 'Pole: klik = Vložit pole', mode: 'field' },
  { key: 'logo', icon: 'paper', label: 'Logo: tah = obdélník loga', mode: 'logo' },
];

function active(s: Session, input: BlockInput | null): string {
  if (input && input.mode !== 'draft') return input.mode;
  return TOOLS.find((t) => t.tool === s.tool.id)?.key ?? 'select';
}

function Tools({ s, input, pick }: { s: Session; input: BlockInput | null; pick: (t: ToolDef) => void }) {
  const on = active(s, input);
  return (
    <div class="elev-tools" data-testid="title-block-tools">
      {TOOLS.map((t) => (
        <button
          key={t.key}
          class={on === t.key ? 'on' : ''}
          data-testid={`title-block-tool-${t.key}`}
          aria-pressed={on === t.key}
          title={t.label}
          onClick={() => pick(t)}
        >
          <Icon name={t.icon} size={20} />
        </button>
      ))}
      <DraftEditButtons
        s={s}
        pick={(tool) => pick({ key: tool, icon: 'select', label: '', tool, mode: 'draft' })}
      />
    </div>
  );
}

/** Nabídka *Vložit pole* po skupinách u místa kliku. */
function FieldMenu(p: { s: Session; at: Vec2; pick: (key: string) => void; close: () => void }) {
  return (
    <div
      class="menu field-menu"
      data-testid="title-block-field-menu"
      style={{ left: `${p.at.x + 8}px`, top: '0.5rem' }}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div class="menu-title">Vložit pole</div>
      {fieldCatalog(p.s.model).map((g) => (
        <div key={g.key}>
          <div class="menu-title muted">{g.label}</div>
          {g.fields.map((f) => (
            <button key={f.key} data-testid={`title-block-field-${f.key}`} onClick={() => p.pick(f.key)}>
              {f.label}
            </button>
          ))}
        </div>
      ))}
      <button onClick={p.close}>Zavřít</button>
    </div>
  );
}

type Menu = { screen: Vec2; at: Vec2 } | null;

/** Vstup editoru navázaný na plátno; `sheet` čte vždy aktuální výkres. */
function useBlockInput(
  s: Session,
  blockId: string,
  sheet: Sheet | null,
  setMenu: (m: Menu) => void,
  setDim: (d: DimEdit) => void,
) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [input, setInput] = useState<BlockInput | null>(null);
  const sheetRef = useRef(sheet);
  sheetRef.current = sheet;
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const i = new BlockInput(
      s,
      blockId,
      () => sheetRef.current,
      (screen, at) => setMenu({ screen, at }),
    );
    i.onDimEdit = (screen, dimId, value) => setDim({ screen, dimId, value });
    setInput(i);
    const off = attachBlockCanvas(canvas, s, i);
    return () => (off(), s.setTool('select'));
  }, [s, blockId]);
  return { ref, input };
}

/** *Ukázat názvy polí*: stav panelu a vstupu. */
function useNames(s: Session, input: BlockInput | null) {
  const [names, setNames] = useState(false);
  const on = (v: boolean) => {
    setNames(v);
    if (input) input.names = v;
    s.changed();
  };
  return [names, on] as const;
}

/** Náhled razítka na listu (V3b): stav panelu a vstupu, po změně přiblížit na list. */
function useSheetPreview(s: Session, input: BlockInput | null, sheet: Sheet | null) {
  // Celý list (připomínka uživatele 2026-12-13): rovnou formát výkresu, ze kterého se editor otevřel.
  const [preview, setPreview] = useState<SheetFormat | null>(
    () => sheet?.format ?? { key: 'A3', landscape: true },
  );
  useEffect(() => {
    if (!input || input.preview === preview) return;
    input.preview = preview;
    input.refit = true;
    s.changed();
  }, [input]);
  const on = (f: SheetFormat | null) => {
    setPreview(f);
    if (input) {
      input.preview = f;
      input.refit = true;
    }
    s.changed();
  };
  return [preview, on] as const;
}

/** Nástroj z lišty: režim vstupu razítka a nástroj výkresu. */
function pickTool(s: Session, input: BlockInput | null, t: ToolDef, setMenu: (m: Menu) => void) {
  if (!input) return;
  input.mode = t.mode;
  input.dims.picks = [];
  s.setTool(t.tool ?? 'select');
  setMenu(null);
}

/** Editor razítka v okně výkresu; `sheet` dává hodnoty polí výkresu. */
export function TitleBlockEditor(p: { s: Session; blockId: string; sheet: Sheet | null; done: () => void }) {
  const { s, blockId } = p;
  const [menu, setMenu] = useState<Menu>(null);
  const [dim, setDim] = useState<DimEdit>(null);
  const { ref, input } = useBlockInput(s, blockId, p.sheet, setMenu, setDim);
  const [preview, onPreview] = useSheetPreview(s, input, p.sheet);
  const [names, toggleNames] = useNames(s, input);
  const pick = (t: ToolDef) => pickTool(s, input, t, setMenu);
  const addField = (key: string) => {
    if (menu) s.run('titleBlock.addField', { titleBlockId: blockId, field: key, at: menu.at });
    setMenu(null);
  };
  const r7 = flag('rozhrani-editory');
  return (
    <>
      {r7 && <TitleBlockHead s={s} blockId={blockId} done={p.done} />}
      <div class="elev-body" data-testid="title-block-editor">
        <main class="workspace">
          <Tools s={s} input={input} pick={pick} />
          {!r7 && (
            <span class="view-label" data-testid="title-block-label">
              Razítko · {s.model.titleBlocks[blockId]?.name ?? ''}
            </span>
          )}
          <canvas
            ref={ref}
            tabIndex={0}
            class="drawing section-canvas"
            data-testid="title-block-canvas"
            onContextMenu={(e) => e.preventDefault()}
          />
          {menu && <FieldMenu s={s} at={menu.screen} pick={addField} close={() => setMenu(null)} />}
          <BlockTracker input={input} />
          <SurfaceFields s={s} surface={`titleBlock:${blockId}`} />
          <BlockDimEdit
            s={s}
            frame={{ kind: 'titleBlock', id: blockId }}
            edit={dim}
            close={() => setDim(null)}
          />
        </main>
        <TitleBlockPanel
          s={s}
          blockId={blockId}
          names={names}
          onNames={toggleNames}
          preview={preview}
          onPreview={onPreview}
          done={p.done}
        />
      </div>
    </>
  );
}
