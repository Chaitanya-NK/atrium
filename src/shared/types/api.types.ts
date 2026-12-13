/** What every server action returns: data on success, a code on failure. Never a thrown error. */
export type ActionResult<TData = undefined, TCode extends string = string> =
  { ok: true; data: TData } | { ok: false; code: TCode };
