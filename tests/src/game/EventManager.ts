type Handler = (payload: any) => void;

/** Single event bus: items, doors, puzzles and missions all report through it. */
export class EventManager {
  private handlers = new Map<string, Handler[]>();
  on(event: string, h: Handler) {
    const list = this.handlers.get(event) ?? [];
    list.push(h);
    this.handlers.set(event, list);
  }
  emit(event: string, payload?: unknown) {
    for (const h of this.handlers.get(event) ?? []) h(payload);
  }
  clear() {
    this.handlers.clear();
  }
}
