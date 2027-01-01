type Patched<V> = V extends Record<string, string> ? Record<string, string | null> : V;
type MergePatch<T> = { [K in keyof T]?: Patched<T[K]> };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * The body of a PATCH that changes a record of the library from `before` to `after`, or undefined when they are equal.
 *
 * It is a JSON Merge Patch (RFC 7396), so it has only the fields that differ. In a title or a name, it has only the
 * languages that differ, and null for those that are gone. Lists are replaced as a whole.
 */
export function mergePatch<T extends object>(before: object, after: T): MergePatch<T> | undefined {
  const old = before as Record<string, unknown>;
  const changes = Object.entries(after).flatMap(([key, value]) => {
    if (isObject(old[key]) && isObject(value)) {
      const removed = Object.fromEntries(Object.keys(old[key]).map((name) => [name, null]));
      const change = mergePatch(old[key], { ...removed, ...value });
      return change ? [[key, change]] : [];
    }
    return JSON.stringify(old[key]) === JSON.stringify(value) ? [] : [[key, value]];
  });
  return changes.length ? (Object.fromEntries(changes) as MergePatch<T>) : undefined;
}
