/** What every server action returns: data on success, a code on failure. Never a thrown error. */
export type ActionResult<TData = undefined, TCode extends string = string> =
  { ok: true; data: TData } | { ok: false; code: TCode };

/** The JSON shape every /api route returns. */
export type ApiResponse<TData> = { ok: true; data: TData } | { ok: false; code: string };

/** Failures any server action can return, on top of its own business-rule codes. */
export type CommonActionCode = 'unauthenticated' | 'forbidden' | 'invalid_input' | 'server_error';
