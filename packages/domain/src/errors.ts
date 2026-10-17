export class DomainError extends Error {
  constructor(
    public code: string,
    public status: 400 | 403 | 404 | 409 | 429 = 400,
  ) {
    super(code);
  }
}
