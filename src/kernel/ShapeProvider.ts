import type { Shape } from '../domain/Shape.js';

/**
 * Extension point 1: one shape type.
 *
 * `matchesSvg` decodes a tag/discriminator pair; a higher `svgPriority` wins
 * when several providers claim the same tag (for example `g` vs a composite
 * encoded as `<g data-kind="...">`).
 */
export interface ShapeProvider {
  readonly type: string;
  /** One exact line for `help`; the provider owns command syntax and wording. */
  readonly helpLine: string;
  readonly svgPriority: number;
  matchesSvg(tag: string, attributes: Readonly<Record<string, string>>): boolean;
  create(id: string, params: readonly string[]): Shape;
  fromSvg(id: string, attributes: Readonly<Record<string, string>>, text: string): Shape;
  /** Called after the whole subtree has been decoded; may reject a malformed composite. */
  validateRead?(shape: Shape): void;
  /** Creation message; defaults to `<label> created`. */
  describeCreation?(shape: Shape): string;
}
