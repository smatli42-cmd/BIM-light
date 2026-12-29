// Nechat AI vymodelovat (maketa menu nábytku 5): k čemu díl bude, popis a míry → hotové zadání pro okno AI připojené
// k programu. Jakmile AI díl uloží, stránka ho sama ukáže a jde rovnou umístit; úprava slovy jde stejnou cestou.
import { pickedItem, type CustomTemplate, type Id } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { pickedBoardsOf } from '../../../session/cabinet-board.ts';
import {
  briefText,
  changeText,
  newPartOf,
  partBrief,
  setPartBrief,
  waitForPart,
  type PartUse,
} from '../../../session/part-brief.ts';
import type { Session } from '../../../session/session.ts';
import { panelDraft } from '../../../session/item-place-tool.ts';
import { Num } from '../../cabinet-panel/fields.tsx';
import { DilPic } from '../../item-place/DilPic.tsx';
import { takePart } from '../../item-place/take.ts';
import type { MenuCtx } from '../ctx.ts';
import type { Feet } from '../feet.ts';
import { Grid, Note, Section, Tile } from '../parts.tsx';
import { putStanding } from '../stand.ts';

const USES: readonly (readonly [PartUse, string, string])[] = [
  ['podnoz', 'Podnož', 'podX'],
  ['noha', 'Noha', 'nohaS'],
  ['uchytka', 'Úchytka', 'uch_tremen'],
  ['calouneni', 'Čalounění', 'ca_usak'],
  ['ozdoba', 'Ozdobný díl', 'rozeta'],
  ['podpera', 'Podpěra police', 'konzoleV'],
];
const EXAMPLES: Readonly<Record<PartUse, string>> = {
  podnoz: 'Dvě nohy do písmene A z ploché oceli, dole spojené trubkou.',
  noha: 'Soustružená noha s kulovitým středem, dole užší.',
  uchytka: 'Třmen z kulaté tyče, konce zahnuté k čelu.',
  calouneni: 'Čalouněný čtverec se zaoblenými rohy a lemem, do dětského pokoje.',
  ozdoba: 'Kulatá řezaná rozeta s osmi lístky, na střed dvířek.',
  podpera: 'Ohýbaná konzole z ploché oceli s obloukem.',
};

const COPIED = 'Zadání je zkopírované. Vložte ho do okna AI, které je připojené k programu.';

async function copy(s: Session, text: string) {
  waitForPart(s);
  try {
    await navigator.clipboard.writeText(text);
    s.toast(COPIED);
  } catch {
    s.toast('Prohlížeč kopírování nedovolil. Označte text zadání a zkopírujte ho.', 'bad');
  }
}

const Steps = () => (
  <Note>
    Připojte AI (Soubor › Připojit AI), zkopírujte zadání a vložte ho do jejího okna. Skicu nebo fotku
    přiložte tam. Hotový díl se tady sám objeví.
  </Note>
);

const Copy = (p: { s: Session; text: string; ready: boolean; label: string }) => (
  <div class="cm-tlac">
    <button
      type="button"
      class="btn btn-primary"
      data-testid="cm-ai-copy"
      disabled={!p.ready}
      onClick={() => void copy(p.s, p.text)}
    >
      {p.label}
    </button>
  </div>
);

function Area(p: { label: string; value: string; hint: string; on: (v: string) => void }) {
  return (
    <label class="cm-f">
      <span>{p.label}</span>
      <textarea
        class="cp-i cm-text"
        data-testid="cm-ai-text"
        rows={4}
        value={p.value}
        placeholder={p.hint}
        onInput={(e) => p.on(e.currentTarget.value)}
      />
    </label>
  );
}

/** Zadání pro AI, jak se zkopíruje – uživatel vidí, co posílá. */
const Preview = ({ text }: { text: string }) => (
  <details class="cm-zadani">
    <summary>Co se zkopíruje</summary>
    <pre data-testid="cm-ai-brief">{text}</pre>
  </details>
);

