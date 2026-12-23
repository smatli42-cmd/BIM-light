// Části razítka výkresu (návrh výkresových listů 3.6, V3): *Upravit razítko* (vestavěné se nejdřív duplikuje –
// jeden krok Zpět), název, rozměr a odsazení (info box razítka, R5), záhlaví editoru s Duplikovat, Smazat,
// Hotovo. Každá změna = jeden příkaz.
import { isBuiltinBlock, titleBlockName, type Sheet, type TitleBlock } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import { EditorHead } from '../kit/EditorHead.tsx';
import { MenuItem } from '../kit/Menu.tsx';
import { Input } from '../kit/Input.tsx';

/** Upravit razítko výkresu: vestavěné se nejdřív duplikuje do vlastního (jeden krok Zpět). */
export function editSheetBlock(s: Session, sh: Sheet, onEdit: (id: string) => void) {
  if (!isBuiltinBlock(sh.titleBlockId)) return onEdit(sh.titleBlockId);
  const name = `${titleBlockName(s.model, sh.titleBlockId)} – vlastní`;
  const r = s.run('titleBlock.duplicate', { sourceId: sh.titleBlockId, name, sheetId: sh.id });
  const id = r.ok ? r.created?.[0] : undefined;
  if (id) onEdit(id);
}

export type Upd = (patch: Record<string, unknown>) => void;

/** Název a rozměry razítka. */
export function BlockSize({ b, upd }: { b: TitleBlock; upd: Upd }) {
  return (
    <>
      <label class="pi-row">
        <span class="pi-label">Název</span>
        <Input
          type="text"
          data-testid="title-block-name"
          value={b.name}
          onChange={(e) => upd({ name: e.currentTarget.value })}
        />
      </label>
      <label class="pi-row">
        <span class="pi-label">Šířka (mm)</span>
        <NumberInput value={b.width} testid="title-block-width" onSet={(v) => upd({ width: v })} />
      </label>
      <label class="pi-row">
        <span class="pi-label">Výška (mm)</span>
        <NumberInput value={b.height} testid="title-block-height" onSet={(v) => upd({ height: v })} />
      </label>
    </>
  );
}

/** Posun celého razítka od pravého dolního rohu rámečku (V3b; také tah za obrys razítka v editoru).
 *  Krátké popisky ↔ / ↕ (jednotka mm v bublině), ať se v info boxu R5 vejdou na jeden řádek. */
export function BlockOffset({ b, upd }: { b: TitleBlock; upd: Upd }) {
  const o = b.offset ?? { x: 0, y: 0 };
  return (
    <>
      <label
        class="pi-row"
        title="Od pravého dolního rohu rámečku vodorovně (mm); záporné = doleva. Také tah za obrys razítka."
      >
        <span class="pi-label">Od rohu ↔</span>
        <NumberInput value={o.x} testid="title-block-offset-x" onSet={(x) => upd({ offset: { ...o, x } })} />
      </label>
      <label class="pi-row" title="Od pravého dolního rohu rámečku svisle (mm). Také tah za obrys razítka.">
        <span class="pi-label">Od rohu ↕</span>
        <NumberInput value={o.y} testid="title-block-offset-y" onSet={(y) => upd({ offset: { ...o, y } })} />
      </label>
    </>
  );
}

/** Duplikovat, Smazat, Hotovo. */
function actions(s: Session, blockId: string, done: () => void) {
  const dup = () => {
    const r = s.run('titleBlock.duplicate', { sourceId: blockId });
    if (r.ok) s.toast('Kopie razítka je v seznamu razítek.');
  };
  const del = () => {
    done();
    s.run('titleBlock.delete', { titleBlockId: blockId });
  };
  return { dup, del };
}

/** Záhlaví editoru razítka v rámečku R7: Další ▾ (duplikovat, smazat), Hotovo. */
export function TitleBlockHead({ s, blockId, done }: { s: Session; blockId: string; done: () => void }) {
  const { dup, del } = actions(s, blockId, done);
  return (
    <EditorHead
      icon="paper"
      title={`Razítko · ${s.model.titleBlocks[blockId]?.name ?? ''}`}
      titleTestid="title-block-label"
      more={(close) => (
        <>
          <MenuItem label="Duplikovat" testid="title-block-duplicate" onClick={() => (close(), dup())} />
          <MenuItem
            label="Smazat razítko"
            class="danger"
            testid="title-block-delete"
            onClick={() => (close(), del())}
          />
        </>
      )}
      onDone={done}
      doneTestid="title-block-done"
    />
  );
}
