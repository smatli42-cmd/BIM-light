// Info box vybraných značek 2D (návrh Značky 2D, Z1): natočení, zrcadlení, maska, Nahradit, Rozložit.
// Jen příkazy symbol.* z registru (stejné jako AI).
import { type SymbolInstance } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Section } from './Section.tsx';
import { SymbolPlanOrder } from '../furniture/PlanOrder.tsx';
import { Input } from '../kit/Input.tsx';
import { typedNumber } from '../kit/typed-number.ts';

export function SelectedSymbolsInfo({ s, symbols }: { s: Session; symbols: readonly SymbolInstance[] }) {
  const ids = symbols.map((x) => x.id);
  const first = symbols[0];
  if (!first) return null;
  const blocks = Object.values(s.model.blocks).filter((b) => b.purpose === 'symbol');
  const update = (p: Record<string, unknown>) => s.run('symbol.update', { ids, ...p });
  return (
    <>
      <Section title={`Značka – ${s.model.blocks[first.blockId]?.name ?? '?'}`} testid="symbol-info">
        <label>
          Natočení °{' '}
          <Input
            data-testid="symbol-angle"
            type="number"
            value={first.angleDeg}
            onChange={(e) => {
              const angleDeg = typedNumber(e.currentTarget.value);
              if (Number.isFinite(angleDeg)) update({ angleDeg });
              else e.currentTarget.value = String(first.angleDeg);
            }}
          />
        </label>
        <label class="check">
          <input
            data-testid="symbol-mirror-h"
            type="checkbox"
            checked={first.mirrorH}
            onChange={() => update({ mirrorH: !first.mirrorH })}
          />
          Zrcadlit vodorovně
        </label>
        <label class="check">
          <input
            data-testid="symbol-mirror-v"
            type="checkbox"
            checked={first.mirrorV}
            onChange={() => update({ mirrorV: !first.mirrorV })}
          />
          Zrcadlit svisle
        </label>
        <label class="check">
          <input
            data-testid="symbol-mask"
            type="checkbox"
            checked={!!first.mask}
            onChange={() => update({ mask: !first.mask })}
          />
          Maskovací plocha
        </label>
        <label>
          Nahradit{' '}
          <select
            value={first.blockId}
            onChange={(e) => s.run('symbol.replace', { ids, blockId: e.currentTarget.value })}
          >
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
