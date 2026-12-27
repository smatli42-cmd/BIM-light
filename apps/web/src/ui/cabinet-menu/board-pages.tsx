// Stránky vybrané desky (docs/maketa-menu-nabytku.md 3.4 a 4, etapa 3): výřezy, tvar s profilem hran a název, role,
// natočení. Otevřou se z Přidat › Desky a tvary i z Nastavit desku; pole mají tytéž příkazy jako dosavadní panel.
import {
  boardOutlineEdges,
  BOARD_ROLES,
  isRoundedCorner,
  ROLE_NAMES,
  type Board,
  type BoardOrientation,
} from '@bim-light/core';
import { editBoardOutline } from '../../session/board-shape.ts';
import { PlinthStyle } from '../cabinet/PlinthStyle.tsx';
import { Txt } from '../cabinet/fields.tsx';
import { profileItems, setEdge } from '../cabinet-editor/BoardShape.tsx';
import { Select } from '../cabinet-panel/fields.tsx';
import { CutoutRows, ShapePick } from '../cutout/CutoutList.tsx';
import { CornerFields } from './corner-fields.tsx';
import { pickedBoard, type MenuCtx } from './ctx.ts';
import { Act, Fn, Grid, Note, Section } from './parts.tsx';
import { PICK_BOARD } from './targets-boards.ts';
import '../../styles/cabinet-menu-boards.css';

export type OnBoard = { x: MenuCtx; b: Board };
const mm = (v: number) => Math.round(v).toLocaleString('cs-CZ');

/** Stránka vybrané desky; bez desky věta, co vybrat. */
export const ofBoard =
  (Body: (p: OnBoard) => preact.JSX.Element) =>
  ({ x }: { x: MenuCtx }) => {
    const b = pickedBoard(x.c);
    return b ? <Body x={x} b={b} /> : <Note>{PICK_BOARD}</Note>;
  };

export function Cutouts({ x, b }: OnBoard) {
  const { s, c } = x;
  const host = { cabinetId: c.id, boardId: b.id };
  return (
    <>
      <Grid>
        <Fn x={x} id="vyrez" />
      </Grid>
      <Section title="Výřezy desky">
        {b.cutouts?.length ? (
          <div class="cm-dnes" data-testid="board-cutouts">
            <CutoutRows s={s} host={host} cutouts={b.cutouts} />
          </div>
        ) : (
          <Note>Deska zatím žádný výřez nemá.</Note>
        )}
      </Section>
      {b.orientation !== 'side' && (
        <div class="cm-tlac">
          <Act testid="board-siphon" run={() => s.run('cabinet.siphonCutout', host)}>
            Výřez pro sifon
          </Act>
        </div>
      )}
      {b.orientation === 'flat' && (
        <Section title="Podle tvaru předmětu">
          <div class="cm-popis">
            <ShapePick s={s} host={host} storeyId={c.storeyId} />
          </div>
          <Note>Tvar předmětu nakreslete 2D kresbou v půdorysu nad deskou, pak ho tady vyberte.</Note>
        </Section>
      )}
    </>
  );
}

export function ShapeAndEdges({ x, b }: OnBoard) {
  const { s, c } = x;
  const items: [string, string][] = [['', 'rovná'], ...profileItems(s, ['hrana-r3'])];
  const reset = () => s.run('cabinet.setBoardOutline', { cabinetId: c.id, boardId: b.id, contour: null });
  return (
    <>
      <Section title="Obrys">
        <p class="cm-pozn" data-testid="board-outline-kind">
          {b.outline ? 'Tvar podle výkresu' : 'Obdélník'} {mm(b.length)} × {mm(b.width)} mm
        </p>
        <div class="cm-tlac">
          <Act testid="board-outline-edit" run={() => void editBoardOutline(s, c.id, b.id)}>
            Upravit v Editoru 2D
          </Act>
          {b.outline && (
            <Act testid="board-outline-reset" run={() => void reset()}>
              Zpět na obdélník
            </Act>
          )}
        </div>
      </Section>
      <CornerFields x={x} b={b} />
      <Section title="Profil hrany po stranách">
        <div class="cp-row2">
          {/* Oblý roh jde s hranami vedle sebe, vlastní pole má jen samostatný oblouk. */}
          {boardOutlineEdges(b)
            .filter((e, _i, all) => !isRoundedCorner(all, e))
            .map((e) => (
              <Select
                key={e.index}
                label={`${e.name} ${mm(e.length)}`}
                testid={`edge-profile-${e.index}`}
                value={b.edgeProfiles?.[String(e.index)] ?? ''}
                items={items}
                on={(v) => setEdge(s, c, b, e.index, v)}
              />
            ))}
        </div>
      </Section>
    </>
  );
}

const ORIENT: readonly (readonly [BoardOrientation, string])[] = [
  ['side', 'Svisle (bok, příčka)'],
  ['flat', 'Vodorovně (police)'],
  ['front', 'Čelně (záda, čelo)'],
];
const roles = BOARD_ROLES.map((r) => [r, ROLE_NAMES[r]] as const);

export function NameRole({ x, b }: OnBoard) {
  const { s, c } = x;
  const set = (p: object) => s.run('cabinet.setBoard', { cabinetId: c.id, boardId: b.id, ...p });
  const mats = Object.values(s.model.materials)
    .map((m) => [m.id, m.name] as const)
    .sort((p, q) => p[1].localeCompare(q[1], 'cs'));
  return (
    <>
      <div class="cm-popis">
        <Txt label="Název" testid="cabinet-board-name" value={b.name} on={(name) => set({ name })} />
      </div>
      <div class="cp-row2">
        <Select
          label="Role ve výpisu"
          testid="cabinet-board-role"
          value={b.role}
          items={roles}
          on={(role) => set({ role })}
        />
        {/* Sokl stojí vždy čelem, místo natočení má druh. */}
        {b.role !== 'plinth' && (
          <Select
            label="Natočení"
            testid="cabinet-board-orientation"
            value={b.orientation}
            items={ORIENT}
            on={(orientation) => set({ orientation })}
          />
        )}
      </div>
      {b.role === 'plinth' && <PlinthStyle s={s} c={c} testid="cabinet-board-plinth-style" />}
      <Note>Role určuje tloušťku, materiál a řádek ve výpisu dílců.</Note>
      <Select
        label="Materiál"
        testid="cabinet-board-material"
        value={b.materialId === undefined ? '@role' : (b.materialId ?? '')}
        items={[['@role', '(podle role)'], ['', '(bez materiálu)'], ...mats]}
        on={(v) => set(v === '@role' ? { useRole: true } : { materialId: v || null })}
      />
    </>
  );
}

export const CutoutsPage = ofBoard(Cutouts);
export const ShapePage = ofBoard(ShapeAndEdges);
