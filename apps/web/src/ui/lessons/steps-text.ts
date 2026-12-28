/** „1 krok“, „4 kroky“, „8 kroků“. */
export const stepsText = (n: number) => `${n} ${n === 1 ? 'krok' : n < 5 ? 'kroky' : 'kroků'}`;
