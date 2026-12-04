// Canonical snapshots contain primitives, arrays, and plain records.
export function freezeSnapshotData<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    for (const child of Object.values(value) as unknown[]) {
      freezeSnapshotData(child);
    }
    Object.freeze(value);
  }
  return value;
}

export function copySnapshotData<T>(value: T, copies?: WeakMap<object, object>): T {
  if (typeof value !== 'object' || value === null) return value;
  const existing = copies?.get(value);
  if (existing) return existing as T;

  let copy: object;
  if (Array.isArray(value)) {
    copy = value.map((child: unknown) => copySnapshotData(child, copies));
  } else {
    copy = Object.fromEntries(
      Object.entries(value).map(([key, child]: [string, unknown]) => [key, copySnapshotData(child, copies)]),
    );
    if (Object.getPrototypeOf(value) === null) Object.setPrototypeOf(copy, null);
  }
  Object.freeze(copy);
  copies?.set(value, copy);
  return copy as T;
}
