// Společné hodnoty víc vybraných kusů (koncepce rozhraní, část D: „rozdílné hodnoty ‚různé‘“). `undefined` = kusy
// se liší: pole je prázdné s nápisem „různé“, výběr ukáže „různé“ a zaškrtávátko pomlčku. Dokud člověk hodnotu
// nezadá, nic se nezapíše – dřív pole ukázalo hodnotu prvního kusu a Enter ji zapsal všem.
export const MIXED = 'různé';

/** Hodnota, ve které se všechny kusy shodnou; jinak undefined. */
export function common<X, T>(items: readonly X[], of: (x: X) => T): T | undefined {
  const [first, ...rest] = items.map(of);
  return rest.every((v) => v === first) ? first : undefined;
}

/** První volba výběru, když se kusy liší; vybrat ji nejde. */
export const MixedOption = ({ on }: { on: boolean }) =>
  on ? (
    <option value={MIXED} disabled>
      {MIXED}
    </option>
  ) : null;

/** Zaškrtávátko; `undefined` = kusy se liší (pomlčka), kliknutí zaškrtne všem. */
export function Tick(p: { testid: string; checked: boolean | undefined; on: (v: boolean) => void }) {
  return (
    <input
      type="checkbox"
      data-testid={p.testid}
      ref={(el) => {
        if (el) el.indeterminate = p.checked === undefined;
      }}
      checked={!!p.checked}
      title={p.checked === undefined ? MIXED : undefined}
      onChange={(e) => p.on(e.currentTarget.checked)}
    />
  );
}
