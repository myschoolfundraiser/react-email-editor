import { VariableNode } from '../src/tiptap/VariableNode';
import { describeRule } from './conditions';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useEditor, EditorContent, type Editor } from '@tiptap/react';
import { getExtensions } from '../src/tiptap/extensions';
import { displayMarkup, serialize } from './markup';
import {
  LockKeyhole,
  X,
  ArrowRight,
  ImagePlus,
  Heading,
  Type,
  MousePointerClick,
  Image,
  Minus,
  UnfoldVertical,
  ChartNoAxesColumnIncreasing,
  Heart,
  ListChecks,
  Share2,
  Mail,
  FileText,
  MessageSquare,
  Monitor,
  Smartphone,
  Search,
  Check,
} from 'lucide-react';
import {
  type Contact,
  resolve,
  type Block,
  type Kind,
  type Message,
  visibleBlocks,
  autoText,
} from './model';
import type { Variable } from '../src/types';
import { Summit } from './Summit';
export const kinds: Record<Kind, [string, typeof Type]> = {
  heading: ['Heading', Heading],
  text: ['Text', Type],
  button: ['Button', MousePointerClick],
  image: ['Image', Image],
  divider: ['Divider', Minus],
  spacer: ['Spacer', UnfoldVertical],
  progress: ['Fundraising progress', ChartNoAxesColumnIncreasing],
  thanks: ['Sponsor thank-you', Heart],
  checklist: ['Family checklist', ListChecks],
  share: ['Share the fundraiser', Share2],
};
export const channels = { Email: Mail, 'Plain text': FileText, SMS: MessageSquare };
export type Channel = keyof typeof channels;
export function Tabs({
  tab,
  choose,
  emailOnly,
}: {
  tab: Channel;
  choose: (c: Channel) => void;
  emailOnly?: boolean;
}) {
  return (
    <nav className="tabs" aria-label="Message format">
      {(Object.keys(channels) as Channel[]).filter((c) => !emailOnly || c !== 'SMS').map((c) => {
        const Icon = channels[c];
        return (
          <button key={c} aria-pressed={tab === c} onClick={() => choose(c)}>
            <Icon />
            {c}
          </button>
        );
      })}
    </nav>
  );
}
export function Devices({ small, set }: { small: boolean; set: (v: boolean) => void }) {
  return (
    <div className="devices">
      <button title="Desktop" aria-pressed={!small} onClick={() => set(false)}>
        <Monitor />
      </button>
      <button title="Mobile" aria-pressed={small} onClick={() => set(true)}>
        <Smartphone />
      </button>
    </div>
  );
}
export function Modal({
  title,
  close,
  children,
  icon,
  wide = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  icon?: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={wide ? 'wide' : ''}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) {
          const rect = ref.current.getBoundingClientRect();
          if (
            e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom
          )
            close();
        }
      }}
    >
      <div className="modtitle">
        <h2>
          {icon}
          {title}
        </h2>
        <button title="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Person({
  people,
  i,
  set,
}: {
  people: Contact[];
  i: number;
  set: (index: number) => void;
}) {
  const [open, toggle] = useState(false),
    [q, query] = useState('');
  const results = people
    .map((p, id) => ({ ...p, id }))
    .filter((p) =>
      (p.name + ' ' + p.role + ' ' + p.student).toLowerCase().includes(q.toLowerCase()),
    );
  return (
    <div
      className="picker"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          toggle(false);
          query('');
        }
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.preventDefault();
          toggle(false);
        }
      }}
    >
      <button className="outline" onClick={() => toggle(!open)} aria-expanded={open}>
        <span className="avatar">
          {people[i].name
            .split(' ')
            .map((a) => a[0])
            .join('')}
        </span>
        {people[i].name} <small>{people[i].role}</small>
        <svg width="16" height="16" viewBox="0 0 16 16">
          <path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      </button>
      {open && (
        <div className="popover">
          <label className="search">
            <Search />
            <input
              autoFocus
              aria-label="Search contacts"
              placeholder="Find a parent or sponsor"
              value={q}
              onChange={(e) => query(e.target.value)}
            />
          </label>
          {results.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                set(p.id);
                toggle(false);
                query('');
              }}
            >
              {p.name}
              <small>{p.role}</small>
              {p.id === i && <Check />}
            </button>
          ))}
          {!results.length && <p>No matching contacts</p>}
        </div>
      )}
    </div>
  );
}
export function Rich({
  value,
  vars,
  focus,
  change,
  label,
  editCondition,
  single = false,
}: {
  value: string;
  vars: Variable[];
  focus: (x: Editor) => void;
  change: (v: string) => void;
  label: string;
  editCondition(key: string): void;
  single?: boolean;
}) {
  const latest = useRef({ focus, change, vars, editCondition });
  latest.current = { focus, change, vars, editCondition };
  const editor = useEditor({
    extensions: getExtensions(single ? 'Add a subject' : 'Write something…', {
      getVariables: () => latest.current.vars,
    }).map((extension) =>
      extension.name === 'variable'
        ? VariableNode.configure({
            label: (key: string) =>
              key.startsWith('#if ')
                ? describeRule(key.slice(4).split('}}')[0])
                : '{{ ' + key + ' }}',
          })
        : extension,
    ),
    content: displayMarkup(value),
    editorProps: {
      attributes: { role: 'textbox', 'aria-label': label, spellcheck: 'true' },
      handleClickOn: (_, _pos, node, at) => {
        if (node.type.name !== 'variable' || !node.attrs.key?.startsWith('#if ') || !editor)
          return false;
        editor.commands.setNodeSelection(at);
        latest.current.focus(editor);
        latest.current.editCondition(node.attrs.key);
        return true;
      },
      handleKeyDown: (_, e) =>
        single &&
        e.key === 'Enter' &&
        !document.querySelector('[class*="ee-variable-suggestion-list"]'),
      handlePaste: (_, e) => {
        const txt = e.clipboardData?.getData('text/plain');
        if (txt) {
          editor?.commands.insertContent({
            type: 'text',
            text: single ? txt.replace(/[\r\n]+/g, ' ') : txt,
          });
          return true;
        }
        return false;
      },
      handleDrop: () => true,
    },
    onFocus: ({ editor }) => latest.current.focus(editor),
    onUpdate: ({ editor }) => latest.current.change(serialize(editor.getHTML())),
  });
  useEffect(() => {
    if (editor && !editor.isDestroyed && serialize(editor.getHTML()) !== value)
      editor.commands.setContent(displayMarkup(value), false);
  }, [value, editor]);
  return <EditorContent editor={editor} />;
}
export function Header({ vars, edit = false }: { vars: Variable[]; edit?: boolean }) {
  return (
    <div className="event">
      {resolve('{{eventName}}', vars)}
      {edit && (
        <span title="Event header · Locked">
          <LockKeyhole />
        </span>
      )}
    </div>
  );
}
export function Footer({ vars, edit = false }: { vars: Variable[]; edit?: boolean }) {
  return (
    <div className="foot">
      <div>
        {resolve('{{schoolName}} · {{campaignName}}', vars)}
        <br />
        <u>Manage email preferences</u> &nbsp;·&nbsp; <u>Unsubscribe</u>
      </div>
      {edit && (
        <span title="School footer · Locked">
          <LockKeyhole />
        </span>
      )}
    </div>
  );
}
export function Visual({ b, vars, edit = false }: { b: Block; vars: Variable[]; edit?: boolean }) {
  const fill = (x: string) => (edit ? x : resolve(x, vars));
  switch (b.kind) {
    case 'heading':
    case 'text':
      return (
        <div
          dangerouslySetInnerHTML={{
            __html: displayMarkup(b.value, vars),
          }}
        />
      );
    case 'divider':
      return <hr />;
    case 'spacer':
      return <div style={{ height: b.height }} />;
    case 'button':
      return (
        <span className="cta" title={fill(b.href || '')} style={{ background: b.color }}>
          {fill(b.value)}
          <ArrowRight />
        </span>
      );
    case 'image':
      return b.src ? (
        <img alt={fill(b.value)} src={b.src} />
      ) : edit ? (
        <div className="upload">
          <ImagePlus /> Choose an image
        </div>
      ) : null;
    case 'thanks':
    case 'checklist':
    case 'share': {
      const [title, ...items] = b.value.split('\n');
      const Icon = kinds[b.kind][1];
      return (
        <div className="fundraiserCard">
          <strong>
            <Icon />
            {fill(title)}
          </strong>
          {items.map((item, i) => (
            <div key={i}>
              {b.kind === 'checklist' && <Check />}
              {fill(item)}
            </div>
          ))}
          {b.kind === 'share' && <u>{resolve('{{donationLink}}', vars)}</u>}
        </div>
      );
    }
    case 'progress':
      return (
        <div className="progress" title="Uses {{raised}}, {{goal}} and {{progress}}">
          <Summit />
          <div>
            <strong>{fill(b.value)}</strong>
            <div className="numbers">
              <span>
                <b>{resolve('{{raised}}', vars)}</b> of {resolve('{{goal}}', vars)} goal
              </span>
              <b>{resolve('{{progress}}', vars)}</b>
            </div>
            <div className="bar">
              <div style={{ width: resolve('{{progress}}', vars) }} />
            </div>
          </div>
        </div>
      );
  }
}
export function Rendered({
  m,
  vars,
  tab,
  small,
}: {
  m: Message;
  vars: Variable[];
  tab: Channel;
  small: boolean;
}) {
  if (tab === 'SMS')
    return (
      <div className="smsPreview">
        <strong>School Fundraiser</strong>
        <div>{resolve(m.sms, vars) || 'No SMS written yet'}</div>
      </div>
    );
  const sheet = 'sheet ' + (small ? 'compact' : '');
  if (tab === 'Plain text') {
    const text = [
      '{{eventName}}',
      m.plain ?? autoText(m, vars),
      '{{schoolName}} · {{campaignName}}',
      'Manage email preferences · Unsubscribe (test links disabled)',
    ].join('\n\n');
    return (
      <div className={sheet}>
        <div className="plaintext">{resolve(text, vars)}</div>
      </div>
    );
  }
  return (
    <div className={sheet}>
      <div className="mail">
        <Header vars={vars} />
        <div className="body">
          {visibleBlocks(m, vars).map((b) => (
            <div className={'block ' + b.kind} key={b.id} style={{ textAlign: b.align }}>
              <Visual b={b} vars={vars} />
            </div>
          ))}
        </div>
        <Footer vars={vars} />
      </div>
    </div>
  );
}
