// Dialog Import DXF (návrh Značky 2D 9.1 a 9.3; Z4): vlevo bloky souboru s náhledem a zaškrtnutím, uprostřed
// velký náhled aktivního bloku a tabulka čar, vpravo volby. Náhled se mění hned s volbami.
import { isWhole, skippedText, type DxfSource } from '@bim-light/core';
import { useMemo } from 'preact/hooks';
import {
  closeDxfImport,
  dxfImportUi,
  dxfOptions,
  dxfPreview,
  runDxfImport,
  setDxfImport,
  type DxfImportUi,
  type DxfPreview,
} from '../../../session/dxf-import.ts';
import type { Session } from '../../../session/session.ts';
import { Dialog } from '../../kit/Dialog.tsx';
import { useSession } from '../../use-session.ts';
import { SymbolPreview } from '../SymbolPreview.tsx';
import { DxfLines } from './DxfLines.tsx';
import { DxfOptionsPanel } from './DxfOptionsPanel.tsx';

export const sourceName = (block: string) => (isWhole(block) ? 'Celý výkres' : block);
const mm = (v: number) => (v < 100 ? Math.round(v * 10) / 10 : Math.round(v)).toLocaleString('cs');

function SourceRow({ s, ui, src }: { s: Session; ui: DxfImportUi; src: DxfSource }) {
  // Malý náhled se nemění s volbami (jen s výkresem) – soubor může mít stovky bloků.
  const prev = useMemo(
    () =>
      src.error ? null : dxfPreview(s.model, ui.drawing, { blocks: [src.block], units: 'mm', kind: 'model' }),
    [ui.drawing],
  );
  const on = ui.blocks.includes(src.block);
  const toggle = () => {
    const blocks = on ? ui.blocks.filter((b) => b !== src.block) : [...ui.blocks, src.block];
    // Zbude-li jediná zaškrtnutá, okno ukáže ji: její míra jde zadat.
    setDxfImport(s, { blocks, active: (blocks.length === 1 ? blocks[0] : undefined) ?? src.block });
  };
  return (
    <div class={`dxf-src${ui.active === src.block ? ' sel' : ''}`} data-testid={`dxf-src-${src.block}`}>
      <input
        type="checkbox"
        aria-label={`Načíst ${sourceName(src.block)}`}
        checked={on}
        disabled={!prev?.ok}
        onChange={toggle}
      />
      <button type="button" class="dxf-src-btn" onClick={() => setDxfImport(s, { active: src.block })}>
        <span class="dxf-thumb">
          {prev?.ok && <SymbolPreview model={prev.model} blockId={prev.blockId} />}
        </span>
        <span class="dxf-src-text">
          <strong>{sourceName(src.block)}</strong>
          <span class="muted">{src.error ?? (prev?.ok ? `${src.items.length} čar` : 'bez kresby')}</span>
        </span>
      </button>
    </div>
  );
}

function Sources({ s, ui }: { s: Session; ui: DxfImportUi }) {
  const usable = ui.drawing.sources.filter((x) => x.items.length > 0).map((x) => x.block);
  const all = usable.filter((b) => !isWhole(b));
  return (
    <aside class="dxf-side">
      <div class="dxf-side-head">
        <strong>Co načíst</strong>
        <span class="muted">každý blok = značka</span>
      </div>
      {all.length > 1 && (
        <div class="btn-row">
          <button type="button" class="btn btn-sm" onClick={() => setDxfImport(s, { blocks: all })}>
            Všechny bloky
          </button>
          <button type="button" class="btn btn-sm" onClick={() => setDxfImport(s, { blocks: [] })}>
            Žádný
          </button>
        </div>
      )}
      <div class="dxf-list" data-testid="dxf-sources">
        {ui.drawing.sources.map((x) => (
          <SourceRow key={x.block} s={s} ui={ui} src={x} />
        ))}
      </div>
    </aside>
  );
}

function sizeText(ui: DxfImportUi, p: DxfPreview): string {
  if (!p.ok) return '';
  const size = `${mm(p.width)} × ${mm(p.height)} mm`;
  if (ui.kind === 'paper') return `${size} na papíře v každém měřítku`;
  const at = (k: number) => `${mm(p.width / k)} × ${mm(p.height / k)} mm`;
  return `${size} · na papíře 1 : 50 ${at(50)}, 1 : 100 ${at(100)}`;
}

function Main({ s, ui, prev }: { s: Session; ui: DxfImportUi; prev: DxfPreview }) {
  const src = ui.drawing.sources.find((x) => x.block === ui.active);
  const skipped = skippedText(src?.skipped ?? {});
  return (
    <section class="dxf-main">
      <div class="dxf-preview" data-testid="dxf-preview">
        {prev.ok ? (
          <SymbolPreview model={prev.model} blockId={prev.blockId} />
        ) : (
          <p class="muted">{prev.error}</p>
        )}
      </div>
      <p class="dxf-size">
        <strong>{sourceName(ui.active)}</strong> <span data-testid="dxf-size">{sizeText(ui, prev)}</span>
      </p>
      {skipped && (
        <p class="muted dxf-skip" data-testid="dxf-skipped">
          Nenačte se: {skipped}
        </p>
      )}
      <DxfLines s={s} ui={ui} />
    </section>
  );
}

const countText = (n: number) => (n === 1 ? 'Importovat značku' : `Importovat značky (${n})`);

function Body({ s, ui }: { s: Session; ui: DxfImportUi }) {
  const prev = useMemo(() => dxfPreview(s.model, ui.drawing, dxfOptions(ui, [ui.active])), [ui]);
  return (
    <Dialog
      title="Import DXF"
      testid="dxf-import"
      size="lg"
      class="dxf-dialog"
      modal
      enter="outside"
      note={`${ui.file}${ui.drawing.truncated ? ' · soubor je neúplný (chybí konec)' : ''}`}
      onClose={() => closeDxfImport(s)}
      footEnd={
        <>
          <button type="button" class="btn" onClick={() => closeDxfImport(s)}>
            Zrušit
          </button>
          <button
            type="button"
            class="btn primary"
            data-testid="dxf-ok"
            disabled={ui.blocks.length === 0}
            onClick={() => runDxfImport(s)}
          >
            {countText(ui.blocks.length)}
          </button>
        </>
      }
    >
      <div class="dxf-body">
        <Sources s={s} ui={ui} />
        <Main s={s} ui={ui} prev={prev} />
        <DxfOptionsPanel s={s} ui={ui} prev={prev} />
      </div>
    </Dialog>
  );
}

export function DxfImportDialog({ s }: { s: Session }) {
  useSession(s);
  const ui = dxfImportUi(s);
  return ui ? <Body key={ui.content.length} s={s} ui={ui} /> : null;
}
