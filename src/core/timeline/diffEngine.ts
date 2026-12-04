import type { StatePatchOp } from '../types/snapshot';

type Path = StatePatchOp['path'];
type PlainObject = Record<string | number, unknown>;

function isPlainObject(value: unknown): value is PlainObject {
  if (typeof value !== 'object' || value === null) return false;
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

export function createStatePatches(prevState: unknown, nextState: unknown): StatePatchOp[] {
  const patches: StatePatchOp[] = [];

  function compare(prev: unknown, next: unknown, path: Path): void {
    if (Object.is(prev, next)) return;

    if (Array.isArray(prev) && Array.isArray(next)) {
      const sharedLength = Math.min(prev.length, next.length);
      // A missing slot differs from a slot containing undefined.
      for (let index = 0; index < sharedLength; index++) {
        if (Object.hasOwn(prev, index) && !Object.hasOwn(next, index)) {
          patches.push({ path, value: next });
          return;
        }
      }

      let resultingLength = prev.length;
      for (let index = 0; index < next.length; index++) {
        if (!Object.hasOwn(next, index)) continue;
        if (Object.hasOwn(prev, index)) {
          compare(prev[index], next[index], [...path, index]);
        } else {
          patches.push({ path: [...path, index], value: next[index] });
          resultingLength = Math.max(resultingLength, index + 1);
        }
      }
      if (resultingLength !== next.length) {
        patches.push({ path: [...path, 'length'], value: next.length });
      }
      return;
    }

    if (
      isPlainObject(prev) && isPlainObject(next) &&
      Object.getPrototypeOf(prev) === Object.getPrototypeOf(next) &&
      Object.keys(prev).every((key) => Object.hasOwn(next, key))
    ) {
      for (const key of Object.keys(next)) {
        if (Object.hasOwn(prev, key)) {
          compare(prev[key], next[key], [...path, key]);
        } else {
          patches.push({ path: [...path, key], value: next[key] });
        }
      }
      return;
    }

    // The canonical patch contract only supports assignment. Replace a
    // container to remove a property without conflating it with undefined.
    patches.push({ path, value: next });
  }

  compare(prevState, nextState, []);
  return patches;
}

export function applyStatePatches<T>(baseState: T, patches: readonly StatePatchOp[]): T {
  const owned = new WeakSet<object>();

  function update(node: unknown, path: Path, depth: number, value: unknown): unknown {
    const key = path[depth];
    if (key === undefined) return value;

    let copy: PlainObject | unknown[];
    if (Array.isArray(node)) {
      copy = owned.has(node) ? node : node.slice();
      if (key === 'length' && depth === path.length - 1 && typeof value === 'number') {
        owned.add(copy);
        (copy as unknown[]).length = value;
        return copy;
      }
    } else if (isPlainObject(node)) {
      copy = owned.has(node) ? node : { ...node };
      if (Object.getPrototypeOf(node) === null) Object.setPrototypeOf(copy, null);
    } else {
      throw new TypeError(`Patch path has no container at depth ${depth}`);
    }

    owned.add(copy);
    const child: unknown = Object.hasOwn(copy, key)
      ? (copy as PlainObject)[key]
      : undefined;
    Object.defineProperty(copy, key, {
      value: update(child, path, depth + 1, value),
      enumerable: true,
      writable: true,
      configurable: true,
    });
    return copy;
  }

  let result: unknown = baseState;
  for (const { path, value } of patches) {
    result = update(result, path, 0, value);
  }
  return result as T;
}