function Change({ x, t }: { x: MenuCtx; t: CustomTemplate }) {
  const [text, setText] = useState('');
  const all = changeText(t.name, t.id, text);
  return (
    <>
      <Area label="Co změnit" value={text} hint="Například: víc lístků, menší střed" on={setText} />
      <Steps />
      <Copy s={x.s} text={all} ready={!!text.trim()} label="Zkopírovat úpravu" />
      <Preview text={all} />
    </>
  );
}

interface Props {
  readonly x: MenuCtx;
  /** Co udělat, než se díl vezme do ruky (sestava si zapamatuje kus). */
  readonly before?: () => void;
  /** Pod co přijde noha a podnož (sestava: pod všechny kusy). */
  readonly under?: Feet;
}

/** Díl, který AI právě uložila. */
function Ready({ x, id, before, under }: Props & { id: Id }) {
  const { s, c } = x;
  const t = s.model.itemTemplates[id] as CustomTemplate;
  const put = () => {
    setPartBrief(s, { known: null });
    before?.();
    if (!putStanding(s, c, id, under)) takePart(s, c, id);
  };
  return (
    <>
      <Section title={`Návrh od AI: ${t.name}`}>
        <div class="cm-velky" data-testid="cm-ai-ready">
          <DilPic m={s.model} id={id} />
        </div>
      </Section>
      <div class="cm-tlac">
        <button type="button" class="btn btn-primary" data-testid="cm-ai-place" onClick={put}>
          Umístit
        </button>
        <button
          type="button"
          class="cp-b cm-b"
          data-testid="cm-ai-again"
          onClick={() => setPartBrief(s, { known: null })}
        >
          Nové zadání
        </button>
      </div>
      <Change x={x} t={t} />
    </>
  );
}

function Brief({ x }: { x: MenuCtx }) {
  const { s } = x;
  const b = partBrief(s);
  const all = briefText(b);
  const size = (key: 'width' | 'height' | 'depth', label: string) => (
    <Num
      label={label}
      testid={`cm-ai-${key}`}
      value={b[key]}
      rule="positive"
      on={(v) => setPartBrief(s, { [key]: v })}
    />
  );
  const pick = (use: PartUse) => {
    const p = panelDraft(s).params;
    const soft = use === 'calouneni' && b.use !== use;
    setPartBrief(s, {
      use,
      ...(soft && { width: Number(p['width']), height: Number(p['height']), depth: Number(p['thickness']) }),
    });
  };
  return (
    <>
      <Section title="K čemu díl bude">
        <Grid>
          {USES.map(([k, name, pic]) => (
            <Tile
              key={k}
              testid={`cm-ai-use-${k}`}
              name={name}
              pic={pic}
              on={b.use === k}
              run={() => pick(k)}
            />
          ))}
        </Grid>
      </Section>
      <Area label="Popis" value={b.text} hint={EXAMPLES[b.use]} on={(text) => setPartBrief(s, { text })} />
      <div class="cp-row3">
        {size('width', 'Šířka')}
        {size('height', 'Výška')}
        {size('depth', 'Hloubka')}
      </div>
      <Steps />
      <Copy s={s} text={all} ready={!!b.text.trim()} label="Zkopírovat zadání" />
      {b.known && <Note>Čekám na díl od AI. Jakmile ho uloží, ukáže se tady i v knihovně.</Note>}
      <Preview text={all} />
    </>
  );
}

export function NewPart(props: Props) {
  const { x } = props;
  const { s, c } = x;
  const ready = newPartOf(s.model, partBrief(s));
  if (ready) return <Ready key={ready} {...props} id={ready} />;
  const it = pickedItem(s.model, pickedBoardsOf(c.id)[0]);
  const source = it && s.model.itemTypes[it.typeId]?.source;
  const t = source && 'custom' in source ? s.model.itemTemplates[source.custom] : undefined;
  return t ? <Change key={t.id} x={x} t={t} /> : <Brief x={x} />;
}
