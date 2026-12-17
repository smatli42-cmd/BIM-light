// Info box editoru razítka (revize rozhraní R5): otevřený editor razítka ve výkresu → hlavička razítka
// a skupiny Rozměr a poloha, Náhled, Logo a pole. Pruh vlastností razítka vpravo v okně odpadá; volby
// náhledu drží stav okna výkresu (sheet-ui.ts), změny razítka příkaz titleBlock.update.
import type { Session } from '../../session/session.ts';
import { SheetPreviewRow } from '../sheet/BlockV3b.tsx';
import { BlockOffset, BlockSize, type Upd } from '../sheet/TitleBlockProps.tsx';
import { openBlock, setBlockNames, setBlockPreview, type BlockUi } from '../sheet/sheet-ui.ts';
import { Button } from '../kit/Button.tsx';
import { Group, Groups, InfoHead, Row } from './parts.tsx';
import { formatLabel } from './format-label.ts';

/** Náhled razítka na listu a názvy polí (stav editoru, ne data projektu). */
function PreviewGroup({ s, ui }: { s: Session; ui: BlockUi }) {
  const sum = ui.preview ? `na listu ${formatLabel(ui.preview)}` : 'jen razítko';
  return (
    <Group s={s} k="raz-nahl" icon="sheet" title="Náhled" sum={sum}>
      <SheetPreviewRow value={ui.preview} on={(f) => setBlockPreview(s, f)} />
      <Row label="Ukázat názvy polí">
        <input
          type="checkbox"
          data-testid="title-block-names"
          checked={ui.names}
          onChange={(e) => setBlockNames(s, e.currentTarget.checked)}
        />
      </Row>
    </Group>
  );
}

/** Logo (odebrat) a návod k polím. */
function FieldsGroup({ s, hasLogo, upd }: { s: Session; hasLogo: boolean; upd: Upd }) {
  return (
    <Group s={s} k="raz-pole" icon="project-info" title="Logo a pole" sum={hasLogo ? 's logem' : 'bez loga'}>
      <p class="ib5-cap">
        Logo: nástroj Logo nakreslí obdélník, obrázek se bere z ⌂ Informace o projektu › Zpracovatel › Logo.
      </p>
      {hasLogo && (
        <Button kind="danger" testid="title-block-logo-remove" onClick={() => upd({ logo: null })}>
          Bez loga
        </Button>
      )}
      <p class="ib5-cap">
        Pole: nástroj Pole, nebo v textu napiš {'{Název pole}'}. Žlutě = pole bez hodnoty (jen na obrazovce).
      </p>
    </Group>
  );
}

export function BlockInfo({ s }: { s: Session }) {
  const ui = openBlock(s);
  const b = ui ? s.model.titleBlocks[ui.blockId] : undefined;
  if (!ui || !b) return null;
  const upd: Upd = (patch) => s.run('titleBlock.update', { titleBlockId: b.id, ...patch });
  return (
    <div data-testid="title-block-props">
      <InfoHead icon="project-info" title={b.name} sub="razítko · úprava" />
      <Groups>
        <Group s={s} k="raz-vel" icon="rect" title="Rozměr a poloha" sum={`${b.width} × ${b.height} mm`}>
          <BlockSize b={b} upd={upd} />
          <BlockOffset b={b} upd={upd} />
        </Group>
        <PreviewGroup s={s} ui={ui} />
        <FieldsGroup s={s} hasLogo={!!b.logo} upd={upd} />
      </Groups>
    </div>
  );
}
