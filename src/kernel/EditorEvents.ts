import type { SvgDocument } from '../domain/SvgDocument.js';

export interface EditorEvent {
  /** baseline: init/read/save established a new saved-document baseline. */
  readonly kind: 'baseline' | 'change';
  readonly document: SvgDocument;
}

export interface EditorEvents {
  subscribe(listener: (event: EditorEvent) => void): () => void;
}
