import { Group } from '../../domain/Group.js';
import { Rectangle } from '../../domain/Rectangle.js';
import { Text } from '../../domain/Text.js';
import { NumberValue } from '../../domain/NumberValue.js';
import type { Shape } from '../../domain/Shape.js';

/**
 * Composite shape plugin: an SVG `<g data-kind="box">` with one rect and one
 * text. The tree shows it as `g#id (box)`; messages use `box#id`.
 */
export class Box extends Group {
  constructor(id: string) {
    super(id);
    this.importAttributes({ 'data-kind': 'box' });
  }

  override get type(): string { return 'box'; }
  override get xmlTag(): string { return 'g'; }
  override get canUngroup(): boolean { return false; }

  get fillRectangle(): Rectangle {
    const child = this.children.find(shape => shape.id === `${this.id}-rect`);
    if (!(child instanceof Rectangle)) throw new Error(`invalid box ${this.label}: missing rect#${this.id}-rect`);
    return child;
  }

  get labelText(): Text {
    const child = this.children.find(shape => shape.id === `${this.id}-label`);
    if (!(child instanceof Text)) throw new Error(`invalid box ${this.label}: missing text#${this.id}-label`);
    return child;
  }

  setFill(value: string): void { this.fillRectangle.set('fill', value); }
  setLabel(value: string): void { this.labelText.set('text', value); }

  override canRemoveChild(shape: Shape): boolean {
    return shape.id !== `${this.id}-rect` && shape.id !== `${this.id}-label`;
  }

  override summary(): string {
    return [`g#${this.id}`, this.styleSummary()].filter(Boolean).join(' ');
  }

  override copy(): Box {
    const copy = new Box(this.id);
    this.copyStateTo(copy);
    for (const child of this.children) copy.insert(child.copy());
    return copy;
  }

  static override create(id: string, params: readonly string[]): Box {
    NumberValue.count(params, 5, 5, 'create box <id> <x> <y> <w> <h> "label" [in <containerId>]');
    const x = NumberValue.parse(params[0]!);
    const y = NumberValue.parse(params[1]!);
    const labelX = NumberValue.format(NumberValue.finite(x + 20));
    const labelY = NumberValue.format(NumberValue.finite(y + 35));
    const box = new Box(id);
    const rectangle = new Rectangle(`${id}-rect`, params[0]!, params[1]!, params[2]!, params[3]!);
    rectangle.set('fill', '#4a90d9');
    box.insert(rectangle);
    box.insert(new Text(`${id}-label`, labelX, labelY, params[4]!));
    return box;
  }

  static override fromSvg(id: string): Box { return new Box(id); }
}
