import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PresenceTracker } from "./presence";

describe("PresenceTracker", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("expire une fois le délai de grâce écoulé", () => {
    const tracker = new PresenceTracker(1000);
    const onExpire = vi.fn();

    tracker.connect("a");
    tracker.disconnect("a", onExpire);

    vi.advanceTimersByTime(999);
    expect(onExpire).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it("annule l'expiration si le client revient à temps", () => {
    const tracker = new PresenceTracker(1000);
    const onExpire = vi.fn();

    tracker.connect("a");
    tracker.disconnect("a", onExpire);
    vi.advanceTimersByTime(500);
    tracker.connect("a");
    vi.advanceTimersByTime(5000);

    expect(onExpire).not.toHaveBeenCalled();
    expect(tracker.isConnected("a")).toBe(true);
  });

  it("attend la fermeture du dernier onglet", () => {
    const tracker = new PresenceTracker(1000);
    const onExpire = vi.fn();

    tracker.connect("a");
    tracker.connect("a");
    tracker.disconnect("a", onExpire);
    vi.advanceTimersByTime(5000);

    expect(onExpire).not.toHaveBeenCalled();
    expect(tracker.isConnected("a")).toBe(true);
  });
});
