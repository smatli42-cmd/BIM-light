// Info box výkresu (revize rozhraní R5, maketa var. A): okno výkresu je aktivní → hlavička výkresu a skupiny
// List (formát, orientace, Nejmenší, kam se vejde), Okraje (obrázek listu s poli kolem), Razítko a Kresby na
// výkrese; otevřený editor razítka → nastavení razítka. Pruh vlastností vpravo v okně výkresu odpadá.
import {
  CUSTOM_FORMAT,
  formatDef,
  overflowNotes,
  SHEET_FORMATS,
  sheetFrame,
  sheetName,
  sheetNumber,
  type Sheet,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { openPdfExport } from '../../session/pdf-export.ts';
import { Button } from '../kit/Button.tsx';
import { NumberInput } from '../NumberInput.tsx';
import { blockOn, selectedDrawing } from '../sheet/sheet-ui.ts';
import { BlockInfo } from './BlockInfo.tsx';
import { formatLabel } from './format-label.ts';
import { Chip, Chips, Group, Groups, InfoHead, Row } from './parts.tsx';
import { sheetSiteView } from '../../session/site-ui.ts';
import { SheetSiteGroups, siteSheetSub } from '../site/site-preset.tsx';
import { BlockGroup, DrawingGroup, DrawingsGroup } from './sheet-groups.tsx';

/** `k` = klíč skupiny: na výkrese situace jsou List a Okraje zavřené pod předvolbou. */
interface Part {
  s: Session;
  sh: Sheet;
  k?: string;
}

function SheetGroup({ s, sh, k = 'list' }: Part) {
  const f = sh.format;
  const fixed = !!formatDef(f.key)?.landscapeOnly;
  const set = (key: string, landscape: boolean) =>
    s.run('sheet.update', { sheetId: sh.id, format: { key, landscape } });
  return (
    <Group s={s} k={k} icon="sheet" title="List" sum={formatLabel(sh.format)}>
      <Row label="Formát">
        <select
          data-testid="sheet-format"
          value={f.key}
          onChange={(e) => set(e.currentTarget.value, f.landscape)}
        >
          {SHEET_FORMATS.map((x) => (
            <option key={x.key} value={x.key}>
              {x.label}
            </option>
          ))}
          {f.key === CUSTOM_FORMAT && <option value={CUSTOM_FORMAT}>vlastní</option>}
        </select>
      </Row>
      <Chips>
        <Chip testid="sheet-landscape" on={f.landscape || fixed} set={() => set(f.key, true)}>
          Na šířku
        </Chip>
        <Chip
          testid="sheet-portrait"
          on={!f.landscape && !fixed}
          disabled={fixed}
          set={() => set(f.key, false)}
        >
          Na výšku
        </Chip>
      </Chips>
      <Button
        testid="sheet-fit-format"
        title="Nejmenší formát, do kterého se vejdou kresby, texty a razítko (poloha u razítka zůstane)"
        onClick={() => s.run('sheet.fitFormat', { sheetId: sh.id })}
      >
        Nejmenší, kam se vejde
      </Button>
      {overflowNotes(s.model, sh.id).map((t) => (
        <p key={t} class="warn" data-testid="sheet-overflow">
          {t}
        </p>
      ))}
    </Group>
  );
}

/** „vlevo 20, jinde 10 mm“; všude stejně „všude 10 mm“; jinak všechny čtyři. */
export function frameSummary(f: { top: number; bottom: number; left: number; right: number }): string {
  const { top, bottom, left, right } = f;
  if (top === bottom && bottom === left && left === right) return `všude ${top} mm`;
  if (top === bottom && bottom === right) return `vlevo ${left}, jinde ${top} mm`;
  return `nahoře ${top}, dole ${bottom}, vlevo ${left}, vpravo ${right} mm`;
}

/** Obrázek listu s okrajem (vlevo širší, vazba) a razítkem v pravém dolním rohu rámečku. */
const SheetPicture = () => (
  <svg viewBox="0 0 120 86" aria-hidden="true">
    <rect class="ib5-sheet" x="0.5" y="0.5" width="119" height="85" />
    <path class="ib5-margin" fill-rule="evenodd" d="M0 0H120V86H0ZM14 6V80H113V6Z" />
    <rect class="ib5-frame" x="14" y="6" width="99" height="74" />
    <rect class="ib5-block" x="70" y="58" width="43" height="22" />
  </svg>
);

function FrameGroup({ s, sh, k = 'okr' }: Part) {
  const fr = sheetFrame(sh);
  const set = (patch: Record<string, unknown>) => s.run('sheet.setFrame', { sheetIds: [sh.id], ...patch });
  const num = (key: 'top' | 'bottom' | 'left' | 'right', label: string, cls = '') => (
    <label class={`num ${cls}`}>
      {label}
      <NumberInput value={fr[key]} testid={`sheet-frame-${key}`} onSet={(v) => set({ [key]: v })} />
    </label>
  );
  return (
    <Group s={s} k={k} icon="rect" title="Okraje" sum={frameSummary(fr)}>
      <div class="ib5-around" data-testid="sheet-frame">
        {num('top', 'Nahoře', 'ar-t')}
        {num('left', 'Vlevo')}
        <SheetPicture />
        {num('right', 'Vpravo')}
        {num('bottom', 'Dole', 'ar-t')}
      </div>
      <Row label="Pero rámu">
        <select
          data-testid="sheet-frame-pen"
          value={fr.pen ?? ''}
          onChange={(e) => set({ pen: e.currentTarget.value ? Number(e.currentTarget.value) : null })}
        >
          <option value="">podle grafiky listu</option>
          {[1, 2, 3, 4, 5, 6, 7].map((n) => (
            <option key={n} value={n}>
              pero {n}
            </option>
          ))}
        </select>
      </Row>
      <Row label="Rámeček">
        <input
          type="checkbox"
          data-testid="sheet-frame-visible"
          checked={!fr.hidden}
          onChange={(e) => set({ visible: e.currentTarget.checked })}
        />
      </Row>
      <Row label="Ořez listu">
        <input
          type="checkbox"
          data-testid="sheet-frame-trim"
          checked={fr.trimMarks}
          onChange={(e) => set({ trimMarks: e.currentTarget.checked })}
        />
      </Row>
    </Group>
  );
}

export function SheetInfo({ s, sh }: { s: Session; sh: Sheet }) {
  if (blockOn(s, sh.id)) return <BlockInfo s={s} />;
  const n = sheetNumber(s.model, sh);
  const d = sh.drawings.find((x) => x.id === selectedDrawing(s, sh.id));
  // Výkres situace (makety C.1 až C.3): nejdřív pohled a jeho předvolba, pod tím list a razítko.
  const site = sheetSiteView(s.model, sh);
  const ofSite = site && (!d || (d.source.kind === 'view' && d.source.id === site.id));
  const pdf = (
    <Button testid="sheet-export-pdf" onClick={() => openPdfExport(s, [sh.id])}>
      Exportovat PDF…
    </Button>
  );
  if (ofSite)
    return (
      <>
        <InfoHead icon="site" title={sheetName(s.model, sh)} sub={siteSheetSub(s, sh.id)} />
        <Groups>
          <SheetSiteGroups s={s} v={site} />
          {d && <DrawingGroup s={s} sh={sh} d={d} />}
          <SheetGroup s={s} sh={sh} k="sit-list" />
          <FrameGroup s={s} sh={sh} k="sit-okr" />
          <BlockGroup s={s} sh={sh} />
          <DrawingsGroup s={s} sh={sh} />
        </Groups>
        {pdf}
      </>
    );
  return (
    <>
      <InfoHead
        icon="sheet"
        title={`${n ? `${n} ` : ''}${sheetName(s.model, sh)}`}
        sub={d ? 'výkres · vybraná kresba' : 'výkres · nic nevybráno'}
      >
        {pdf}
      </InfoHead>
      <Groups>
        {d && <DrawingGroup s={s} sh={sh} d={d} />}
        <SheetGroup s={s} sh={sh} />
        <FrameGroup s={s} sh={sh} />
        <BlockGroup s={s} sh={sh} />
        <DrawingsGroup s={s} sh={sh} />
      </Groups>
    </>
  );
}
