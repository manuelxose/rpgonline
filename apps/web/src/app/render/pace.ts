const SIXTY = 1000 / 60;

/**
 * Which of the screen's frames the board sits out. On a fast screen it draws one in two or three, never fewer than sixty a second:
 * at full tilt a laptop's card overheats within a minute and is slowed to less than half, and then the picture stutters.
 * `now`: the browser's own time for the frame.
 */
export function pacer() {
  let tick = SIXTY, last = -Infinity, drawn = -Infinity;
  return (now: number): boolean => {
    const gap = now - last; last = now;
    if (gap > 2) tick = Math.min(tick * 1.01, gap, SIXTY); // the screen's pace: the shortest gap of late
    if (now - drawn < (Math.floor((SIXTY + 0.4) / tick) - 0.5) * tick) return true;
    drawn = now;
    return false;
  };
}
