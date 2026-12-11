/** Per-process idempotency: a key sends once, later calls get the first id. */
export class SentKeys {
  private ids = new Map<string, string>();

  async once(key: string, send: () => Promise<string>) {
    const seen = this.ids.get(key);
    if (seen) return { id: seen };
    const id = await send();
    this.ids.set(key, id);
    return { id };
  }

  clear() {
    this.ids.clear();
  }
}
