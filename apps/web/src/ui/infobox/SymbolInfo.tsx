// Info box vybraných značek 2D (návrh Značky 2D, Z1): natočení, zrcadlení, maska, Nahradit, Rozložit.
// Jen příkazy symbol.* z registru (stejné jako AI).
import { type SymbolInstance } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Section } from './Section.tsx';
import { SymbolPlanOrder } from '../furniture/PlanOrder.tsx';
import { Input } from '../kit/Input.tsx';
import { typedNumber } from '../kit/typed-number.ts';
import { common, MIXED, MixedOption, Tick } from '../kit/mixed.tsx';

export function SelectedSymbolsInfo({ s, symbols }: { s: Session; symbols: readonly SymbolInstance[] }) {
  const ids = symbols.map((x) => x.id);
  if (!symbols.length) return null;
  const blocks = Object.values(s.model.blocks).filter((b) => b.purpose === 'symbol');
  const angle = common(symbols, (x) => x.angleDeg);
  const blockId = common(symbols, (x) => x.blockId);
  const update = (p: Record<string, unknown>) => s.run('symbol.update', { ids, ...p });
  return (
    <>
      <Section
        title={blockId ? `Značka – ${s.model.blocks[blockId]?.name ?? '?'}` : `Značky (${symbols.length})`}
        testid="symbol-info"
      >
        <label>
          Natočení °{' '}
          <Input
            data-testid="symbol-angle"
            type="number"
            value={angle ?? ''}
            mixed={angle === undefined}
            onChange={(e) => {
              const angleDeg = typedNumber(e.currentTarget.value);
              if (Number.isFinite(angleDeg)) update({ angleDeg });
            }}
          />
        </label>
        <label class="check">
          <Tick
            testid="symbol-mirror-h"
            checked={common(symbols, (x) => !!x.mirrorH)}
            on={(mirrorH) => update({ mirrorH })}
          />
          Zrcadlit vodorovně
        </label>
        <label class="check">
          <Tick
            testid="symbol-mirror-v"
            checked={common(symbols, (x) => !!x.mirrorV)}
            on={(mirrorV) => update({ mirrorV })}
          />
          Zrcadlit svisle
        </label>
        <label class="check">
          <Tick
            testid="symbol-mask"
            checked={common(symbols, (x) => !!x.mask)}
            on={(mask) => update({ mask })}
          />
          Maskovací plocha
        </label>
        <label>
          Nahradit{' '}
          <select
            value={blockId ?? MIXED}
            onChange={(e) => s.run('symbol.replace', { ids, blockId: e.currentTarget.value })}
          >
            <MixedOption on={blockId === undefined} />
            {blocks.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        <button onClick={() => s.run('symbol.explode', { ids, viewId: s.viewId })}>Rozložit</button>
        <button onClick={() => s.run('selection.delete', { symbolIds: ids })}>
          Smazat <kbd>Del</kbd>
        </button>
      </Section>
      <SymbolPlanOrder s={s} symbols={symbols} />
    </>
  );
}
