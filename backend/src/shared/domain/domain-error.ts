/**
 * Base shape for expected business failures travelling on the failure track.
 * `code` is a stable identifier the frontend translates (i18n), never a
 * human sentence.
 */
export interface DomainError<C extends string = string> {
  readonly code: C;
  readonly message: string;
}
