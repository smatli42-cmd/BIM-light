// Nastavit u panelu na ploše a u sedáku nebo opěráku mezi skříněmi (maketa menu nábytku 5 a 6.4). Každé pole = jeden
// příkaz item.update, item.mirrorOnFace nebo item.fillFace.
import {
  faceEdges,
  fieldsThatFit,
  pickedItem,
  twinItem,
  type BetweenMount,
  type Face,
  type FaceMount,
  type Item,
} from '@bim-light/core';
import { pickedBoardsOf } from '../../session/cabinet-board.ts';
import { menuOf } from '../../session/cabinet-menu.ts';
import { Num, Select } from '../cabinet-panel/fields.tsx';
import { HolderFields } from '../item-place/HolderFields.tsx';
import { tileOf } from '../item-place/patterns.ts';
import { takeAgain } from '../item-place/take.ts';
import { Back } from './AddTab.tsx';
import type { MenuCtx } from './ctx.ts';
import { Act, Note, Section, Stepper } from './parts.tsx';
import { ParamNum, PanelLook, PATTERN_PAGE, PatternGrid, patternOn, setItem } from './set-item-look.tsx';
import { SetPart } from './set-part.tsx';

type P = { x: MenuCtx; it: Item };
export type OnFace = P & { mount: FaceMount };
const round = (v: number) => Math.round(v * 10) / 10;

export const setMount = (x: MenuCtx, it: Item, mount: object) =>
  x.s.run('item.update', { itemId: it.id, mount });

/** Jiná deska nebo strana: kus jde na její střed. */
export const holdOn = (x: MenuCtx, it: Item, angle: number) => (f: Face | null) =>
  void (f && setMount(x, it, { kind: 'face', host: f.host, side: f.side, angle }));

/** Úhel v ploše, + 90° a třetí tlačítko (souměrně, zrcadlit). */
export function Turn({ x, it, mount, children }: OnFace & { children: preact.ComponentChildren }) {
  const turn = (angle: number) =>
    setMount(x, it, { kind: 'face', u: mount.u, v: mount.v, angle: ((angle % 360) + 360) % 360 });
  return (
    <Section title="Otočení">
      <div class="cp-row3">
        <Num label="Úhel" testid="cm-item-angle" unit="°" of={it.id} value={round(mount.angle)} on={turn} />
        <div class="cm-f">
          <span>&nbsp;</span>
          <Act full testid="cm-item-turn" run={() => turn(mount.angle + 90)}>
            + 90°
          </Act>
        </div>
        {children}
      </div>
    </Section>
  );
}

/** Druhý kus zrcadlově podle osy plochy; vypnutí ho zase smaže. */
export function Twin({ x, it, label }: P & { label: string }) {
  const twin = twinItem(x.s.model, it);
  const toggle = () =>
    twin ? x.s.run('item.delete', { itemIds: [twin.id] }) : x.s.run('item.mirrorOnFace', { itemId: it.id });
  return (
    <div class="cm-f">
      <span>{label}</span>
      <Act full testid="cm-item-twin" on={!!twin} run={() => void toggle()}>
        {twin ? 'Souměrně' : 'Ne'}
      </Act>
    </div>
  );
}

const EDGES = [
  ['left', 'Zleva'],
  ['right', 'Zprava'],
  ['top', 'Shora'],
  ['bottom', 'Zespodu'],
] as const;

export function Edges({ x, it, mount }: OnFace) {
  const e = faceEdges(x.s.model, it, mount);
  if (!e) return null;
  // Příkaz bere jednu vodorovnou a jednu svislou vzdálenost; druhý směr zůstane, jak je.
  const at = (key: keyof typeof e, v: number) =>
    key === 'left' || key === 'right' ? { [key]: v, top: e.top } : { left: e.left, [key]: v };
  return (
    <Section title="Od hran desky">
      <div class="cp-row4">
        {EDGES.map(([key, label]) => (
          <Num
            key={key}
            label={label}
            testid={`cm-item-${key}`}
            unit=""
            of={it.id}
            value={round(e[key])}
            on={(v) => setMount(x, it, { kind: 'face', edges: at(key, v), angle: mount.angle })}
          />
        ))}
      </div>
    </Section>
  );
}

/** Pole vedle sebe a nad sebou při pohledu na desku; otočený panel je má naopak. */
function Fields({ x, it, mount }: OnFace) {
  const turned = Math.round(mount.angle / 90) % 2 !== 0;
  const [across, up] = turned ? (['rows', 'cols'] as const) : (['cols', 'rows'] as const);
  const max = fieldsThatFit(x.s.model, it, mount);
  const step = (key: 'cols' | 'rows', label: string, testid: string) => {
    const value = Number(it.params[key] ?? 1);
    return (
      <Stepper
        label={label}
        testid={testid}
        value={value}
        min={1}
        max={Math.max(value, max?.[key] ?? 1)}
        on={(v) => setItem(x, it, { [key]: v })}
      />
    );
  };
  return (
    <Section title="Řada a mřížka">
      <div class="cp-row3">
        {step(across, 'Vedle sebe', 'cm-item-cols')}
        {step(up, 'Nad sebou', 'cm-item-rows')}
        <ParamNum x={x} it={it} k="gap" label="Mezera" />
      </div>
    </Section>
  );
}

