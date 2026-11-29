import type { Plugin, PluginContext } from '../../kernel/api.js';
import type { PluginMetadata } from '../../kernel/api.js';
import { RectangleShapeProvider } from './shapes/RectangleShapeProvider.js';
import { CircleShapeProvider } from './shapes/CircleShapeProvider.js';
import { EllipseShapeProvider } from './shapes/EllipseShapeProvider.js';
import { LineShapeProvider } from './shapes/LineShapeProvider.js';
import { TextShapeProvider } from './shapes/TextShapeProvider.js';
import { GroupShapeProvider } from './shapes/GroupShapeProvider.js';
import { InitCommand } from './commands/InitCommand.js';
import { ReadCommand } from './commands/ReadCommand.js';
import { SaveCommand } from './commands/SaveCommand.js';
import { CanvasCommand } from './commands/CanvasCommand.js';
import { CreateCommand } from './commands/CreateCommand.js';
import { DeleteCommand } from './commands/DeleteCommand.js';
import { MoveCommand } from './commands/MoveCommand.js';
import { ScaleCommand } from './commands/ScaleCommand.js';
import { SetCommand } from './commands/SetCommand.js';
import { GroupCommand } from './commands/GroupCommand.js';
import { UngroupCommand } from './commands/UngroupCommand.js';
import { AddToCommand } from './commands/AddToCommand.js';
import { FrontCommand } from './commands/FrontCommand.js';
import { BackCommand } from './commands/BackCommand.js';
import { TreeCommand } from './commands/TreeCommand.js';
import { ShowCommand } from './commands/ShowCommand.js';
import { UndoCommand } from './commands/UndoCommand.js';
import { RedoCommand } from './commands/RedoCommand.js';
import { HelpCommand } from './commands/HelpCommand.js';

const COMMANDS = ['init', 'read', 'save', 'canvas', 'create', 'delete', 'move', 'scale', 'set',
  'group', 'ungroup', 'addto', 'front', 'back', 'tree', 'show', 'undo', 'redo', 'help'] as const;
const SHAPES = ['rect', 'circle', 'ellipse', 'line', 'text', 'g'] as const;

/** Default assembly: exactly the Phase 1 shapes and commands, installed through the registry. */
export class BuiltinPlugin implements Plugin {
  static readonly metadata: PluginMetadata = {
    name: '@svgframe/plugin-builtin',
    contributes: { shapes: SHAPES, commands: COMMANDS },
  };

  activate(context: PluginContext): void {
    context.registerShape(new RectangleShapeProvider());
    context.registerShape(new CircleShapeProvider());
    context.registerShape(new EllipseShapeProvider());
    context.registerShape(new LineShapeProvider());
    context.registerShape(new TextShapeProvider());
    context.registerShape(new GroupShapeProvider());
    context.registerCommand(new InitCommand());
    context.registerCommand(new ReadCommand());
    context.registerCommand(new SaveCommand());
    context.registerCommand(new CanvasCommand());
    context.registerCommand(new CreateCommand());
    context.registerCommand(new DeleteCommand());
    context.registerCommand(new MoveCommand());
    context.registerCommand(new ScaleCommand());
    context.registerCommand(new SetCommand());
    context.registerCommand(new GroupCommand());
    context.registerCommand(new UngroupCommand());
    context.registerCommand(new AddToCommand());
    context.registerCommand(new FrontCommand());
    context.registerCommand(new BackCommand());
    context.registerCommand(new TreeCommand());
    context.registerCommand(new ShowCommand());
    context.registerCommand(new UndoCommand());
    context.registerCommand(new RedoCommand());
    context.registerCommand(new HelpCommand());
  }
}
