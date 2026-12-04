import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCountdown, remainingSeconds } from './countdown.js';

describe('countdown', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-03-01T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('calculates whole seconds from a deadline', () => {
    const now = Date.now();
    expect(remainingSeconds(now + 3_000, now)).toBe(3);
    expect(remainingSeconds(now + 500, now)).toBe(1);
    expect(remainingSeconds(now - 1, now)).toBe(0);
  });

  it('ticks every second and ends once', async () => {
    const ticks = [];
    const onEnd = vi.fn();
    const countdown = createCountdown({
      deadline: Date.now() + 3_000,
      onTick: (remaining) => ticks.push(remaining),
      onEnd,
    });

    countdown.start();
    await vi.advanceTimersByTimeAsync(1_000);
    await vi.advanceTimersByTimeAsync(1_000);
    await vi.advanceTimersByTimeAsync(1_000);
    await vi.advanceTimersByTimeAsync(1_000);

    expect(ticks).toEqual([3, 2, 1, 0]);
    expect(onEnd).toHaveBeenCalledOnce();
  });

  it('ends immediately when the deadline already passed', () => {
    const ticks = [];
    const onEnd = vi.fn();
    createCountdown({
      deadline: Date.now() - 1,
      onTick: (remaining) => ticks.push(remaining),
      onEnd,
    }).start();

    expect(ticks).toEqual([0]);
    expect(onEnd).toHaveBeenCalledOnce();
  });

  it('stops without ending when cancelled', async () => {
    const onEnd = vi.fn();
    const countdown = createCountdown({ deadline: Date.now() + 2_000, onEnd });

    countdown.start();
    countdown.stop();
    await vi.advanceTimersByTimeAsync(5_000);

    expect(onEnd).not.toHaveBeenCalled();
  });
});
