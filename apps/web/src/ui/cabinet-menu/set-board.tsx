// Nastavit desku (docs/maketa-menu-nabytku.md 4, etapa 3): rozměry a poloha hned, vzhled, a řádky na výřezy, tvar hran,
// název s rolí a věci, které na desce drží. Každé pole je příkaz cabinet.setBoard; ruční změna dílec zamkne.
import {
  barOfBoard,
  boardMaterialId,
  FITTING_NAMES,
  FITTING_PREFIX,
  frontSpacePath,
  ROLE_NAMES,
  shelfSpans,
  type Board,
  type CabinetFitting,
} from '@bim-light/core';
import { pickBoard, pickedBoardsOf } from '../../session/cabinet-board.ts';
import { menuOf, openMenuPage } from '../../session/cabinet-menu.ts';
import { OverlayPick } from '../cabinet/OverlayPick.tsx';
import { Num } from '../cabinet-panel/fields.tsx';
import { plural } from '../cabinet-panel/summary.ts';
import { MaterialRow } from '../item-place/MaterialRow.tsx';
import { Back } from './AddTab.tsx';
import { Cutouts, NameRole, ShapeAndEdges, type OnBoard } from './board-pages.tsx';
import { pickedBoard, type MenuCtx } from './ctx.ts';
import { HINGES } from './groups/hinge.tsx';
import { joinPickedBars, pickedBars } from './join-label.ts';
import { Act, Note, Row, Section, Tabs } from './parts.tsx';
import { graphicName, upper } from './selection.ts';

/** Stránky uvnitř Nastavit desku. */
const PAGES = {
  role: ['Název, role, natočení', NameRole],
  vyrezy: ['Výřezy desky', Cutouts],
  hrany: ['Tvar a hrany desky', ShapeAndEdges],
} as const;
const isPage = (p: string | null): p is keyof typeof PAGES => !!p && p in PAGES;

type SizeKey = 'length' | 'width' | 'thickness';
/** Míry tak, jak deska stojí: bok má výšku a hloubku, police šířku a hloubku. */
const SIZES: Readonly<Record<Board['orientation'], readonly (readonly [SizeKey, string])[]>> = {
  side: [
    ['width', 'Výška'],
    ['length', 'Hloubka'],
    ['thickness', 'Tloušťka'],
  ],
  flat: [
    ['length', 'Šířka'],
    ['width', 'Hloubka'],
    ['thickness', 'Tloušťka'],
  ],
  front: [
    ['length', 'Šířka'],
    ['width', 'Výška'],
    ['thickness', 'Tloušťka'],
  ],
};
const r1 = (v: number) => Math.round(v * 10) / 10;

function Measures({ x: { s, c }, b }: OnBoard) {
  const num = (k: SizeKey | 'x' | 'y' | 'z', label: string, from = 0) => (
    <Num
      key={k}
      label={label}
      testid={`cabinet-board-${k}`}
      of={`${c.id}/${b.id}`}
      value={r1(b[k] + from)}
      on={(v) => s.run('cabinet.setBoard', { cabinetId: c.id, boardId: b.id, [k]: v - from })}
    />
  );
  return (
    <>
      <Section title="Rozměry">
        <div class="cp-row3">{SIZES[b.orientation].map(([k, label]) => num(k, label))}</div>
      </Section>
      <Section title="Poloha">
        <div class="cp-row3">
          {num('x', 'Zleva')}
          {num('y', 'Zepředu')}
          {num('z', 'Nad podlahou', c.elevation)}
        </div>
      </Section>
    </>
  );
}

/** Zdvojená deska: mezera mezi oběma deskami dělení. */
function DoubleGap({ x: { s, c }, b }: OnBoard) {
  const at = barOfBoard(c, b.id);
  if (!at || at.gap === null) return null;
  return (
    <Section title="Zdvojení">
      <div class="cp-row3">
        <Num
          label="Mezera"
          testid="board-double-gap"
          of={b.id}
          value={at.gap}
          on={(gap) => s.run('cabinet.doubleBar', { cabinetId: c.id, path: at.path, double: true, gap })}
        />
      </div>
    </Section>
  );
}

/** Příčka a pevná police: sloučit přihrádky přes ni, nebo odebrat jen desku a dělení nechat. */
function Divides({ x }: { x: MenuCtx }) {
  const { s, c } = x;
  const boardIds = pickedBars(c).map((b) => b.id);
  if (!boardIds.length) return null;
  const bare = () => {
    const r = s.run('cabinet.deleteBoards', { cabinetId: c.id, boardIds, keepSpaces: true });
    if (r.ok) pickBoard(s, c.id, null);
  };
  return (
    <Section title="Přihrádky">
      <div class="cm-tlac">
        <Act testid="cm-bar-join" run={() => joinPickedBars(x)}>
          Sloučit přihrádky
        </Act>
        <Act testid="cm-bar-bare" run={bare}>
          Odebrat jen desku
        </Act>
      </div>
      <Note>Bez desky zůstanou přihrádky rozdělené, každá se svým čelem a obsahem.</Note>
    </Section>
  );
}

