/** Comparación tolerante de la transcripción con la frase objetivo. */

export interface WordScore {
  word: string;
  state: "correct" | "close" | "wrong";
}

function distance(a: string, b: string): number {
  const rows = a.length + 1;
  const cols = b.length + 1;
  let previous = Array.from({ length: cols }, (_, index) => index);
  for (let row = 1; row < rows; row += 1) {
    const current = [row];
    for (let col = 1; col < cols; col += 1) {
      current[col] = Math.min(
        current[col - 1] + 1,
        previous[col] + 1,
        previous[col - 1] + (a[row - 1] === b[col - 1] ? 0 : 1),
      );
    }
    previous = current;
  }
  return previous[cols - 1];
}

function similarity(a: string, b: string): number {
  const longest = Math.max(a.length, b.length);
  if (longest === 0) return 1;
  return 1 - distance(a, b) / longest;
}

export function scorePronunciation(
  expected: string,
  transcript: string,
  fold: (text: string) => string,
): { score: number; words: WordScore[] } {
  const target = expected.split(/\s+/).filter(Boolean);
  const heard = transcript.split(/\s+/).filter(Boolean).map(fold);
  let points = 0;

  const words = target.map((word, index) => {
    const wanted = fold(word);
    const got = heard[index] ?? "";
    if (wanted === got) {
      points += 1;
      return { word, state: "correct" as const };
    }
    if (got && similarity(wanted, got) >= 0.6) {
      points += 0.5;
      return { word, state: "close" as const };
    }
    return { word, state: "wrong" as const };
  });

  return {
    score: target.length === 0 ? 0 : Math.round((points / target.length) * 100),
    words,
  };
}
