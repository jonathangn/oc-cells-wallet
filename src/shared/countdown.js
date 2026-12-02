/**
 * Whole seconds left until a deadline, never negative.
 *
 * @param {number} deadline
 * @param {number} [now]
 * @returns {number}
 */
export function remainingSeconds(deadline, now = Date.now()) {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}

/**
 * Counts down to a deadline using `Date.now()` rather than accumulated ticks, so
 * a throttled background tab does not drift. `onTick` runs immediately and every
 * second; `onEnd` runs once when the deadline is reached.
 *
 * @param {{
 *   deadline: number,
 *   now?: () => number,
 *   intervalMs?: number,
 *   onTick?: (remaining: number) => void,
 *   onEnd?: () => void,
 * }} options
 * @returns {{start: () => void, stop: () => void, remaining: number}}
 */
export function createCountdown({
  deadline,
  now = () => Date.now(),
  intervalMs = 1000,
  onTick = () => {},
  onEnd = () => {},
}) {
  let timer = null;
  let finished = false;
  let remaining = remainingSeconds(deadline, now());

  function tick() {
    remaining = remainingSeconds(deadline, now());
    onTick(remaining);
    if (remaining <= 0 && !finished) {
      finished = true;
      stop();
      onEnd();
    }
  }

  function stop() {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  }

  function start() {
    if (timer !== null || finished) {
      return;
    }
    tick();
    if (!finished) {
      timer = setInterval(tick, intervalMs);
    }
  }

  return {
    start,
    stop,
    get remaining() {
      return remaining;
    },
  };
}
