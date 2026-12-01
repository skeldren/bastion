/** Check immediately before opening an external connection. An in-flight command
 * retains its actual outcome even if it completes after the deadline. */
export async function beforeActionDeadline<T>(
  expiresAt: string | null | undefined,
  dispatch: () => Promise<T>,
  now = Date.now(),
): Promise<T> {
  if (expiresAt != null) {
    const deadline = Date.parse(expiresAt);
    if (!Number.isFinite(deadline) || deadline <= now)
      throw new Error("action_expired");
  }
  return dispatch();
}
