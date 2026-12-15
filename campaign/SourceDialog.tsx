import { useMemo, useRef, useState } from 'react';
import { Braces } from 'lucide-react';
import type { Variable } from '../src/types';
import { Modal, Rendered } from './components';
import type { Block, Message, EditorProps } from './model';

export function SourceDialog({
  source,
  draft,
  vars,
  close,
  apply,
}: {
  source: NonNullable<EditorProps['source']>;
  draft: Message;
  vars: Variable[];
  close(): void;
  apply(blocks: Block[]): void;
}) {
  const [html, write] = useState(() => source.encode(draft.blocks));
  const area = useRef<HTMLTextAreaElement>(null);
  const blocks = useMemo(() => source.parse(html), [html, source]);
  return (
    <Modal title="Edit email HTML" wide close={close}>
      <div className="sourceLayout">
        <section>
          <div className="line">
            <strong>Body HTML</strong>
            <span className="spacer" />
            <Braces />
            <select
              aria-label="Insert variable"
              value=""
              onChange={(e) => {
                const el = area.current!;
                const token = '{{' + e.target.value + '}}';
                el.setRangeText(token, el.selectionStart, el.selectionEnd, 'end');
                write(el.value);
                el.focus();
              }}
            >
              <option value="" disabled>
                Insert variable
              </option>
              {vars.map((v) => (
                <option key={v.key} value={v.key}>
                  {v.label}
                </option>
              ))}
            </select>
          </div>
          <textarea
            ref={area}
            aria-label="Body HTML"
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            value={html}
            onChange={(e) => write(e.target.value)}
          />
          <small>
            Keep the block wrappers or replace the body with a text fragment. Use paragraphs,
            headings, lists, emphasis and secure links. The header and footer stay locked.
          </small>
        </section>
        <div className="preview">
          {blocks ? (
            <Rendered m={{ ...draft, blocks }} vars={vars} tab="Email" small />
          ) : (
            <p role="alert">
              Check the tags, attributes, links and block IDs. Scripts, inline styles and
              unsupported markup cannot be applied.
            </p>
          )}
        </div>
      </div>
      <footer>
        <button onClick={close}>Cancel</button>
        <button
          className="primary"
          disabled={!blocks || html === source.encode(draft.blocks)}
          onClick={() => blocks && apply(blocks)}
        >
          Apply HTML
        </button>
      </footer>
    </Modal>
  );
}
