// Tells the caches who is signed in. One listener for the whole app.

type Session = { user: { id: string } } | null;
type AuthClient = {
  onAuthStateChange(listener: (event: string, session: Session) => void): { data: { subscription: { unsubscribe(): void } } };
};

/**
 * `postUser` tells the service worker, which keys what it keeps by user.
 * `clearCaches` drops pages and answers of the last person; done from the page
 * too, since the worker may not control it yet. `resetTools` drops live stock.
 */
export function startAuthCacheBridge(
  auth: AuthClient,
  { postUser, clearCaches, resetTools }: { postUser: (userId: string | null) => void; clearCaches: () => void; resetTools: () => void },
): () => void {
  let previous: string | null | undefined; // undefined: nothing heard yet
  const { data } = auth.onAuthStateChange((event, session) => {
    const next = session?.user.id ?? null;
    const changed = previous !== next;
    const switched = Boolean(previous && next && changed);
    previous = next;
    postUser(next);
    if (next === null || switched) clearCaches();
    if (changed || event === "USER_UPDATED" || event === "TOKEN_REFRESHED") resetTools();
  });
  return () => data.subscription.unsubscribe();
}
