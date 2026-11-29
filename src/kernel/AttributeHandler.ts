import type { SvgDocument } from '../domain/SvgDocument.js';
import type { Shape } from '../domain/Shape.js';

/** Everything an attribute handler may inspect or change inside the working copy. */
export interface AttributeUpdate {
  readonly document: SvgDocument;
  readonly shape: Shape;
  readonly attr: string;
  readonly value: string;
}

/**
 * Extension point 4: domain semantics of one attribute on one shape kind.
 *
 * `handles` must be a pure predicate. `apply` returns the user-facing message
 * and may throw; the surrounding `set` edit is then rolled back as a whole.
 */
export interface AttributeHandler {
  readonly name: string;
  /** Higher priority wins; equal priority falls back to registration order. */
  readonly priority?: number;
  handles(shape: Shape, attr: string): boolean;
  apply(update: AttributeUpdate): string;
}
