/** Thrown by httpClient when an /api route answers { ok: false }. */
export class ApiError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
  ) {
    super(`API error: ${code}`);
    this.name = 'ApiError';
  }
}
