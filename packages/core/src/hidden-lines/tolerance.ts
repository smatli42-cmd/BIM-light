// Tolerance viditelnosti čar společné pro hrany, průniky i zakrývání.
import type { LineScene } from './types.ts';

/** Zvětšení trojúhelníků při ořezu (mm papíru) – sousední na sebe naváží. */
export const GROW = 2e-5;
/** Plocha blíž než hrana o tolik (mm) ji zakryje; tolik smí být i hrana od své plochy. */
export const SLACK = 0.5;
/** Měřítko, se kterým se počítá u perspektivy (mm modelu na mm papíru). */
const PERSPECTIVE_UNIT = 100;

/**
 * Kosinus, pod kterým je plocha přivrácená. Plocha viděná (téměř) hranou se bere jako odvrácená: obrys je pak její
 * bližší hrana. V kresbě je totiž užší než zvětšení trojúhelníků, takže by vzdálenější hranu zakryl její soused.
 */
export function towardOf(scene: LineScene): number {
  const unit = scene.projector.frame ? PERSPECTIVE_UNIT : scene.unit;
  return -Math.max(1e-3, (1.5 * GROW * unit) / SLACK);
}
