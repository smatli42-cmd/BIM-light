/** Tangens půlky sklonu: o kolik se zlom vrstvy na šikmině posune na 1 mm tloušťky. */
export const half = (tilt: number) => Math.tan(Math.atan(tilt) / 2);
