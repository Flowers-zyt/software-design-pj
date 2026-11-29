import type { Shape } from '../domain/Shape.js';

/** Read side needed by the SVG codec; implemented by the live plugin registry. */
export interface ShapeCatalog {
  fromSvg(tag: string, id: string, attributes: Readonly<Record<string, string>>, text: string): Shape;
  validateRead(shape: Shape): void;
}
