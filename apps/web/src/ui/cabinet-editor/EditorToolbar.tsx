// Lišta ikon editoru skříně nad pohledem (připomínka uživatele 2026-12-11 / 6): dělení, obsah přihrádky,
// sloučit / srovnat, pant čela, úchytka, kóta, smazat a zámek. Ikona působí na výběr (nic nevybráno = celá skříň); počet
// dílů, polic a zásuvek určí malé políčko, opakovaný klik na Police / Zásuvky přidá další.
import { fitFillers } from '../cabinet/CabinetFillers.tsx';
import {
  DOOR_OVERLAYS,
  laidSpaces,
  OVERLAY_NAMES,
  type Cabinet,
  type CabinetHandleKind,
  type DoorOverlay,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import { pickedBoardsOf } from '../../session/cabinet-board.ts';
import { dimToolOn, toggleDimTool } from '../../session/cabinet-dim-tool.ts';
import type { Session } from '../../session/session.ts';
import { IconButton } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';
import * as act from './editor-actions.ts';
import { PaletteBar } from './PaletteBar.tsx';
import { doubleBars, fixedShelf } from './shelf-actions.ts';
import { TemplatePick } from './TemplatePick.tsx';

interface Tool {
  icon: IconName;
  label: string;
  testid: string;
  run: (e: MouseEvent) => void;
  pressed?: boolean;
}

const t = (
  icon: IconName,
  label: string,
  testid: string,
  run: (e: MouseEvent) => void,
  pressed?: boolean,
): Tool => ({
  icon,
  label,
  testid,
  run,
  ...(pressed !== undefined && { pressed }),
});

function structure(s: Session, c: Cabinet, n: number, frontOnly: act.SplitMode): Tool[] {
  return [
    t('cab-split-cols', `Rozdělit svisle na ${n}`, 'tb-split-cols', () =>
      act.split(s, c, 'cols', n, frontOnly),
    ),
    t('cab-split-rows', `Rozdělit vodorovně na ${n}`, 'tb-split-rows', () =>
      act.split(s, c, 'rows', n, frontOnly),
    ),
    t('cab-merge', 'Sloučit dělení', 'tb-merge', () => act.merge(s, c)),
    t('cab-equal', 'Srovnat na stejné', 'tb-equal', () => act.equal(s, c)),
  ];
}

function content(s: Session, c: Cabinet, n: number): Tool[] {
  const set = (patch: Record<string, unknown>) => () => act.setContent(s, c, patch);
  return [
    t(
      'cab-shelves',
      `Nastavitelná police (na kolících v řadě děr po 32 mm): klik přidá, Shift + klik ubere (první klik ${n})`,
      'tb-shelves',
      (e) => act.shelves(s, c, n, e.shiftKey),
    ),
    t(
      'cab-shelf-fixed',
      'Pevná police (konstrukční, drží korpus): klik přidá – přihrádku rozdělí, Shift + klik ji ubere',
      'tb-shelf-fixed',
      (e) => fixedShelf(s, c, e.shiftKey),
    ),
    t('cab-door-left', 'Dvířka – závěs vlevo', 'tb-door-left', set({ front: 'door', hinge: 'left' })),
    t('cab-door-right', 'Dvířka – závěs vpravo', 'tb-door-right', set({ front: 'door', hinge: 'right' })),
    t('cab-doors', 'Pár dvířek', 'tb-doors', set({ front: 'doors' })),
    t('cab-drawers', 'Zásuvky: klik přidá jednu, Shift + klik jednu ubere', 'tb-drawers', (e) =>
      act.drawers(s, c, e.shiftKey),
    ),
    t('cab-rail', 'Šatní tyč (další klik odebere)', 'tb-rail', () => act.rail(s, c)),
    t('cab-filler', 'Výplň (čelo bez otevírání)', 'tb-filler', set({ front: 'filler' })),
    t('cab-open', 'Otevřená (bez čela)', 'tb-open', set({ front: 'none' })),
  ];
}

function hinges(s: Session, c: Cabinet): Tool[] {
  const [first] = act.targets(c);
  const sp = first && laidSpaces(c).spaces.find((x) => x.path.join() === first.join())?.panel;
  const ov = (o: DoorOverlay) =>
    t(
      `cab-overlay-${o}`,
      `Pant ${OVERLAY_NAMES[o]}`,
      `tb-overlay-${o}`,
      () => act.setContent(s, c, { overlay: o }),
      !!sp && sp.front !== 'none' && (sp.overlay ?? 'full') === o,
    );
  return DOOR_OVERLAYS.map(ov);
}

function handles(s: Session, c: Cabinet): Tool[] {
  const [first] = act.targets(c);
  const cur = first && laidSpaces(c).spaces.find((x) => x.path.join() === first.join())?.panel.handle;
  const h = (kind: CabinetHandleKind, label: string) =>
    t(`cab-handle-${kind}`, label, `tb-handle-${kind}`, () => act.handle(s, c, kind), cur?.kind === kind);
  return [
    h('bar', `Madlo${cur?.kind === 'bar' ? ` ${cur.length ?? 160} mm` : ''} (další klik = další rozteč)`),
    h('knob', 'Knoflík'),
    h('edge', 'Úchytková lišta po horní hraně čela'),
    h('push', 'Tlačný otvírač (bez úchytky)'),
    t('cab-handle-none', 'Bez úchytky', 'tb-handle-none', () => act.handle(s, c, null)),
  ];
}

function boards(s: Session, c: Cabinet): Tool[] {
  const locked = pickedBoardsOf(c.id).some((id) => c.boards.find((b) => b.id === id)?.locked);
  return [
    t(
      'dimension',
      'Řetězová kóta (klikej body u hran dílců za sebou, od druhého bodu klik mimo dílce nebo Enter usadí kótovací čáru – i daleko mimo skříň; čáru a body vybrané kóty jde přetáhnout; Esc)',
      'tb-dim',
      () => toggleDimTool(s, c.id),
      dimToolOn(c.id),
    ),
    t('cab-dims-reset', 'Obnovit automatické kóty (vrátí smazané kóty pohledu a řezu)', 'tb-dims-reset', () =>
      s.run('cabinet.resetAutoDims', { cabinetId: c.id }),
    ),
    t(
      'cab-fillers',
      'Dolištování: dotáhne lišty vlevo, vpravo a nahoře ke stěně, sousední skříni a stropu (šířky ve vlastnostech skříně)',
      'tb-fillers',
      () => fitFillers(s, c),
    ),
    t(
      'cab-boards-restore',
      'Obnovit smazané dílce (smazaná dvířka, police, záda, sokl… zůstanou smazaná při každé přestavbě, dokud je neobnovíš)',
      'tb-boards-restore',
      () => s.run('cabinet.restoreBoards', { cabinetId: c.id }),
    ),
    t(
      'cab-double',
      'Zdvojit vybranou příčku nebo pevnou polici (další klik vrátí jednu desku; mezera ve vlastnostech dílce)',
      'tb-double',
      () => doubleBars(s, c),
    ),
    t('trash', 'Smazat dílce / kóty / vyprázdnit přihrádku (Delete)', 'tb-delete', () => act.remove(s, c)),
    t(
      'lock',
      'Zámek ruční úpravy (zamknout / odemknout dílce)',
      'tb-lock',
      () => act.toggleLock(s, c),
      locked,
    ),
  ];
}

const tools = (s: Session, c: Cabinet, n: number, frontOnly: act.SplitMode): Tool[][] => [
  structure(s, c, n, frontOnly),
  content(s, c, n),
  hinges(s, c),
  handles(s, c),
  boards(s, c),
];

export function EditorToolbar({ s, c }: { s: Session; c: Cabinet }) {
  const [n, setN] = useState(2);
  const [mode, setMode] = useState<act.SplitMode>('board');
  const toggle = (m: act.SplitMode) => setMode(mode === m ? 'board' : m);
  return (
    <div class="cab-toolbar" role="toolbar" aria-label="Úpravy skříně" data-testid="cab-toolbar">
      <label class="cab-count" title="Počet dílů, polic nebo zásuvek">
        ×
        <input
          type="number"
          min={1}
          max={12}
          data-testid="tb-count"
          value={n}
          onChange={(e) => setN(Math.min(12, Math.max(1, Math.round(Number(e.currentTarget.value) || 2))))}
        />
      </label>
      <IconButton
        icon="cab-front-only"
        label="Rozdělit jen dvířka: Rozdělit pak udělá jen spáru v čele (třeba dvoje dvířka nad sebou), uvnitř nepřibude police ani příčka"
        testid="tb-front-only"
        pressed={mode === 'front'}
        onClick={() => toggle('front')}
      />
      <IconButton
        icon="cab-double"
        label="Dělit dvojitou deskou: Rozdělit pak dá dvě desky vedle sebe (dvě skříně v jednom korpusu, každá s vlastním bokem nebo policí)"
        testid="tb-double-split"
        pressed={mode === 'double'}
        onClick={() => toggle('double')}
      />
      {tools(s, c, n, mode).map((group, i) => (
        <span key={i} class="cab-toolgroup">
          {group.map((t) => (
            <IconButton
              key={t.testid}
              icon={t.icon}
              label={t.label}
              testid={t.testid}
              pressed={t.pressed}
              onClick={t.run}
            />
          ))}
        </span>
      ))}
      <PaletteBar s={s} c={c} />
      <TemplatePick s={s} c={c} />
    </div>
  );
}
