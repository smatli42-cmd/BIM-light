// Razítko výkresu v panelu výkresu a panel editoru razítka (návrh výkresových listů 3.6, V3): výběr razítka
// (vestavěná + vlastní), *Upravit razítko* (vestavěné se nejdřív duplikuje – jeden krok Zpět), v editoru
// název, rozměr, *ukázat názvy polí*, logo, Duplikovat, Smazat, Hotovo. Každá změna = jeden příkaz.
import {
  isBuiltinBlock,
  titleBlockChoices,
  titleBlockName,
  type Sheet,
  type SheetFormat,
  type TitleBlock,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import { NewBlockButton, SheetPreviewRow } from './BlockV3b.tsx';
import { Button } from '../kit/Button.tsx';
import { EditorHead } from '../kit/EditorHead.tsx';
import { MenuItem } from '../kit/Menu.tsx';
import { flag } from '../../flags.ts';

/** Řádek Razítko v panelu výkresu: výběr a tlačítko Upravit. */
export function SheetBlockRow(p: { s: Session; sh: Sheet; onEdit: (id: string) => void }) {
  const { s, sh } = p;
  const edit = () => {
    if (!isBuiltinBlock(sh.titleBlockId)) return p.onEdit(sh.titleBlockId);
    const name = `${titleBlockName(s.model, sh.titleBlockId)} – vlastní`;
    const r = s.run('titleBlock.duplicate', { sourceId: sh.titleBlockId, name, sheetId: sh.id });
    const id = r.ok ? r.created?.[0] : undefined;
    if (id) p.onEdit(id);
  };
  return (
    <div class="pi-block-pick">
      <label class="pi-label" for={`sheet-block-${sh.id}`}>
        Razítko
      </label>
      <select
        id={`sheet-block-${sh.id}`}
        data-testid="sheet-title-block"
        value={sh.titleBlockId}
        onChange={(e) => s.run('sheet.update', { sheetId: sh.id, titleBlockId: e.currentTarget.value })}
      >
        {titleBlockChoices(s.model).map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
      </select>
      <div class="btn-row">
        <Button
          testid="sheet-title-block-edit"
          title="Vestavěné razítko se nejdřív zkopíruje do vlastního razítka projektu"
          onClick={edit}
        >
          Upravit
        </Button>
        <NewBlockButton s={s} sh={sh} onEdit={p.onEdit} />
      </div>
    </div>
  );
}

type Upd = (patch: Record<string, unknown>) => void;

/** Název a rozměry razítka. */
function BlockSize({ b, upd }: { b: TitleBlock; upd: Upd }) {
  return (
    <>
      <label class="pi-row">
        <span class="pi-label">Název</span>
        <input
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

/** Posun celého razítka od pravého dolního rohu rámečku (V3b; také tah za obrys razítka v editoru). */
function BlockOffset({ b, upd }: { b: TitleBlock; upd: Upd }) {
  const o = b.offset ?? { x: 0, y: 0 };
  return (
    <>
      <label
        class="pi-row"
        title="Od pravého dolního rohu rámečku; záporné = doleva. Také tah za obrys razítka."
      >
        <span class="pi-label">Od rohu vodorovně (mm)</span>
        <NumberInput value={o.x} testid="title-block-offset-x" onSet={(x) => upd({ offset: { ...o, x } })} />
      </label>
      <label class="pi-row">
        <span class="pi-label">Od rohu svisle (mm)</span>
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

/** Záhlaví editoru razítka v rámečku R7 (přepínač rozhrani-editory): Další ▾ (duplikovat, smazat), Hotovo. */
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
          <MenuItem label="Smazat razítko" testid="title-block-delete" onClick={() => (close(), del())} />
        </>
      )}
      onDone={done}
      doneTestid="title-block-done"
    />
  );
}

function BlockActions({ s, blockId, done }: { s: Session; blockId: string; done: () => void }) {
  if (flag('rozhrani-editory')) return null;
  const { dup, del } = actions(s, blockId, done);
  return (
    <footer class="elev-props-section dlg-foot">
      <div class="dlg-foot-start">
        <Button testid="title-block-duplicate" onClick={dup}>
          Duplikovat
        </Button>
        <Button kind="danger" testid="title-block-delete" onClick={del}>
          Smazat razítko
        </Button>
      </div>
      <div class="dlg-foot-end">
        <Button kind="primary" testid="title-block-done" onClick={done}>
          Hotovo
        </Button>
      </div>
    </footer>
  );
}

/** Panel editoru razítka. */
export function TitleBlockPanel(p: {
  s: Session;
  blockId: string;
  names: boolean;
  onNames: (v: boolean) => void;
  preview: SheetFormat | null;
  onPreview: (f: SheetFormat | null) => void;
  done: () => void;
}) {
  const { s, blockId } = p;
  const b = s.model.titleBlocks[blockId];
  if (!b) return null;
  const upd: Upd = (patch) => s.run('titleBlock.update', { titleBlockId: blockId, ...patch });
  return (
    <aside class="elev-props infobox pi-props" data-testid="title-block-props">
      <div class="elev-props-head">Razítko</div>
      <section class="elev-props-section">
        <BlockSize b={b} upd={upd} />
        <BlockOffset b={b} upd={upd} />
        <SheetPreviewRow value={p.preview} on={p.onPreview} />
        <label class="pi-row">
          <span class="pi-label">Ukázat názvy polí</span>
          <input
            type="checkbox"
            data-testid="title-block-names"
            checked={p.names}
            onChange={(e) => p.onNames(e.currentTarget.checked)}
          />
        </label>
        <p class="muted">
          Logo: nástroj Logo nakreslí obdélník, obrázek se bere z ⌂ Informace o projektu › Zpracovatel › Logo.
        </p>
        {b.logo && (
          <Button kind="danger" small testid="title-block-logo-remove" onClick={() => upd({ logo: null })}>
            Bez loga
          </Button>
        )}
        <p class="muted">
          Pole: nástroj Pole, nebo v textu napiš {'{Název pole}'}. Žlutě = pole bez hodnoty (jen na
          obrazovce).
        </p>
      </section>
      <BlockActions s={s} blockId={blockId} done={p.done} />
    </aside>
  );
}
