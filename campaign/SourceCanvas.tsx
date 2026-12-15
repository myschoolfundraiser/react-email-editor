import { ConditionBuilder } from './ConditionBuilder';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Braces,
  Check,
  ChevronDown,
  CodeXml,
  Columns2,
  Eye,
  LockKeyhole,
  Redo2,
  Undo2,
} from 'lucide-react';
import { Devices, Modal, Person, Rendered } from './components';
import type { Block, Message, EditorProps } from './model';
import type { createCodeEditor } from './codeMirror';

const modes = [
  ['Code', CodeXml],
  ['Split', Columns2],
  ['Preview', Eye],
] as const;
type Mode = (typeof modes)[number][0];

export function SourceCanvas({
  source,
  name,
  draft,
  people,
  contact,
  setContact,
  close,
  apply,
}: {
  source: NonNullable<EditorProps['source']>;
  name: string;
  draft: Message;
  people: EditorProps['contacts'];
  contact: number;
  setContact(index: number): void;
  close(): void;
  apply(blocks: Block[]): void;
}) {
  const [original] = useState(() => source.encode(draft.blocks));
  const [html, write] = useState(original);
  const [mode, layout] = useState<Mode>(() => (window.innerWidth < 900 ? 'Code' : 'Split'));
  const [small, resize] = useState(false);
  const [condition, build] = useState(false);
  const [discard, confirm] = useState(false);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [cursor, move] = useState({ line: 1, column: 1, canUndo: false, canRedo: false });
  const parent = useRef<HTMLDivElement>(null);
  const editor = useRef<ReturnType<typeof createCodeEditor> | null>(null);
  const vars = people[contact].variables;
  const blocks = useMemo(() => source.parse(html), [html, source]);
  const dirty = html !== original;
  const invalid =
    'Check the HTML tags, block attributes and links. Scripts and inline styles are unsupported.';

  useEffect(() => {
    let active = true;
    // Keep CodeMirror out of the initial visual editor bundle.
    import('./codeMirror')
      .then(({ createCodeEditor }) => {
        if (!active || !parent.current) return;
        editor.current = createCodeEditor(parent.current, original, write, move);
        setState('ready');
      })
      .catch(() => {
        if (active) setState('failed');
      });
    return () => {
      active = false;
      editor.current?.destroy();
      editor.current = null;
    };
  }, [original]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function applyChanges() {
    if (dirty && blocks) apply(blocks);
  }
  return (
    <div
      className="app sourceApp"
      onKeyDown={(e) => {
        if (!discard && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
          e.preventDefault();
          applyChanges();
        }
      }}
    >
      <header>
        <button
          className="back"
          aria-label="Back to editor"
          onClick={() => (dirty ? confirm(true) : close())}
        >
          <ArrowLeft />
          <span>Editor</span>
        </button>
        <i />
        <h1>{name}</h1>
        <div className="devices sourceModes" role="group" aria-label="HTML layout">
          {modes.map(([label, Icon]) => (
            <button
              key={label}
              aria-label={label}
              aria-pressed={mode === label}
              onClick={() => layout(label)}
            >
              <Icon />
              <span>{label}</span>
            </button>
          ))}
        </div>
        <button className="primary" disabled={!blocks || !dirty} onClick={applyChanges}>
          <Check /> Apply HTML
        </button>
      </header>
      <main className="sourcePanes" data-layout={mode}>
        <div className="sourcePane codePane" hidden={mode === 'Preview'}>
          <div className="line sourceBar">
            <CodeXml />
            <strong>Body HTML</strong>
            <span className="spacer" />
            <label className="line variableMenu">
              <Braces /> Insert variable <ChevronDown />
              <select
                disabled={state !== 'ready'}
                aria-label="Insert variable"
                value=""
                onChange={(e) =>
                  e.target.value === '#if' ? build(true) : editor.current?.insert(e.target.value)
                }
              >
                <option value="" disabled>
                  Insert variable
                </option>
                <option value="#if">Insert conditional…</option>
                {vars.map((v) => (
                  <option key={v.key} value={v.key}>
                    {v.label}
                  </option>
                ))}
              </select>
            </label>
            <i />
            <button title="Undo" disabled={!cursor.canUndo} onClick={() => editor.current?.undo()}>
              <Undo2 />
            </button>
            <button title="Redo" disabled={!cursor.canRedo} onClick={() => editor.current?.redo()}>
              <Redo2 />
            </button>
          </div>
          <div className="codeMount" ref={parent} />
          {state === 'loading' && (
            <p className="sourceNotice" role="status">
              Loading HTML editor…
            </p>
          )}
          {state === 'failed' && (
            <p className="sourceNotice" role="alert">
              Could not load the HTML editor. Go back to the editor and try again.
            </p>
          )}
          <div className="line codeStatus">
            {blocks ? (
              <>
                <LockKeyhole /> Header and footer locked
              </>
            ) : (
              <span className="line error" role="alert">
                <AlertCircle /> {invalid}
              </span>
            )}
            <span className="spacer" />
            <span>
              Ln {cursor.line}, Col {cursor.column}
            </span>
          </div>
        </div>
        <div className="sourcePane renderPane" hidden={mode === 'Code'}>
          <div className="line sourceBar">
            <strong>Preview as</strong>
            <Person people={people} i={contact} set={setContact} />
            <span className="spacer" />
            <Devices small={small} set={resize} />
          </div>
          <div className="preview">
            {blocks ? (
              <Rendered m={{ ...draft, blocks }} vars={vars} tab="Email" small={small} />
            ) : (
              <p className="muted">
                {mode === 'Preview' ? invalid : 'Fix the HTML to resume the preview.'}
              </p>
            )}
          </div>
        </div>
      </main>
      {condition && (
        <ConditionBuilder
          people={people}
          contact={contact}
          close={() => build(false)}
          insert={(key) => editor.current?.insert(key.replaceAll('&', '&amp;'))}
        />
      )}
      {discard && (
        <Modal title="Discard HTML changes?" close={() => confirm(false)}>
          <section>
            <p>Your changes haven’t been applied to the draft.</p>
          </section>
          <footer>
            <button onClick={() => confirm(false)}>Keep editing</button>
            <button className="destructive" onClick={close}>
              Discard changes
            </button>
          </footer>
        </Modal>
      )}
    </div>
  );
}
