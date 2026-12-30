// Stránka Popsat slovy podle makety (docs/navrh-podhledy, stav #ai): popis, Navrhnout a tabulka Návrh s tlačítky
// Vrátit a Nechat. Tabulku počítá jádro z hotového podhledu, ne AI.
import { ceilingDesign, CEILING_SENTENCE, type CeilingSolved, type CeilingSummary } from '@bim-light/core';
import { useEffect, useRef } from 'preact/hooks';
import { stopAi } from '../../ai/ai-actions.ts';
import { aiState } from '../../ai/ai-state.ts';
import { designCeiling, wordsForConnected } from '../../ai/ceiling-words.ts';
import {
  closeWords,
  dropDesign,
  keepDesign,
  proposed,
  type CeilingWords,
} from '../../session/ceiling-words.ts';
import type { Session } from '../../session/session.ts';
import { Act, Glyph, Note, Section } from '../cabinet-menu/parts.tsx';

interface P {
  readonly s: Session;
  readonly p: CeilingWords;
  readonly solved: CeilingSolved;
}

/** Číslo s mezerou tisíců a jednotkou se nerozdělí na dva řádky. */
const solid = (t: string) => t.replace(/(\d) (?=\d|mm|×|ks)/g, '$1\u00a0').replace(/× (?=\d)/g, '×\u00a0');

function Design({ s, p, solved }: P) {
  // Tlačítka pod tabulkou mají být vidět hned, i na nízkém okně.
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => end.current?.scrollIntoView?.({ block: 'nearest' }), []);
  return (
    <div ref={end}>
      <Section title="Návrh">
        <table class="vym" data-testid="ceiling-words-design">
          <tbody>
            {ceilingDesign(s.model, solved).map((r, i) => (
              <tr key={i}>
                <td>{solid(`${r.name} ${r.note}`.trim())}</td>
                <td>{solid(r.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div class="cm-tlac">
          <Act testid="ceiling-words-drop" run={() => dropDesign(s, p)}>
            Vrátit
          </Act>
          <Act testid="ceiling-words-keep" main run={() => keepDesign(s, p)}>
            Nechat
          </Act>
        </div>
      </Section>
      <Note>Návrh je jeden krok Zpět. Každou část pak upravíte jako kreslenou rukou.</Note>
    </div>
  );
}

/** Bez klíče v okně AI: kde ho zadat, nebo zadání pro AI připojenou přes Soubor › Připojit AI. */
function NoKey({ s, p }: P) {
  const st = aiState(s);
  const setup = () => {
    st.setup = true;
    st.request++;
    s.changed();
  };
  const copy = () => {
    const text = p.text.trim();
    if (!text) return s.toast('Nejdřív napište, co má podhled umět.', 'bad');
    void navigator.clipboard.writeText(wordsForConnected(s, p.ceilingId, text)).then(
      () => s.toast('Zadání je ve schránce. Vložte ho připojené AI.'),
      () => s.toast('Prohlížeč kopírování nepovolil.', 'bad'),
    );
  };
  return (
    <>
      <p class="vzkaz" data-testid="ceiling-words-nokey">
        <b>Chybí klíč AI.</b> Zadejte ho v okně AI, nebo zadání zkopírujte pro AI připojenou přes Soubor ›
        Připojit AI.
      </p>
      <div class="cm-tlac">
        <Act testid="ceiling-words-copy" run={copy}>
          Zkopírovat zadání
        </Act>
        <Act testid="ceiling-words-setup" main run={setup}>
          Zadat klíč
        </Act>
      </div>
    </>
  );
}

function Ask(q: P) {
  const { s, p } = q;
  const st = aiState(s);
  if (p.running)
    return (
      <>
        <div class="cm-tlac">
          <Act testid="ceiling-words-stop" run={() => stopAi(s)}>
            Přerušit
          </Act>
        </div>
        <p class="cl-ai" role="status" data-testid="ceiling-words-running">
          {st.round > 1 ? `AI navrhuje, krok ${st.round}…` : 'AI navrhuje…'}
        </p>
      </>
    );
  if (!st.key) return <NoKey {...q} />;
  return (
    <>
      <div class="cm-tlac">
        <Act testid="ceiling-words-go" main run={() => void designCeiling(s, p)}>
          Navrhnout
        </Act>
      </div>
      <Note>AI použije stejné úrovně a hrany jako vy, nic zvláštního po ní nezůstane.</Note>
    </>
  );
}

const Reply = ({ p }: P) =>
  p.reply ? (
    <p class={p.bad ? 'vzkaz' : 'cl-ai'} data-testid="ceiling-words-reply">
      {p.reply}
    </p>
  ) : null;

export function WordsPage({ sum, ...q }: P & { sum: CeilingSummary }) {
  const { s, p } = q;
  const ready = proposed(s, p);
  return (
    <div class="cm-in" data-testid="ceiling-words">
      <button
        type="button"
        class="cp-b cm-zpet"
        data-testid="ceiling-words-back"
        onClick={() => closeWords(s, p)}
      >
        <Glyph d="back" />
        Popsat slovy
      </button>
      <label class="cl-slovy">
        <span>Co má podhled umět</span>
        <textarea
          data-testid="ceiling-words-text"
          placeholder={CEILING_SENTENCE}
          value={p.text}
          disabled={p.running}
          onInput={(e) => {
            p.text = e.currentTarget.value;
          }}
        />
      </label>
      {ready ? <Design {...q} /> : <Ask {...q} />}
      <Reply {...q} />
      {ready &&
        sum.issues.map((i) => (
          <p key={i.message} class="vzkaz" data-testid={`ceiling-issue-${i.kind}`}>
            <b>{i.title}.</b> {i.message}
          </p>
        ))}
    </div>
  );
}
