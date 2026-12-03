/**
 * @file Retry clock for the CoinGecko client.
 * Tests spy on these so backoff does not sleep and jitter stays fixed.
 */

/** Wait and random source used by retry backoff. */
export const retryClock = {
  /**
   * Waits for the given delay.
   *
   * @param ms How long to wait, in milliseconds.
   */
  wait(ms: number): Promise<void> {
    return new Promise((resolve) => {
      setTimeout(resolve, ms);
    });
  },

  /**
   * Returns the full-jitter fraction in the range [0, 1).
   *
   * @returns A number from `Math.random`.
   */
  random(): number {
    return Math.random();
  },
};
