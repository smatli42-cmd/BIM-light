// Lišta ikon editoru skříně nad pohledem (připomínka uživatele 2026-12-11 / 6): dělení, obsah přihrádky,
// sloučit / srovnat, pant čela, úchytka, kóta, smazat a zámek. Ikona působí na výběr (nic nevybráno = celá skříň);
// vkládá se po jedné – klik přidá jednu entitu, Shift + klik jednu ubere (one-actions.ts).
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
import { editorToolOn, selectEditorTool } from '../../session/cabinet-tools.ts';
import { dimToolOn, toggleDimTool } from '../../session/cabinet-dim-tool.ts';
import type { Session } from '../../session/session.ts';
import { IconButton } from '../icons/Icon.tsx';
import type { IconName } from '../icons/paths.ts';
import * as act from './editor-actions.ts';
import * as one from './one-actions.ts';
import { PaletteBar } from './PaletteBar.tsx';
import { doubleBars, fixedShelf } from './shelf-actions.ts';
import { TemplatePick } from './TemplatePick.tsx';
import { FaceToolPick } from './FaceToolPick.tsx';
import { flag } from '../../flags.ts';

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

function structure(s: Session, c: Cabinet, mode: one.SplitMode): Tool[] {
  return [
    t(
      'cab-split-cols',
      'Příčka: klik přidá jednu (přihrádku rozdělí svisle), Shift + klik ji ubere',
      'tb-split-cols',
      (e) => one.split(s, c, 'cols', mode, e.shiftKey),
    ),
    t(
      'cab-split-rows',
      'Rozdělit vodorovně: klik přidá jedno dělení (přihrádku rozdělí na dvě), Shift + klik ho ubere',
      'tb-split-rows',
      (e) => one.split(s, c, 'rows', mode, e.shiftKey),
    ),
    t('cab-merge', 'Sloučit dělení', 'tb-merge', () => act.merge(s, c)),
    t('cab-equal', 'Srovnat na stejné', 'tb-equal', () => act.equal(s, c)),
  ];
}

function content(s: Session, c: Cabinet): Tool[] {
  const set = (patch: Record<string, unknown>) => () => act.setContent(s, c, patch);
  return [
    t(
      'cab-shelves',
      'Nastavitelná police (na kolících v řadě děr po 32 mm): klik přidá jednu, Shift + klik jednu ubere',
      'tb-shelves',
      (e) => one.shelves(s, c, e.shiftKey),
    ),
    t(
      'cab-shelf-fixed',
      'Pevná police (konstrukční, drží korpus): klik přidá – přihrádku rozdělí, Shift + klik ji ubere',
      'tb-shelf-fixed',
      (e) => fixedShelf(s, c, e.shiftKey),
    ),
    t('cab-door-left', 'Dvířka – závěs vlevo', 'tb-door-left', set({ front: 'door', hinge: 'left' })),
    t('cab-door-right', 'Dvířka – závěs vpravo', 'tb-door-right', set({ front: 'door', hinge: 'right' })),
    t(
      'cab-doors',
      'Dvířka: klik přidá jedno křídlo (dvířka → pár), Shift + klik jedno ubere',
      'tb-doors',
      (e) => one.doorLeaf(s, c, e.shiftKey),
    ),
    t('cab-drawers', 'Zásuvky: klik přidá jednu, Shift + klik jednu ubere', 'tb-drawers', (e) =>
      act.drawers(s, c, e.shiftKey),
    ),
    t('cab-rail', 'Šatní tyč: klik přidá, Shift + klik ubere', 'tb-rail', (e) => one.rail(s, c, e.shiftKey)),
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
    t(
      `cab-handle-${kind}`,
      `${label}; Shift + klik úchytku ubere`,
      `tb-handle-${kind}`,
      (e) => one.handleOne(s, c, kind, e.shiftKey),
      cur?.kind === kind,
    );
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
      () => {
        // Zapnutí nástroje vypne ostatní (A1: jeden nástroj, Esc → Vybrat).
        if (flag('atyp-a1') && !dimToolOn(c.id)) selectEditorTool(s, c.id);
        toggleDimTool(s, c.id);
      },
      dimToolOn(c.id),
    ),
    t('cab-dims-reset', 'Obnovit automatické kóty (vrátí smazané kóty pohledu a řezu)', 'tb-dims-reset', () =>
      s.run('cabinet.resetAutoDims', { cabinetId: c.id }),
    ),
    t(
      'cab-fillers',
      'Dolištování: klik dotáhne jednu lištu (vlevo, vpravo, nahoře) ke stěně, sousední skříni nebo stropu, Shift + klik poslední ubere (šířky ve vlastnostech skříně)',
      'tb-fillers',
      (e) => s.toast(one.fillerStep(s, c, e.shiftKey)),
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

const tools = (s: Session, c: Cabinet, mode: one.SplitMode): Tool[][] => [
  structure(s, c, mode),
  content(s, c),
  hinges(s, c),
  handles(s, c),
  boards(s, c),
];

export function EditorToolbar({ s, c }: { s: Session; c: Cabinet }) {
  const [mode, setMode] = useState<one.SplitMode>('board');
  const toggle = (m: one.SplitMode) => setMode(mode === m ? 'board' : m);
  return (
    <div class="cab-toolbar" role="toolbar" aria-label="Úpravy skříně" data-testid="cab-toolbar">
      {flag('atyp-a1') && (
        <IconButton
          icon="select"
          label="Vybrat (Esc): vypne nástroj Kóta / Na plochu, klik vybírá dílce, přihrádky a kóty"
          testid="tb-select"
          pressed={!editorToolOn(c.id)}
          onClick={() => selectEditorTool(s, c.id)}
        />
      )}
      <IconButton
        icon="cab-front-only"
        label="Rozdělit jen dvířka: Rozdělit pak udělá jen spáru v čele (třeba dvoje dvířka nad sebou), uvnitř nepřibude police ani příčka"
        testid="tb-front-only"
        pressed={mode === 'front'}
        onClick={() => toggle('front')}
      />
      {tools(s, c, mode).map((group, i) => (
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
      {flag('atyp-a1') && <FaceToolPick s={s} c={c} />}
      <PaletteBar s={s} c={c} />
      <TemplatePick s={s} c={c} />
    </div>
  );
}
