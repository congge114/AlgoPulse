interface Entry {
  readonly id: string;
  readonly priority: number;
}

export class MinHeap {
  private readonly heap: Entry[] = [];
  private readonly positions = new Map<string, number>();

  get entries(): readonly Entry[] { return this.heap; }

  upsert(id: string, priority: number): void {
    let index = this.positions.get(id) ?? this.heap.length;
    this.heap[index] = { id, priority };
    this.positions.set(id, index);
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (!this.less(index, parent)) break;
      this.swap(index, parent);
      index = parent;
    }
  }

  pop(): Entry | undefined {
    const first = this.heap[0];
    const last = this.heap.pop();
    if (!first || !last) return undefined;
    this.positions.delete(first.id);
    if (first === last) return first;

    this.heap[0] = last;
    this.positions.set(last.id, 0);
    let index = 0;
    while (index * 2 + 1 < this.heap.length) {
      const left = index * 2 + 1;
      const right = left + 1;
      const child = right < this.heap.length && this.less(right, left) ? right : left;
      if (!this.less(child, index)) break;
      this.swap(index, child);
      index = child;
    }
    return first;
  }

  private less(a: number, b: number): boolean {
    const first = this.heap[a]!;
    const second = this.heap[b]!;
    return first.priority < second.priority ||
      (first.priority === second.priority && first.id < second.id);
  }

  private swap(a: number, b: number): void {
    const first = this.heap[a]!;
    const second = this.heap[b]!;
    this.heap[a] = second;
    this.heap[b] = first;
    this.positions.set(first.id, b);
    this.positions.set(second.id, a);
  }
}
