const RETRY_MS = 2000;

/** Fetches a part of the game that is a file of its own, and keeps at it while the network is down. `what` is for the console. */
export async function insist<T>(what: string, fetch: () => Promise<T>): Promise<T> {
  for (;;) {
    try {
      return await fetch();
    } catch (e) {
      console.warn(`The ${what} did not load; trying again`, e);
      await new Promise((again) => setTimeout(again, RETRY_MS));
    }
  }
}
