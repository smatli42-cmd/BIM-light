// Seznam zaškrtávátek s pořadím (údaje razítka místnosti, volba-seznam položky kresby): zapnuté jsou nahoře
// v pořadí a šipky je posunou, vypnuté pod nimi.
interface Props {
  readonly all: readonly string[];
  readonly on: readonly string[];
  readonly names: Readonly<Record<string, string>>;
  readonly testid: string;
  readonly disabled?: boolean;
  readonly save: (next: string[]) => void;
}

function Arrows({ p, f, i }: { p: Props; f: string; i: number }) {
  const move = (d: number) => {
    const next = p.on.filter((x) => x !== f);
    next.splice(Math.max(0, Math.min(next.length, i + d)), 0, f);
    p.save(next);
  };
  const arrow = (d: -1 | 1, label: string, sign: string, end: boolean) => (
    <button
      aria-label={label}
      data-testid={`${p.testid}-${d < 0 ? 'up' : 'down'}-${f}`}
      disabled={p.disabled || end}
      onClick={() => move(d)}
    >
      {sign}
    </button>
  );
  return (
    <span>
      {arrow(-1, 'Výš', '↑', i === 0)}
      {arrow(1, 'Níž', '↓', i === p.on.length - 1)}
    </span>
  );
}

export function OrderedChecks(p: Props) {
  return (
    <>
      {[...p.on, ...p.all.filter((f) => !p.on.includes(f))].map((f) => {
        const i = p.on.indexOf(f);
        return (
          <div key={f} class="ib-row" data-testid={`${p.testid}-${f}`}>
            <label class="check">
              <input
                type="checkbox"
                data-testid={`${p.testid}-on-${f}`}
                disabled={p.disabled}
                checked={i >= 0}
                onChange={(e) => p.save(e.currentTarget.checked ? [...p.on, f] : p.on.filter((x) => x !== f))}
              />
              {p.names[f] ?? f}
            </label>
            {i >= 0 && <Arrows p={p} f={f} i={i} />}
          </div>
        );
      })}
    </>
  );
}
