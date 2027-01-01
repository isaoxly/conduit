export interface DiffLine {
  type: "context" | "add" | "remove";
  text: string;
  oldLine?: number;
  newLine?: number;
}

const MAX_DIFF_LINES = 1500;

export function computeLineDiff(before: string, after: string): DiffLine[] {
  const oldLines = before.length > 0 ? before.replace(/\r\n/g, "\n").split("\n") : [];
  const newLines = after.length > 0 ? after.replace(/\r\n/g, "\n").split("\n") : [];

  if (oldLines.length === 0 && newLines.length === 0) {
    return [];
  }

  // Avoid quadratic memory/time spikes on very large configs.
  if (oldLines.length > MAX_DIFF_LINES || newLines.length > MAX_DIFF_LINES) {
    return [
      ...oldLines.map((text, idx) => ({ type: "remove" as const, text, oldLine: idx + 1 })),
      ...newLines.map((text, idx) => ({ type: "add" as const, text, newLine: idx + 1 })),
    ];
  }

  const m = oldLines.length;
  const n = newLines.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (oldLines[i] === newLines[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (oldLines[i] === newLines[j]) {
      result.push({ type: "context", text: oldLines[i], oldLine: i + 1, newLine: j + 1 });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      result.push({ type: "remove", text: oldLines[i], oldLine: i + 1 });
      i++;
    } else {
      result.push({ type: "add", text: newLines[j], newLine: j + 1 });
      j++;
    }
  }

  while (i < m) {
    result.push({ type: "remove", text: oldLines[i], oldLine: i + 1 });
    i++;
  }
  while (j < n) {
    result.push({ type: "add", text: newLines[j], newLine: j + 1 });
    j++;
  }

  return result;
}
