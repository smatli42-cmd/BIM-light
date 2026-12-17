// Editor razítka (návrh výkresových listů 3.6, V3) = okno jako výkres, jen bez papíru: vlevo nástroje (Výběr,
// Čára, Obdélník, Šrafa, Text z jádra 2D kresby, Kóta, Pole, Logo), uprostřed razítko s vyplněnými poli, vpravo
// panel. Kóty jsou jen pomůcka editoru (tracker a pole čísla kóty: BlockOverlays.tsx).
// Nástroj Pole otevře nabídku *Vložit pole* po skupinách (titleBlock.addField); vlastnosti vybrané kresby
// (text, výška, pero) ukazuje info box vlevo jako u každé 2D kresby. Revize rozhraní R5 (přepínač
// rozhrani-infobox): panel vpravo zmizí, vlastnosti razítka ukáže info box, když nic není vybráno.
import { SurfaceFields } from '../Overlays.tsx';
import { fieldCatalog, type Sheet, type Vec2 } from '@bim-light/core';
import { flag } from '../../flags.ts';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
import { attachBlockCanvas } from './block-canvas.ts';
import { BlockInput } from './block-input.ts';
import { BlockDimEdit, BlockTracker, type DimEdit } from './BlockOverlays.tsx';
import { TitleBlockHead, TitleBlockPanel } from './TitleBlockProps.tsx';
import { attachBlockInput, openBlock, setBlockNames, setBlockPreview } from './sheet-ui.ts';
import { DraftEditButtons } from '../draft-edit/DraftEditButtons.tsx';
import { flag } from '../../flags.ts';
import { StampPalette } from './StampPalette.tsx';
import { active, TOOLS, type ToolDef } from './title-block-tools.ts';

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
    attachBlockInput(s, i);
    const off = attachBlockCanvas(canvas, s, i);
    return () => (off(), attachBlockInput(s, null), s.setTool('select'));
  }, [s, blockId]);
  return { ref, input };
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
  const ui = openBlock(s);
  const pick = (t: ToolDef) => pickTool(s, input, t, setMenu);
  const addField = (key: string) => {
    if (menu) s.run('titleBlock.addField', { titleBlockId: blockId, field: key, at: menu.at });
    setMenu(null);
  };
  return (
    <>
      <TitleBlockHead s={s} blockId={blockId} done={p.done} />
      <div class="elev-body" data-testid="title-block-editor">
        {/* R3: paleta C podle makety vlevo od papíru místo lišty v papíru. */}
        {flag('rozhrani-paleta') && <StampPalette s={s} input={input} pick={pick} />}
        <main class="workspace">
          {!flag('rozhrani-paleta') && <Tools s={s} input={input} pick={pick} />}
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
        {!flag('rozhrani-infobox') && (
          <TitleBlockPanel
            s={s}
            blockId={blockId}
            names={ui?.names ?? false}
            onNames={(v) => setBlockNames(s, v)}
            preview={ui?.preview ?? null}
            onPreview={(f) => setBlockPreview(s, f)}
          />
        )}
      </div>
    </>
  );
}
