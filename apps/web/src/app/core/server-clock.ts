/**
 * What time it is on the server, told from the pings. A page busy drawing or making its materials reads an answer late,
 * and would take that delay for distance: only the quickest answer of the last ones counts.
 */
export class ServerClock {
  private seen: { trip: number; ahead: number }[] = [];

  /** An answer to the ping sent at `sent`, read at `now` (both on this page's clock), with the server's own time. Returns the round trip in ms. */
  heard(sent: number, now: number, server: number): number {
    const trip = Math.max(0, now - sent);
    this.seen.push({ trip, ahead: server - (sent + now) / 2 });
    if (this.seen.length > 60) this.seen.shift();
    return trip;
  }

  /** A moment told by the server, on this page's clock; null while it has not answered yet. */
  here(server: number): number | null {
    const best = this.seen.reduce<{ trip: number; ahead: number } | null>((a, b) => (a && a.trip <= b.trip ? a : b), null);
    return best && server - best.ahead;
  }
}
