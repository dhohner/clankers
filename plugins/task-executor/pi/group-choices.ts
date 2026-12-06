// The groups the user opened or closed in one session, by group key.
export type GroupChoices = Map<string, boolean>;

// Pi loads the extension again for `/reload`, which ends no session, so the choices live on the
// process instead of in a module variable. One process can host several sessions, so each session
// has its own. The panel stores them nowhere else.
const STORE = Symbol.for("task-executor.pi.group-choices");

type Holder = { [STORE]?: Map<string, GroupChoices> };

function sessions(): Map<string, GroupChoices> {
  // SAFETY: Only this module writes the property under its own symbol.
  const holder = globalThis as Holder;

  return (holder[STORE] ??= new Map());
}

export function sessionChoices(sessionId: string): GroupChoices {
  const all = sessions();
  const choices = all.get(sessionId) ?? new Map();
  all.set(sessionId, choices);

  return choices;
}

export function endSessionChoices(sessionId: string): void {
  sessions().delete(sessionId);
}
