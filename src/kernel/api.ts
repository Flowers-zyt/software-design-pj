/**
 * Public plugin API. Plugins import only this file; it contains the four
 * extension-point interfaces and the kernel services plugins are allowed to use.
 */
export type { AttributeHandler, AttributeUpdate } from './AttributeHandler.js';
export type { Command, CommandContext } from './Command.js';
export type { DirectoryEntry, DirectoryEntryKind, DirectoryReader } from './DirectoryReader.js';
export { EditCommand } from './EditCommand.js';
export type { EditorApi } from './EditorApi.js';
export type { EditorEvent, EditorEvents } from './EditorEvents.js';
export type { ExtensionRegistryView } from './ExtensionRegistryView.js';
export { helpLine } from './HelpText.js';
export type { HostServices } from './HostServices.js';
export type { Plugin, PluginContext } from './Plugin.js';
export type { PluginContributions, PluginMetadata, RegistrationCategory } from './PluginMetadata.js';
export type { ShapeCatalog } from './ShapeCatalog.js';
export type { ShapeProvider } from './ShapeProvider.js';
export type { TreeDecorator, TreeLine, TreeRenderContext } from './TreeDecorator.js';
export { TreeFormatter } from './TreeFormatter.js';
