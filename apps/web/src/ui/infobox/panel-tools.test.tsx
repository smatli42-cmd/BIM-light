// Panely nástrojů před vložením prvku (kontrola editorů 2026-12-29): každé pole panelu změní prvek, který nástroj
// vloží, a co by příkaz při vložení odmítl, nevezme už pole.
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import type { ToolId } from '../../interaction/types.ts';
import { footingDefaults } from '../../session/footing-state.ts';
import { newWallHeight } from '../../session/new-wall-height.ts';
import { stairDefaults, type StairDefaults } from '../../session/stair-defaults.ts';
import { installPanelDom } from '../../testing/panel.tsx';
import { El, fire } from '../../testing/tiny-dom.ts';
import { toolBench } from '../../testing/tool-bench.ts';
import { onNumberRefused } from '../kit/typed-number.ts';

installPanelDom();
const { InfoContent } = await import('./InfoContent.tsx');

type Bench = ReturnType<typeof toolBench>;
type Step = (b: Bench) => void;
interface Case {
  readonly tool: ToolId;
  readonly before?: Step;
  readonly make: Step;
}

const line: Step = (b) => {
  b.click(0, 0);
  b.click(4000, 0);
  b.key('Enter');
};
const rect: Step = (b) => {
  b.click(0, 0);
  b.click(8000, 5000);
};
const house: Step = (b) =>
  void b.s.run('wall.rectangle', {
    storeyId: b.s.storeyId,
    typeId: b.s.wallTypeId,
    a: { x: 0, y: 0 },
    b: { x: 8000, y: 5000 },
  });
const footingLine: Step = (b) => {
  footingDefaults(b.s).method = 'line';
  b.s.setTool('footing');
  line(b);
};
const preset = (shape: StairDefaults['shape']): Case => ({
  tool: 'stair',
  before: (b) => Object.assign(stairDefaults(b.s), { method: 'preset', shape }),
  make: (b) => {
    b.click(0, 0);
    b.click(3000, 0);
  },
});

const write2D: Step = (b) => {
  b.click(1000, 1000);
  b.s.valueEdit?.commit('Zkouška');
};

const CASES: Readonly<Record<string, Case>> = {
  stěna: { tool: 'wall', make: line },
  'stěna s pevnou výškou': {
    tool: 'wall',
    before: (b) => void (newWallHeight(b.s).choice = 'height'),
    make: line,
  },
  střecha: { tool: 'roof', make: rect },
  'schodiště rovné': preset('straight'),
  'schodiště s mezipodestou': preset('straight-landing'),
  'schodiště L': preset('L-landing'),
  'schodiště U': preset('U-landing'),
  'schodiště U zabíhavé': preset('U-winders'),
  'schodiště točité': preset('curved'),
  'schodiště vřetenové': preset('spiral'),
  zábradlí: { tool: 'railing', make: line },
  pas: {
    tool: 'footing',
    before: (b) => void (footingDefaults(b.s).method = 'line'),
    make: line,
  },
  patka: { tool: 'footingPad', make: (b) => b.click(1000, 1000) },
  'prostup základem': { tool: 'footingOpening', before: footingLine, make: (b) => b.click(2000, 0) },
  otvor: { tool: 'opening', before: house, make: (b) => b.click(4000, -100) },
  elektro: { tool: 'electro', before: house, make: (b) => b.click(4000, 50) },
  'značka 2D': {
    tool: 'symbol',
    before: (b) => {
      const made = b.s.run('block.create', { name: 'Šipka', purpose: 'symbol', units: 'paper' });
      const blockId = made.ok ? made.created[0] : '';
      b.s.run('draft.create', { blockId, shape: { kind: 'line', a: { x: 0, y: 0 }, b: { x: 10, y: 10 } } });
    },
    make: (b) => {
      b.click(1000, 1000);
      b.key('Enter');
    },
  },
  '2D čára': { tool: 'draftLine', make: rect },
  '2D šrafa': {
    tool: 'draftHatch',
    make: (b) => {
      for (const [x, y] of [
        [0, 0],
        [4000, 0],
        [4000, 3000],
      ] as const)
        b.click(x, y);
      b.key('Enter');
    },
  },
  text: { tool: 'draftText', make: write2D },
  popiska: {
    tool: 'draftLabel',
    make: (b) => {
      b.click(1000, 1000);
      b.click(2000, 2000);
      b.s.valueEdit?.commit('Zkouška');
    },
  },
  řez: {
    tool: 'section',
    make: (b) => {
      b.click(0, 0);
      b.click(4000, 0);
      b.click(2000, 1000);
    },
  },
};

