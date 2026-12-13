const WINDOW_MS = 1_000;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class SlidingWindowRateLimiter {
  private readonly requestStarts: number[] = [];

  constructor(
    private readonly maxRequests: number,
    private readonly now: () => number = Date.now,
    private readonly sleep: (ms: number) => Promise<void> = wait,
  ) {
    if (!Number.isInteger(maxRequests) || maxRequests < 1) {
      throw new RangeError("The request limit must be a positive integer.");
    }
  }

  async acquire(): Promise<void> {
    while (true) {
      const currentTime = this.now();
      while (
        this.requestStarts.length > 0 &&
        this.requestStarts[0] <= currentTime - WINDOW_MS
      ) {
        this.requestStarts.shift();
      }

      if (this.requestStarts.length < this.maxRequests) {
        this.requestStarts.push(currentTime);
        return;
      }

      const waitMs = Math.max(1, this.requestStarts[0] + WINDOW_MS - currentTime);
      await this.sleep(waitMs);
    }
  }
}
