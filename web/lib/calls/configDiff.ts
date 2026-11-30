export type Config = Record<string, unknown>;

type DiffLine = { type: "same" | "add" | "remove"; text: string };

function jsonValue(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(jsonValue).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).sort(
      ([left], [right]) => left.localeCompare(right),
    );
    return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${jsonValue(item)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export function diffConfig(
  current: Config,
  proposed: Config,
): { field: string; before: unknown; after: unknown }[] {
  const fields = new Set([...Object.keys(current), ...Object.keys(proposed)]);
  return [...fields]
    .filter((field) => jsonValue(current[field]) !== jsonValue(proposed[field]))
    .sort((left, right) => left.localeCompare(right))
    .map((field) => ({
      field,
      before: current[field],
      after: proposed[field],
    }));
}

function lines(value: string): string[] {
  return value === "" ? [] : value.split("\n");
}

export function diffLines(before: string, after: string): DiffLine[] {
  const oldLines = lines(before);
  const newLines = lines(after);
  const lengths = Array.from({ length: oldLines.length + 1 }, () =>
    Array<number>(newLines.length + 1).fill(0),
  );

  for (let i = oldLines.length - 1; i >= 0; i -= 1) {
    for (let j = newLines.length - 1; j >= 0; j -= 1) {
      lengths[i][j] =
        oldLines[i] === newLines[j]
          ? lengths[i + 1][j + 1] + 1
          : Math.max(lengths[i + 1][j], lengths[i][j + 1]);
    }
  }

  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < oldLines.length && j < newLines.length) {
    if (oldLines[i] === newLines[j]) {
      result.push({ type: "same", text: oldLines[i] });
      i += 1;
      j += 1;
    } else if (lengths[i + 1][j] >= lengths[i][j + 1]) {
      result.push({ type: "remove", text: oldLines[i] });
      i += 1;
    } else {
      result.push({ type: "add", text: newLines[j] });
      j += 1;
    }
  }
  while (i < oldLines.length) {
    result.push({ type: "remove", text: oldLines[i] });
    i += 1;
  }
  while (j < newLines.length) {
    result.push({ type: "add", text: newLines[j] });
    j += 1;
  }
  return result;
}