const walk = (n: El, see: (e: El) => void) => {
  see(n);
  for (const c of n.childNodes) if (c instanceof El) walk(c, see);
};
const FIELDS = ['input', 'select'];
/** Pole panelu; přepínač metody mění způsob kreslení, ne vlastnost prvku. */
function fieldsOf(root: El): El[] {
  const out: El[] = [];
  walk(root, (e) => {
    const id = e.getAttribute('data-testid') ?? '';
    const toggle = e.localName === 'button' && e.getAttribute('aria-pressed') === 'false';
    if (id && !/method/.test(id) && (FIELDS.includes(e.localName) || toggle)) out.push(e);
  });
  return out;
}

function open(c: Case) {
  const b = toolBench();
  c.before?.(b);
  b.s.setTool(c.tool);
  const root = new El('div');
  const show = () => act(() => render(<InfoContent s={b.s} />, root as never));
  show();
  return { b, root, show };
}

/** Úrovně platí podle místa (výška pasu, stěny pod kurzorem): řekne to až klik. */
const PLACED = /bottom|sill/;
const isText = (e: El) => e.localName === 'input' && /^(text|number|)$/.test(e.getAttribute('type') ?? '');
const write = (e: El, value: string) => {
  e.value = value;
  for (const type of ['input', 'change', 'blur']) act(() => fire(e, type));
};

/** Změní pole na jinou platnou hodnotu; false = pole jinou hodnotu nemá. */
function change(e: El): boolean {
  if (e.localName === 'button') act(() => fire(e, 'click'));
  else if (e.localName === 'select') {
    const values: string[] = [];
    walk(e, (o) => o.localName === 'option' && values.push(o.getAttribute('value') ?? ''));
    const next = values.filter((v) => v && v !== e.value).at(-1);
    if (!next) return false;
    write(e, next);
  } else if (isText(e)) {
    const n = Number(e.value.replace(',', '.').replace('−', '-'));
    write(
      e,
      /name|discipline|mark/.test(e.getAttribute('data-testid') ?? '')
        ? 'xy'
        : String(e.value ? n + 40 : 540),
    );
  } else {
    e.checked = !e.checked;
    act(() => fire(e, 'change'));
  }
  return true;
}

/** Model jako text; náhodná id nahradí pořadí, v jakém se objevila. */
function shape(model: unknown): string {
  const seen = new Map<string, string>();
  return JSON.stringify(model).replace(/"[\w$]{22}(?=[":-])/g, (id) => {
    if (!seen.has(id)) seen.set(id, `"#${seen.size}`);
    return seen.get(id) as string;
  });
}

afterEach(() => onNumberRefused(() => undefined));

describe('koncepce-rozhrani D / kontrola editorů: panel nástroje před vložením', () => {
  for (const [name, c] of Object.entries(CASES)) {
    it(`${name}: každé pole změní vložený prvek`, () => {
      const base = open(c);
      const empty = base.b.s.model;
      c.make(base.b);
      expect(base.b.s.model, 'nástroj nic nevložil').not.toBe(empty);
      const made = shape(base.b.s.model);
      const without = fieldsOf(open(c).root).flatMap((_, i) => {
        const at = open(c);
        const field = fieldsOf(at.root)[i] as El;
        if (!change(field)) return [];
        c.make(at.b);
        return shape(at.b.s.model) === made ? [field.getAttribute('data-testid')] : [];
      });
      expect(without).toEqual([]);
    });

    it(`${name}: co pole vezme, to nástroj vloží – nesmysl odmítne hned`, () => {
      const wrong = fieldsOf(open(c).root).flatMap((probe, i) => {
        if (!isText(probe) || PLACED.test(probe.getAttribute('data-testid') ?? '')) return [];
        return ['-5', '0'].flatMap((value) => {
          const at = open(c);
          const said: string[] = [];
          onNumberRefused((t) => said.push(t));
          const field = fieldsOf(at.root)[i] as El;
          const before = at.b.s.model;
          write(field, value);
          c.make(at.b);
          const refused = at.b.s.toasts.some((t) => t.kind === 'bad');
          const bad = at.b.s.model === before && refused && !said.length;
          return bad ? [`${field.getAttribute('data-testid')} = ${value}: ${at.b.bad().join()}`] : [];
        });
      });
      expect(wrong).toEqual([]);
    });
  }
});