function SetPanel({ x, it, mount }: OnFace) {
  const { s, c } = x;
  return (
    <>
      <Section title="Míry">
        <div class="cp-row3">
          <ParamNum x={x} it={it} k="width" label="Šířka" />
          <ParamNum x={x} it={it} k="height" label="Výška" />
          <ParamNum x={x} it={it} k="thickness" label="Tloušťka" />
        </div>
      </Section>
      <HolderFields s={s} c={c} face={mount} on={holdOn(x, it, mount.angle)} />
      <Edges x={x} it={it} mount={mount} />
      <Fields x={x} it={it} mount={mount} />
      <Turn x={x} it={it} mount={mount}>
        <Twin x={x} it={it} label="Podle osy" />
      </Turn>
      <div class="cm-tlac">
        <Act testid="cm-item-move" run={() => takeAgain(s, c, it)}>
          Přesunout jinam
        </Act>
        <Act testid="cm-item-fill" run={() => void s.run('item.fillFace', { itemId: it.id })}>
          Vyplnit desku
        </Act>
      </div>
      <PanelLook x={x} it={it} />
    </>
  );
}

const YES_NO = (yes: string, no: string) =>
  [
    ['ano', yes],
    ['ne', no],
  ] as const;

/** Vzdálenost opěráku od zadní hrany, když drží na stěně za skříněmi, a na zádech (mm). */
function BetweenSizes({ x, it, mount }: P & { mount: BetweenMount }) {
  const seat = mount.pose === 'seat';
  const { kind, cabinets, pose, level } = mount;
  const set = (p: object) => setMount(x, it, { kind, cabinets, pose, level, ...p });
  const auto = mount.fit !== 'none';
  const levelField = (label: string) => (
    <Num label={label} testid="cm-item-level" of={it.id} value={round(level)} on={(v) => set({ level: v })} />
  );
  const board = Number(it.params['board']) > 0;
  return (
    <Section title="Míry">
      <div class="cp-row3">
        <ParamNum x={x} it={it} k="width" label="Šířka" />
        <div class="cm-f">
          <span>Podle mezery</span>
          <Act full testid="cm-item-fit" on={auto} run={() => void set({ fit: auto ? 'none' : 'width' })}>
            {auto ? 'Ano' : 'Ne'}
          </Act>
        </div>
        {seat ? levelField('Výška sedu') : <ParamNum x={x} it={it} k="height" label="Výška" />}
      </div>
      <div class="cp-row3 cm-pod">
        {seat ? <ParamNum x={x} it={it} k="height" label="Hloubka" /> : levelField('Od podlahy')}
        <ParamNum x={x} it={it} k="thickness" label="Tloušťka" />
        {seat ? (
          <Select
            label="Pod sedákem"
            testid="cm-item-board"
            value={board ? 'ano' : 'ne'}
            items={YES_NO('Deska', 'Nic')}
            on={(v) => void setItem(x, it, { board: v === 'ano' ? 18 : 0 })}
          />
        ) : (
          <Num
            label="Od zadní hrany"
            testid="cm-item-offset"
            of={it.id}
            value={round(mount.offset)}
            on={(offset) => set({ offset })}
          />
        )}
      </div>
    </Section>
  );
}

function SetBetween({ x, it, mount }: P & { mount: BetweenMount }) {
  const seat = mount.pose === 'seat';
  return (
    <>
      <BetweenSizes x={x} it={it} mount={mount} />
      <Note>Šířka se bere z mezery. Když skříňky posunete, {seat ? 'sedák' : 'opěrák'} se přizpůsobí.</Note>
      <Section title="Dělení">
        <div class="cp-row3">
          <Stepper
            label="Počet polí"
            testid="cm-item-cols"
            value={Number(it.params['cols'] ?? 1)}
            min={1}
            max={12}
            on={(cols) => setItem(x, it, { cols })}
          />
          <ParamNum x={x} it={it} k="gap" label="Mezera" />
        </div>
      </Section>
      <PanelLook x={x} it={it} />
      <div class="cm-tlac">
        <Act testid="cm-item-move" run={() => takeAgain(x.s, x.c, it)}>
          Přesunout do jiné mezery
        </Act>
      </div>
    </>
  );
}

/** Vlastnosti vybraného panelu, sedáku, opěráku nebo dílu. */
export function SetItem({ x }: { x: MenuCtx }) {
  const it = pickedItem(x.s.model, pickedBoardsOf(x.c.id)[0]);
  const mount = it?.mount;
  if (!it || !mount) return null;
  if (menuOf(x.c).page === PATTERN_PAGE)
    return (
      <>
        <Back x={x} name="Vzor" />
        <PatternGrid value={tileOf(it.params['pattern'])} on={patternOn(x, it)} />
      </>
    );
  if (mount.kind === 'between') return <SetBetween x={x} it={it} mount={mount} />;
  if (mount.kind !== 'face') return null;
  const panel = 'pattern' in it.params && 'thickness' in it.params;
  return panel ? <SetPanel x={x} it={it} mount={mount} /> : <SetPart x={x} it={it} mount={mount} />;
}
