import { messageTokens } from './tokenColors';
import {
  defaultKeymap,
  history,
  historyKeymap,
  isolateHistory,
  redo,
  redoDepth,
  undo,
  undoDepth,
} from '@codemirror/commands';
import { html } from '@codemirror/lang-html';
import { bracketMatching, HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { EditorSelection } from '@codemirror/state';
import {
  Decoration,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
  MatchDecorator,
  ViewPlugin,
  type ViewUpdate,
} from '@codemirror/view';
import { tags } from '@lezer/highlight';

const colors = HighlightStyle.define([
  { tag: tags.tagName, color: '#8040b5' },
  { tag: tags.angleBracket, color: '#53617a' },
  { tag: tags.attributeName, color: '#1559c3' },
  { tag: tags.attributeValue, color: '#087558' },
  { tag: tags.character, color: '#a85611' },
  { tag: tags.invalid, color: '#b42332', textDecoration: 'underline wavy' },
]);

const variableMark = Decoration.mark({ class: 'cm-variableToken' });
const conditionMark = Decoration.mark({ class: 'cm-conditionToken' });
const markers = new MatchDecorator({
  regexp: new RegExp(messageTokens.source + '|' + /data-when="[^"\r\n]*"/.source, 'g'),
  decoration: (match) =>
    match[1] || match[0].startsWith('data-when=') ? conditionMark : variableMark,
});
const tokens = ViewPlugin.define(
  (view) => ({
    decorations: markers.createDeco(view),
    update(update: ViewUpdate) {
      this.decorations = markers.updateDeco(update, this.decorations);
    },
  }),
  { decorations: (plugin) => plugin.decorations },
);

export function createCodeEditor(
  parent: HTMLElement,
  doc: string,
  onChange: (text: string) => void,
  onCursor: (state: { line: number; column: number; canUndo: boolean; canRedo: boolean }) => void,
) {
  const view = new EditorView({
    parent,
    doc,
    extensions: [
      EditorView.contentAttributes.of({
        'aria-label': 'Body HTML',
        'aria-multiline': 'true',
        spellcheck: 'false',
        autocapitalize: 'off',
        autocorrect: 'off',
      }),
      lineNumbers(),
      highlightActiveLine(),
      highlightActiveLineGutter(),
      html(),
      syntaxHighlighting(colors),
      tokens,
      bracketMatching(),
      history(),
      keymap.of([...defaultKeymap, ...historyKeymap]),
      EditorView.lineWrapping,
      EditorView.updateListener.of(({ docChanged, selectionSet, state }) => {
        if (docChanged) onChange(state.doc.toString());
        if (docChanged || selectionSet) {
          const head = state.selection.main.head;
          const line = state.doc.lineAt(head);
          onCursor({
            line: line.number,
            column: head - line.from + 1,
            canUndo: undoDepth(state) > 0,
            canRedo: redoDepth(state) > 0,
          });
        }
      }),
    ],
  });
  return {
    destroy: () => view.destroy(),
    undo: () => {
      undo(view);
      view.focus();
    },
    redo: () => {
      redo(view);
      view.focus();
    },
    insert(key: string) {
      const { from, to } = view.state.selection.main;
      const insert = '{{' + key + '}}';
      view.dispatch({
        changes: { from, to, insert },
        selection: EditorSelection.cursor(from + insert.length),
        scrollIntoView: true,
        annotations: isolateHistory.of('full'),
        userEvent: 'input.insert',
      });
      view.focus();
    },
  };
}