/** Čelo: usazení na korpusu a u dvířek strana závěsu. */
function Front({ x: { s, c }, b }: OnBoard) {
  const path = frontSpacePath(b);
  if (!path && b.role !== 'door') return null;
  return (
    <Section title="Pant a strana závěsu">
      <div class="cm-dnes">
        {path && (
          <OverlayPick
            {...{ s, c, paths: [path], value: b.overlay ?? 'full' }}
            testid="cabinet-board-overlay"
          />
        )}
        {b.role === 'door' && (
          <Tabs
            testid="cabinet-board-hinge"
            label="Strana závěsu"
            value={b.hinge ?? 'left'}
            items={HINGES}
            on={(hinge) => s.run('cabinet.setBoard', { cabinetId: c.id, boardId: b.id, hinge })}
          />
        )}
      </div>
    </Section>
  );
}

function Look({ x: { s, c }, b }: OnBoard) {
  const at = { cabinetId: c.id, boardId: b.id };
  return (
    <Section title="Vzhled">
      <MaterialRow
        s={s}
        testid="cm-board-decor"
        label="Dekor"
        value={boardMaterialId(c, b)}
        on={(materialId) => s.run('cabinet.setBoard', { ...at, materialId })}
      />
      {b.materialId !== undefined && (
        <div class="cm-tlac cm-pod">
          <Act testid="cm-board-by-role" run={() => s.run('cabinet.setBoard', { ...at, useRole: true })}>
            Dekor zase podle role
          </Act>
        </div>
      )}
    </Section>
  );
}

const FIT_PICS: Partial<Record<CabinetFitting['kind'], string>> = {
  bracket: 'konzole',
  pin: 'trny',
  hook: 'hacky',
  hangerRail: 'vesLista',
  mirrorClip: 'zrcadlo',
  caster: 'kolecka',
  foot: 'nozky',
  upholstery: 'calouneni',
  graphic: 'grafika',
};

/** Co na desce drží; klik to vybere a nastaví. */
function Holding({ x: { s, c }, b }: OnBoard) {
  const own = (c.fittings ?? []).filter((f) => f.host === b.id);
  const span = shelfSpans(s.model, c).find((q) => q.boardId === b.id);
  const clips = b.role === 'mirror' && !own.some((f) => f.kind === 'mirrorClip');
  const add = { cabinetId: c.id, kind: 'mirrorClip', host: b.id, count: 4 };
  if (!own.length && !span && !clips) return null;
  return (
    <Section title="Na desce">
      {span && (
        <p class={span.ok ? 'cm-pozn' : 'cab-warn'} data-testid="board-span">
          {span.message ?? `Rozpětí ${span.span} mm${span.limit ? `, doporučené do ${span.limit} mm` : ''}.`}
        </p>
      )}
      {own.map((f) => (
        <Row
          key={f.id}
          testid={`cm-on-${f.id}`}
          name={f.graphic ? graphicName(s.model, f.graphic) : upper(FITTING_NAMES[f.kind])}
          pic={FIT_PICS[f.kind] ?? 'kovani'}
          run={() => pickBoard(s, c.id, FITTING_PREFIX + f.id)}
        />
      ))}
      {clips && (
        <Act testid="cm-mirror-clips" run={() => s.run('cabinet.addFitting', add)}>
          Přidat úchyty zrcadla
        </Act>
      )}
    </Section>
  );
}

function Rows({ x: { s, c }, b }: OnBoard) {
  const go = (page: keyof typeof PAGES) => () => openMenuPage(s, c, page, 'nastavit');
  const n = b.cutouts?.length ?? 0;
  const edges = Object.keys(b.edgeProfiles ?? {}).length;
  const shape = b.outline ? 'vlastní obrys' : 'obdélník';
  return (
    <div>
      <Row
        testid="cm-board-vyrezy"
        name="Otvory a výřezy"
        pic="vyrez"
        note={n ? plural(n, 'výřez', 'výřezy', 'výřezů') : 'žádný'}
        run={go('vyrezy')}
      />
      <Row
        testid="cm-board-hrany"
        name="Tvar a hrany"
        pic="hrana"
        note={`${shape}, ${edges ? plural(edges, 'profil hrany', 'profily hran', 'profilů hran') : 'rovné hrany'}`}
        run={go('hrany')}
      />
      <Row
        testid="cm-board-role"
        name="Název, role, natočení"
        pic="oznaceni"
        note={`${b.name}, ${ROLE_NAMES[b.role].toLowerCase()}`}
        run={go('role')}
      />
    </div>
  );
}

/** Je otevřená stránka uvnitř Nastavit desku? */
export const boardPageOf = (x: MenuCtx) => {
  const page = menuOf(x.c).page;
  return isPage(page) && pickedBoard(x.c) ? page : null;
};

export function SetBoard({ x }: { x: MenuCtx }) {
  const { c } = x;
  const b = pickedBoard(c);
  if (!b) return null;
  const page = boardPageOf(x);
  if (page) {
    const [name, Body] = PAGES[page];
    return (
      <>
        <Back x={x} name={name} />
        <Body x={x} b={b} />
      </>
    );
  }
  const n = pickedBoardsOf(c.id).length;
  return (
    <div class="cm-dnes" data-testid="board-props">
      {n > 1 && <Note>{`Vybráno ${n}. Dekor platí pro všechny, míry pro první: ${b.name}.`}</Note>}
      <Measures x={x} b={b} />
      <DoubleGap x={x} b={b} />
      <Divides x={x} />
      <Front x={x} b={b} />
      <Look x={x} b={b} />
      {n === 1 && <Holding x={x} b={b} />}
      {n === 1 && <Rows x={x} b={b} />}
    </div>
  );
}
