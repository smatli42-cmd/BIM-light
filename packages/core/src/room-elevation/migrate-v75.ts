// Migrace 75 → 76: nová část modelu – rozvinuté pohledy místností (výkres obkladu), zatím prázdná.
type Obj = Record<string, unknown>;

export const projectV75toV76 = (data: Obj): Obj => ({
  ...data,
  roomElevations: data['roomElevations'] ?? {},
});
