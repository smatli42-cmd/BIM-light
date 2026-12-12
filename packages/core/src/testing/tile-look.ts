// Povrch s formátem dlaždic pro testy (Rozhodl Code 24): typ úpravy povrchu bere formát, spáru, vazbu
// a natočení z povrchu – test si povrch vytvoří stejným příkazem jako uživatel (appearance.create).
interface Runner {
  run(name: string, params: unknown): readonly string[];
}

export interface TestTile {
  readonly width: number;
  readonly height: number;
  readonly joint: number;
  readonly bond?: string;
  readonly rotation?: number;
  readonly jointColor?: string;
}

/** Vytvoří povrch se šrafou z dílců v daném formátu a vrátí jeho id. */
export function tileLookOf(f: Runner, t: TestTile): string {
  const [id] = f.run('appearance.create', {
    name: `Dlaždice ${t.width} × ${t.height}`,
    color: '#d0d0d0',
    hatchId: 'hatch.dlazba-300',
    format: { width: t.width, height: t.height, joint: t.joint, ...(t.bond && { bond: t.bond }) },
    ...(t.rotation !== undefined && { angle: t.rotation }),
    ...(t.jointColor && { lineColor: t.jointColor }),
  });
  if (!id) throw new Error('Povrch nevznikl');
  return id;
}
