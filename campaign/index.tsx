import { TokenArea } from './TokenArea';
import { describeRule } from './conditions';
import { ConditionBuilder } from './ConditionBuilder';
import { safeLink, linkKeys } from './emailPolicy';
import React, { useEffect, useRef, useState } from 'react';
export type { EditorProps, Template, Contact, Message, Block, Command } from './model';
export { block, autoText, plain } from './model';
import type { Editor } from '@tiptap/react';
import {
  CodeXml,
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Pencil,
  History,
  Eye,
  Send,
  ChevronDown,
  Undo2,
  Redo2,
  CloudCheck,
  Braces,
  Blocks,
  GripVertical,
  LockKeyhole,
  Copy,
  Trash2,
  Plus,
  Search,
  Bold,
  Italic,
  Underline,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Link2,
  Check,
  X,
  Smartphone,
  Mail,
  FlaskConical,
  Settings2,
  CheckCircle2,
} from 'lucide-react';
import { generateId } from '../src/utils/id';
import { groupVariables } from '../src/utils/variables';
import {
  type EditorProps,
  block,
  resolve,
  autoText,
  plain,
  type Template,
  type Kind,
  type Message,
  type Block,
} from './model';
import {
  Header,
  Footer,
  Rich,
  Tabs,
  Devices,
  Person,
  Modal,
  Visual,
  Rendered,
  kinds,
  type Channel,
} from './components';
import { SourceCanvas } from './SourceCanvas';
import './styles.css';

type Dialog =
  | 'condition'
  | 'visibility'
  | 'leave'
  | 'rename'
  | 'preview'
  | 'test'
  | 'sent'
  | 'history'
  | 'save'
  | 'delete'
  | 'publish'
  | 'restore'
  | 'link'
  | 'reset'
  | null;
export function CampaignEditor(props: EditorProps) {
  const { template: t, contacts: people, host, canPublish, embeddedEmail } = props;
  const Workspace = embeddedEmail ? 'div' : 'main';
  const [rule, editRule] = useState<string>();
  function openRule(key?: string) {
    editRule(key);
    dialog('condition');
  }
  const [busy, setBusy] = useState(false);
  const error = props.error && (
    <>
      {props.error}
      {props.onRecover && (
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            void submit(props.onRecover!, () => {
              clear();
              back([]);
              forward([]);
              view(0);
              dialog('history');
              message('Your edits were saved as a separate version.');
            })
          }
        >
          Save this version
        </button>
      )}
    </>
  );
  const m = t.draft;
  const [exitAfterSave, setExitAfterSave] = useState(false);

  async function submit(run: () => Promise<boolean>, done: () => void) {
    if (busy) return;
    setBusy(true);
    try {
      if (await run()) done();
    } finally {
      setBusy(false);
    }
  }
  const [tab, switchTab] = useState<Channel>('Email'),
    [small, resize] = useState(false),
    [panel, inspect] = useState<'blocks' | 'vars' | 'options' | 'templates'>('blocks'),
    [drawer, show] = useState(false);
  const [active, select] = useState(''),
    [contact, setContact] = useState(0),
    [query, search] = useState('');
  const [sourceOpen, editSource] = useState(false);
  const [modal, dialog] = useState<Dialog>(null),
    [menu, expand] = useState(false),
    [note, writeNote] = useState(''),
    [publish, setPublish] = useState(false);
  const [name, title] = useState(''),
    [toast, notify] = useState('');
  const [version, view] = useState(0),
    [test, testing] = useState<Channel>('Email'),
    [link, setLink] = useState('');
  const [past, back] = useState<Message[]>([]),
    [future, forward] = useState<Message[]>([]);
  const [drop, highlight] = useState<number | null>(null);
  const cardRange = useRef<{ id: string; start: number; end: number } | null>(null);
  const editing = useRef<Editor | null>(null),
    area = useRef<HTMLTextAreaElement>(null),
    canvas = useRef<HTMLDivElement>(null);
  const timer = useRef(0),
    group = useRef({ at: 0, key: '' });
  const vars = people[contact].variables,
    selected = m.blocks.find((b) => b.id === active);
  const index = m.blocks.findIndex((b) => b.id === active),
    v = t.versions.find((r) => r.id === version);
  const matches = t.versions.filter((r) => JSON.stringify(r.content) === JSON.stringify(m));
  const current = matches.find((r) => r.id === t.live) ?? matches[0];
  const status = current ? (current.id === t.live ? 'Live' : 'Version ' + current.id) : 'Draft';
  const saveState = props.saving === 'Saved' && !current ? 'Draft autosaved' : props.saving;
  const text = tab === 'SMS' ? m.sms : (m.plain ?? autoText(m));
  const showingVariables = panel === 'vars' || tab !== 'Email';
  function message(msg: string) {
    notify(msg);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => notify(''), 3200);
  }
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (modal || sourceOpen || busy) return;
      if (e.key === 'Escape') {
        show(false);
        expand(false);
        clear();
      }
      if ((e.ctrlKey || e.metaKey) && !e.altKey && ['s', 'z', 'y'].includes(e.key.toLowerCase())) {
        e.preventDefault();
        if (e.key.toLowerCase() === 's') save(false);
        else undo(e.shiftKey || e.key === 'y');
      }
    };
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  });
  function update(data: Partial<Pick<Template, 'name' | 'draft'>>) {
    props.onChange({ name: t.name, draft: m, ...data });
  }
  function change(data: Partial<Message>, field = '') {
    const now = Date.now();
    if (!field || field !== group.current.key || now - group.current.at > 650)
      back((old) => [...old.slice(-49), m]);
    group.current = { at: now, key: field };
    forward([]);
    update({ draft: { ...m, ...data } });
  }
  function patch(b: Block, data: Partial<Block>, field = '') {
    change({ blocks: m.blocks.map((x) => (x.id === b.id ? { ...x, ...data } : x)) }, field);
  }
  function undo(redo = false) {
    const arr = redo ? future : past;
    if (!arr.length) return;
    (redo ? back : forward)((old) => [...old, m]);
    (redo ? forward : back)(arr.slice(0, -1));
    group.current.key = '';
    const draft = arr[arr.length - 1];
    update({ draft });
    if (selected && !draft.blocks.some((b) => b.id === selected.id)) {
      editing.current = null;
      select('');
      if (panel === 'options') inspect('blocks');
    }
  }
  function clear() {
    editing.current = null;
    select('');
    inspect('blocks');
    search('');
  }
  function changeTab(c: Channel) {
    clear();
    switchTab(c);
    inspect(c === 'Email' ? 'blocks' : 'vars');
    show(false);
    canvas.current?.scrollTo(0, 0);
  }
  function focusBlock(b: Block, fromList = false) {
    select(b.id);
    inspect('options');
    if (active !== b.id) editing.current = null;
    if (fromList) {
      show(false);
      document.getElementById(b.id)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      (document.querySelector('#' + b.id + ' .tiptap') as HTMLElement)?.focus();
    }
    if (!['text', 'heading'].includes(b.kind)) show(true);
  }
  function add(kind: Kind, at = index < 0 ? m.blocks.length : index + 1, clone?: Block) {
    const b = { ...(clone ?? block(kind)), id: generateId('item') };
    const blocks = m.blocks.slice();
    blocks.splice(at, 0, b);
    change({ blocks });
    requestAnimationFrame(() => focusBlock(b, true));
  }
  function move(from: number, to: number) {
    if (from < 0 || from === to || to < 0 || to >= m.blocks.length) return;
    const blocks = m.blocks.slice();
    blocks.splice(to, 0, ...blocks.splice(from, 1));
    change({ blocks });
  }
  function drag(e: React.DragEvent, s: string) {
    e.dataTransfer.setData('application/msf', s);
    e.dataTransfer.effectAllowed = 'copyMove';
  }
  function dropped(e: React.DragEvent, at: number) {
    e.preventDefault();
    e.stopPropagation();
    highlight(null);
    const s = e.dataTransfer.getData('application/msf');
    if (Object.hasOwn(kinds, s)) add(s as Kind, at);
    else {
      const from = m.blocks.findIndex((b) => b.id === s);
      move(from, at > from ? at - 1 : at);
    }
  }
  function insert(k: string) {
    if (tab !== 'Email' && active !== 'subject') {
      const el = area.current!,
        token = '{{' + k + '}}',
        i = el.selectionStart;
      const next = text.slice(0, i) + token + text.slice(el.selectionEnd);
      change(tab === 'SMS' ? { sms: next } : { plain: next });
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(i + token.length, i + token.length);
      });
    } else if (editing.current && !editing.current.isDestroyed) {
      // Keep the variable separate from typing on either side in undo history.
      group.current.key = '';
      editing.current.chain().focus().insertVariable(k).run();
      group.current.key = '';
    } else if (selected && ['thanks', 'checklist', 'share'].includes(selected.kind)) {
      const range = cardRange.current;
      const { start, end } =
        range?.id === selected.id
          ? range
          : { start: selected.value.length, end: selected.value.length };
      const token = '{{' + k + '}}';
      patch(selected, {
        value: selected.value.slice(0, start) + token + selected.value.slice(end),
      });
      cardRange.current = {
        id: selected.id,
        start: start + token.length,
        end: start + token.length,
      };
    } else if (selected && ['progress', 'button'].includes(selected.kind))
      patch(selected, { value: selected.value + ' {{' + k + '}}' });
    else {
      message('Place the cursor in the subject or message first.');
      show(false);
      return;
    }
    show(false);
  }
  function save(live: boolean) {
    setExitAfterSave(modal === 'leave');
    writeNote('');
    setPublish(live);
    expand(false);
    dialog('save');
  }
  function saveVersion() {
    void submit(
      () => props.onCommit({ kind: 'save', note: note.trim(), publish }),
      () => {
        close();
        if (exitAfterSave) return props.onExit();
        message('Version ' + t.next + (publish ? ' is live.' : ' saved.'));
      },
    );
  }
  function newTemplate() {
    title(t.name);
    dialog('rename');
  }
  function create() {
    update({ name: name.trim() });
    close();
  }
  function send() {
    testing(tab);
    dialog('test');
  }
  function history() {
    expand(false);
    view(current?.id ?? 0);
    dialog('history');
  }
  function close() {
    if (busy) return;
    dialog(null);
  }
  function selectVars() {
    inspect('vars');
    show(true);
    search('');
  }
  const onFocus = (x: Editor, b?: Block) => {
    editing.current = x;
    select(b?.id ?? 'subject');
    if (panel !== 'vars' && tab === 'Email') inspect(b ? 'options' : 'blocks');
  };
  const linkPicker = (set: (href: string) => void) => (
    <select
      aria-label="Use a link variable"
      className="linkChoices"
      value=""
      onChange={(e) => set('{{' + e.target.value + '}}')}
    >
      <option disabled value="">
        Use a link variable…
      </option>
      {vars
        .filter((v) => linkKeys.some((k) => k === v.key))
        .map((v) => (
          <option key={v.key} value={v.key}>
            {v.label}
          </option>
        ))}
    </select>
  );
  const chooser = <Person people={people} i={contact} set={setContact} />;
  const formats = (c: Channel, set: (val: Channel) => void) =>
    <Tabs tab={c} choose={set} emailOnly={!!embeddedEmail} />;
  const subject = (msg: Message = m) => (
    <div className="previewSubject">
      <small>Subject</small>
      {resolve(plain(msg.subject), vars) || '(No subject)'}
    </div>
  );
  const blockTypes = Object.keys(kinds) as Kind[];
  const ctrl = editing.current;
  const historyButton = (
    <button className="history" title="Version history" onClick={history}>
      <History />
      <span>Versions</span>
    </button>
  );
  if (sourceOpen && props.source) {
    return (
      <div className="msf-editor">
        <SourceCanvas
          source={props.source}
          name={t.name}
          draft={m}
          people={people}
          contact={contact}
          setContact={setContact}
          close={() => editSource(false)}
          apply={(blocks) => {
            change({ blocks });
            clear();
            editSource(false);
          }}
        />
      </div>
    );
  }
  return (
    <div className={embeddedEmail ? 'msf-editor msf-editor-embedded' : 'msf-editor'}>
      {!embeddedEmail && <a className="skip" href="#main">
        Skip to content
      </a>}
      <div
        className="app"
        onClick={(e) => {
          if (!(e.target as Element).closest('.split')) expand(false);
        }}
      >
        {!embeddedEmail && <header>
          <button
            className="back"
            title="All templates"
            onClick={() => {
              if (props.onRecover || (!current && (past.length || future.length))) dialog('leave');
              else props.onExit();
            }}
          >
            <ArrowLeft />
            <span>Templates</span>
          </button>
          <i />
          <button className="title" title="Edit template name" onClick={() => newTemplate()}>
            <h1>{t.name}</h1>
            <Pencil />
          </button>
          <span className={'pill ' + (status === 'Live' ? 'live' : '')}>{status}</span>
          <span className="spacer" />
          {historyButton}
          <i />
          <button className="outline" title="Preview" onClick={() => dialog('preview')}>
            <Eye />
            <span>Preview</span>
          </button>
          <button
            className="outline"
            title={
              host.email || host.phone || props.phoneControl
                ? 'Send test'
                : 'A verified destination and test permission are required'
            }
            disabled={!host.email && !host.phone && !props.phoneControl}
            onClick={send}
          >
            <Send />
            <span>Send test</span>
          </button>
          <div className="split">
            <button className="primary" onClick={() => save(false)}>
              Save<span> version</span>
            </button>
            <button
              className="primary"
              title="Save options"
              aria-expanded={menu}
              onClick={() => expand(!menu)}
            >
              <ChevronDown />
            </button>
            {menu && (
              <div className="popover">
                <button disabled={!canPublish} onClick={() => save(true)}>
                  Save &amp; make live
                </button>
                <button onClick={history}>Manage versions</button>
              </div>
            )}
          </div>
        </header>}
        <Workspace id={embeddedEmail ? undefined : 'main'} className="workspace">
          <div className="toolbar">
            {formats(tab, changeTab)}
            <div className="deviceSlot">
              {tab !== 'SMS' && <Devices small={small} set={resize} />}
            </div>
            <div className="tools">
              <span className="stored" role="status">
                <CloudCheck />
                {saveState}
              </span>
              <i />
              {tab === 'Email' && props.source && (
                <button
                  className="sourceMode"
                  title="Edit HTML"
                  aria-label="Edit HTML"
                  onClick={() => editSource(true)}
                >
                  <CodeXml />
                  <span>HTML</span>
                </button>
              )}
              <button title="Undo" disabled={!past.length} onClick={() => undo()}>
                <Undo2 />
              </button>
              <button title="Redo" disabled={!future.length} onClick={() => undo(true)}>
                <Redo2 />
              </button>
              {embeddedEmail && <>
                <button title="Preview" onClick={() => dialog('preview')}><Eye /> Preview</button>
                <button title="Send test" disabled={!host.email} onClick={send}><Send /> Test email</button>
              </>}
              <button className="panelButton" title="Editor tools" onClick={() => show(true)}>
                <Settings2 />
              </button>
            </div>
          </div>
          <div
            className="canvas"
            ref={canvas}
            onMouseDown={(e) => {
              if (!(e.target as Element).closest('.block,.subject,.field,.actions')) {
                clear();
                if (tab !== 'Email') inspect('vars');
              }
            }}
          >
            <div className={'sheet ' + (small && tab !== 'SMS' ? 'compact' : '')}>
              {tab !== 'SMS' && (
                <div className={'subject ' + (active === 'subject' ? 'active' : '')}>
                  <strong>Subject</strong>
                  <i />
                  <Rich
                    editCondition={openRule}
                    value={m.subject}
                    vars={vars}
                    single
                    label="Subject"
                    change={(subject) => change({ subject }, 'subject')}
                    focus={(x) => onFocus(x)}
                  />
                  <button
                    title="Insert subject variable"
                    onClick={() => {
                      (document.querySelector('.subject .tiptap') as HTMLElement).focus();
                      selectVars();
                    }}
                  >
                    <Braces />
                  </button>
                </div>
              )}
              {tab === 'Email' ? (
                <div className="mail">
                  <Header vars={vars} edit />
                  <div
                    className={'body editable ' + (drop === m.blocks.length ? 'endDrop' : '')}
                    onDragOver={(e) => {
                      e.preventDefault();
                      highlight(m.blocks.length);
                    }}
                    onDrop={(e) => dropped(e, m.blocks.length)}
                    onDragLeave={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node)) highlight(null);
                    }}
                  >
                    {m.blocks.map((b, j) => (
                      <div
                        id={b.id}
                        key={b.id}
                        className={[
                          'block',
                          b.kind,
                          b.id === active ? 'active' : '',
                          drop === j ? 'drop' : '',
                        ].join(' ')}
                        style={{ textAlign: b.align }}
                        onDragOver={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          const rect = e.currentTarget.getBoundingClientRect();
                          highlight(e.clientY < rect.top + rect.height / 2 ? j : j + 1);
                        }}
                        onDrop={(e) => dropped(e, drop ?? j)}
                        onClick={(e) => {
                          if (!(e.target as Element).closest('.tiptap,button')) focusBlock(b, true);
                        }}
                      >
                        <button
                          className="handle"
                          draggable
                          title="Move block"
                          onClick={() => focusBlock(b, true)}
                          onDragStart={(e) => drag(e, b.id)}
                          onDragEnd={() => highlight(null)}
                        >
                          <GripVertical />
                        </button>
                        {b.when && (
                          <button
                            className="ruleLabel"
                            onClick={() => {
                              focusBlock(b, true);
                              dialog('visibility');
                            }}
                          >
                            {describeRule(b.when)}
                          </button>
                        )}
                        {['heading', 'text'].includes(b.kind) ? (
                          <Rich
                            editCondition={openRule}
                            value={b.value}
                            label={kinds[b.kind][0]}
                            vars={vars}
                            focus={(x) => onFocus(x, b)}
                            change={(value) => patch(b, { value }, b.id)}
                          />
                        ) : (
                          <Visual b={b} vars={vars} edit />
                        )}
                      </div>
                    ))}
                    {!m.blocks.length && (
                      <button
                        className="empty"
                        onClick={() => {
                          inspect('blocks');
                          show(true);
                        }}
                      >
                        <Plus /> Add a block
                      </button>
                    )}
                  </div>
                  <Footer vars={vars} edit />
                </div>
              ) : (
                <div className="mail field">
                  {tab === 'Plain text' && <Header vars={vars} edit />}
                  <div className="write">
                    <div className="line">
                      <h2>{tab === 'SMS' ? 'SMS message' : 'Plain text'}</h2>
                      <span className="spacer" />
                      {tab === 'Plain text' &&
                        (m.plain === null ? (
                          <small>Synced with email</small>
                        ) : (
                          <button className="outline" onClick={() => dialog('reset')}>
                            Sync with email
                          </button>
                        ))}
                    </div>
                    <TokenArea
                      ref={area}
                      aria-label={tab}
                      placeholder="Write your message…"
                      rows={tab === 'SMS' ? 6 : 12}
                      value={text}
                      onFocus={() => {
                        editing.current = null;
                        select('');
                        inspect('vars');
                      }}
                      onChange={(e) =>
                        change(
                          tab === 'SMS' ? { sms: e.target.value } : { plain: e.target.value },
                          tab,
                        )
                      }
                    />
                    <div className="line">
                      <small>
                        {tab === 'SMS'
                          ? resolve(text, vars).length + ' characters for ' + people[contact].name
                          : m.plain === null
                            ? 'Editing creates a custom plain-text version.'
                            : 'Custom plain text · Changes here only affect the text version.'}
                      </small>
                      <span className="spacer" />
                      <button
                        onClick={() => {
                          area.current?.focus();
                          selectVars();
                        }}
                      >
                        <Braces /> Variables
                      </button>
                    </div>
                  </div>
                  {tab === 'Plain text' && <Footer vars={vars} edit />}
                </div>
              )}
            </div>
          </div>
          {drawer && <div className="shade" onClick={() => show(false)} />}
          <aside className={drawer ? 'open' : ''}>
            <div className="sideTabs tabs">
              <button disabled={tab !== 'Email'} aria-pressed={!showingVariables && panel !== 'templates'} onClick={clear}>
                <Blocks />
                Blocks
              </button>
              {embeddedEmail && (
                <button disabled={tab !== 'Email'} aria-pressed={panel === 'templates'} onClick={() => { clear(); inspect('templates'); }}>
                  Templates
                </button>
              )}
              <button aria-pressed={showingVariables} onClick={selectVars}>
                <Braces />
                Variables
              </button>
              <button className="panelButton" title="Close tools" onClick={() => show(false)}>
                <X />
              </button>
            </div>
            <div className="scroll">
              {panel === 'templates' && embeddedEmail ? (
                <section className="embedded-templates">
                  <h3>Email templates</h3>
                  {embeddedEmail.templates.length ? embeddedEmail.templates.map(({ id, name, message: source }) => (
                    <button key={id} className="outline" onClick={() => {
                      change({ subject: source.subject, blocks: source.blocks, plain: source.plain });
                      clear();
                      show(false);
                      message(name + ' applied.');
                    }}>
                      {name}
                    </button>
                  )) : <p>No email templates are available.</p>}
                </section>
              ) : showingVariables ? (
                <section>
                  <h3>Insert a variable</h3>
                  <p>Place your cursor in the message, then choose a variable.</p>
                  <button className="conditionBtn outline" onClick={() => openRule()}>
                    <CodeXml /> Insert conditional
                  </button>
                  <label className="search">
                    <Search />
                    <input
                      placeholder="Search variables"
                      aria-label="Search variables"
                      value={query}
                      onChange={(e) => search(e.target.value)}
                    />
                  </label>
                  <div className="sample">Values for {chooser}</div>
                  {Array.from(
                    groupVariables(
                      vars.filter((v) =>
                        (v.key + ' ' + v.label).toLowerCase().includes(query.toLowerCase()),
                      ),
                    ),
                  ).map(([group, items]) => (
                    <div key={group} className="varGroup">
                      <h4>{group}</h4>
                      {items.map((v) => (
                        <button
                          key={v.key}
                          title={'Insert ' + v.key}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => insert(v.key)}
                        >
                          <span>
                            {v.label}
                            <small>{v.sample || 'Empty for this recipient'}</small>
                          </span>
                          <code>{'{' + v.key + '}'}</code>
                        </button>
                      ))}
                    </div>
                  ))}
                  {!vars.some((v) =>
                    (v.key + ' ' + v.label).toLowerCase().includes(query.toLowerCase()),
                  ) && <p>No matching variables</p>}
                </section>
              ) : panel === 'options' && selected ? (
                <section className="options">
                  <div className="line">
                    <button title="Back to blocks" onClick={clear}>
                      <ArrowLeft />
                    </button>
                    <h3>{kinds[selected.kind][0]}</h3>
                  </div>
                  {['text', 'heading'].includes(selected.kind) && (
                    <>
                      <label>Formatting</label>
                      <div className="format" onMouseDown={(e) => e.preventDefault()}>
                        <button
                          title="Bold"
                          onClick={() => ctrl?.chain().focus().toggleBold().run()}
                        >
                          <Bold />
                        </button>
                        <button
                          title="Italic"
                          onClick={() => ctrl?.chain().focus().toggleItalic().run()}
                        >
                          <Italic />
                        </button>
                        <button
                          title="Underline"
                          onClick={() => ctrl?.chain().focus().toggleUnderline().run()}
                        >
                          <Underline />
                        </button>
                        <button
                          title="Link"
                          onClick={() => {
                            setLink(ctrl?.getAttributes('link').href || '');
                            dialog('link');
                          }}
                        >
                          <Link2 />
                        </button>
                      </div>
                    </>
                  )}
                  {selected.kind === 'image' && (
                    <label>
                      Choose image
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          if (file.size > 120000) {
                            message('Choose an image under 120 KB.');
                            return;
                          }
                          const reader = new FileReader();
                          reader.onload = () => patch(selected, { src: String(reader.result) });
                          reader.readAsDataURL(file);
                        }}
                      />
                    </label>
                  )}
                  {['image', 'button', 'progress'].includes(selected.kind) && (
                    <label>
                      {selected.kind === 'image' ? 'Alternative text' : 'Label'}
                      <input
                        value={selected.value}
                        onChange={(e) => patch(selected, { value: e.target.value }, 'label')}
                      />
                    </label>
                  )}
                  {selected.kind === 'button' && (
                    <>
                      <label>
                        Button link
                        <input
                          value={selected.href}
                          onChange={(e) => patch(selected, { href: e.target.value }, 'href')}
                        />
                      </label>
                      {linkPicker((href) => patch(selected, { href }))}
                      <label>
                        Button color
                        <input
                          type="color"
                          value={selected.color ?? '#174f3e'}
                          onChange={(e) => patch(selected, { color: e.target.value }, 'color')}
                        />
                      </label>
                    </>
                  )}
                  {['thanks', 'checklist', 'share'].includes(selected.kind) && (
                    <>
                      <label>
                        Card text
                        <TokenArea
                          rows={6}
                          onSelect={(e) => {
                            const { selectionStart: start, selectionEnd: end } = e.currentTarget;
                            cardRange.current = { id: selected.id, start, end };
                          }}
                          value={selected.value}
                          onChange={(e) => patch(selected, { value: e.target.value }, selected.id)}
                        />
                      </label>
                      <p>Use the first line for the title. Start each item on a new line.</p>
                      <button className="outline" onClick={selectVars}>
                        <Braces /> Insert variable
                      </button>
                    </>
                  )}
                  {selected.kind === 'spacer' && (
                    <label>
                      Height · {selected.height} px
                      <input
                        type="range"
                        min={4}
                        max={120}
                        value={selected.height}
                        onChange={(e) =>
                          patch(selected, { height: Number(e.target.value) }, 'height')
                        }
                      />
                    </label>
                  )}
                  {selected.kind === 'progress' && (
                    <>
                      <p>
                        Amounts use the selected family’s raised total and goal. The sample updates
                        when you change the contact.
                      </p>
                      {chooser}
                    </>
                  )}
                  {['text', 'heading', 'button'].includes(selected.kind) && (
                    <>
                      <label>Alignment</label>
                      <div className="format">
                        {[AlignLeft, AlignCenter, AlignRight].map((Icon, i) => {
                          const align = (['left', 'center', 'right'] as const)[i];
                          return (
                            <button
                              key={align}
                              title={'Align ' + align}
                              aria-pressed={(selected.align || 'left') === align}
                              onClick={() => patch(selected, { align })}
                            >
                              <Icon />
                            </button>
                          );
                        })}
                      </div>
                      <button className="outline" onClick={selectVars}>
                        <Braces />
                        Insert variable
                      </button>
                    </>
                  )}
                  <hr />
                  <button className="outline" onClick={() => dialog('visibility')}>
                    <CodeXml />
                    {selected.when ? 'Edit visibility' : 'Show when…'}
                  </button>
                  <label>Block actions</label>
                  <div className="format">
                    <button
                      title="Move up"
                      disabled={index <= 0}
                      onClick={() => move(index, index - 1)}
                    >
                      <ArrowUp />
                    </button>
                    <button
                      title="Move down"
                      disabled={index === m.blocks.length - 1}
                      onClick={() => move(index, index + 1)}
                    >
                      <ArrowDown />
                    </button>
                    <button
                      title="Duplicate"
                      onClick={() => add(selected.kind, index + 1, selected)}
                    >
                      <Copy />
                    </button>
                    <button
                      title="Delete block"
                      className="danger"
                      onClick={() => {
                        change({ blocks: m.blocks.filter((b) => b !== selected) });
                        clear();
                      }}
                    >
                      <Trash2 />
                    </button>
                  </div>
                  <button
                    className="outline"
                    onClick={() => {
                      clear();
                      show(false);
                    }}
                  >
                    <Check /> Done
                  </button>
                </section>
              ) : (
                <>
                  <section>
                    <h3>Content blocks</h3>
                    <p>Drag or click to add to your email.</p>
                    <div className="grid">
                      {blockTypes.map((kind) => {
                        const [label, Icon] = kinds[kind];
                        const special = ['progress', 'thanks', 'checklist', 'share'].includes(kind);
                        return (
                          <button
                            key={kind}
                            draggable
                            onDragStart={(e) => drag(e, kind)}
                            onDragEnd={() => highlight(null)}
                            className={special ? 'special ' + kind : ''}
                            onClick={() => add(kind)}
                          >
                            <Icon />
                            {label}
                            {special && <GripVertical />}
                          </button>
                        );
                      })}
                    </div>
                  </section>
                  <section className="layers">
                    <h3>Structure</h3>
                    <div className="locked">
                      <LockKeyhole />
                      Event header
                    </div>
                    {m.blocks.map((b, j) => {
                      const [label, Icon] = kinds[b.kind];
                      return (
                        <button
                          key={b.id}
                          className={drop === j ? 'drop' : ''}
                          draggable
                          onDragStart={(e) => drag(e, b.id)}
                          onDragEnd={() => highlight(null)}
                          onDragOver={(e) => {
                            e.preventDefault();
                            highlight(j);
                          }}
                          onDrop={(e) => {
                            const from = m.blocks.findIndex(
                              (x) => x.id === e.dataTransfer.getData('application/msf'),
                            );
                            dropped(e, from >= 0 && from < j ? j + 1 : j);
                          }}
                          onClick={() => focusBlock(b, true)}
                        >
                          <Icon />
                          {label}
                          <GripVertical />
                        </button>
                      );
                    })}
                    <div className="locked">
                      <LockKeyhole />
                      School footer
                    </div>
                  </section>
                </>
              )}
            </div>
            <div className="sampleInfo">
              <FlaskConical />
              Tests go only to your account
            </div>
          </aside>
        </Workspace>
      </div>
      {modal === 'leave' && (
        <Modal title="Leave this working draft?" close={close}>
          <section>
            <p>
              {props.onRecover
                ? 'Leaving now will discard the changes in this tab.'
                : 'Leaving clears your undo history. Keep the draft in Version history or save a separate version before leaving.'}
            </p>
            {error && (
              <div className="modal-error" role="alert">
                {error}
              </div>
            )}
          </section>
          <footer>
            <button onClick={close}>Keep editing</button>
            {props.onRecover ? (
              <button disabled={busy} onClick={props.onExit}>
                Discard and exit
              </button>
            ) : (
              <>
                <button className="outline" disabled={busy} onClick={props.onExit}>
                  Keep draft &amp; exit
                </button>
                <button className="primary" disabled={busy} onClick={() => save(false)}>
                  Save version &amp; exit
                </button>
              </>
            )}
          </footer>
        </Modal>
      )}
      {modal === 'rename' && (
        <Modal title="Template details" close={close}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim()) create();
            }}
          >
            <section>
              <label>
                Template name
                <input
                  autoFocus
                  required
                  maxLength={90}
                  value={name}
                  onChange={(e) => title(e.target.value)}
                  placeholder="e.g. Final day reminder"
                />
              </label>
            </section>
            {error && (
              <p className="modal-error" role="alert">
                {error}
              </p>
            )}
            <footer>
              <button type="button" onClick={close}>
                Cancel
              </button>
              <button className="primary" disabled={!name.trim()}>
                Save changes
              </button>
            </footer>
          </form>
        </Modal>
      )}
      {modal === 'save' && (
        <Modal title={'Save version ' + t.next} close={close}>
          <section>
            <p>Used in {props.usages.join(', ') || 'no campaign steps yet'}.</p>
            <p>Save the subject, email, plain text and SMS together for “{t.name}”.</p>
            <label>
              Version note (optional)
              <input
                autoFocus
                placeholder="What changed?"
                maxLength={160}
                value={note}
                onChange={(e) => writeNote(e.target.value)}
              />
            </label>
            <label className="check">
              <input
                disabled={!canPublish}
                type="checkbox"
                checked={publish}
                onChange={(e) => setPublish(e.target.checked)}
              />
              Make this version live
            </label>
            <p>
              {publish
                ? 'Future campaign previews will use this version.'
                : t.live
                  ? 'Version ' + t.live + ' will stay live.'
                  : 'This template will stay unpublished.'}
            </p>
          </section>
          {error && (
            <p className="modal-error" role="alert">
              {error}
            </p>
          )}
          <footer>
            <button onClick={close}>Cancel</button>
            <button className="primary" disabled={busy} onClick={saveVersion}>
              {publish
                ? 'Save & make live'
                : exitAfterSave
                  ? 'Save version & exit'
                  : 'Save version'}
            </button>
          </footer>
        </Modal>
      )}
      {modal === 'preview' && (
        <Modal title="Recipient preview" wide close={close}>
          <div className="previewTools">
            {formats(tab, changeTab)}
            {tab !== 'SMS' && <Devices small={small} set={resize} />}
          </div>
          <div className="context">
            <div className="line">Preview as {chooser}</div>
            {tab !== 'SMS' && subject()}
          </div>
          <div className="preview">
            <Rendered m={m} vars={vars} tab={tab} small={small} />
          </div>
          {error && (
            <p className="modal-error" role="alert">
              {error}
            </p>
          )}
          <footer>
            <button onClick={close}>Back to editor</button>
            <button
              className="primary"
              disabled={!host.email && !host.phone && !props.phoneControl}
              onClick={send}
            >
              <Send /> Send test
            </button>
          </footer>
        </Modal>
      )}
      {modal === 'test' && (
        <Modal title="Send a test" wide close={close}>
          <div className="previewTools">{formats(test, testing)}</div>
          <div className="testLayout">
            <section className="test">
              <strong>Fill variables using</strong>
              {chooser}
              <div className="destination">
                {test === 'SMS' ? <Smartphone /> : <Mail />}
                <div>
                  <small>Only to you · Host</small>
                  <b>
                    {(test === 'SMS' ? host.phone : host.email) ||
                      'No verified destination available'}
                  </b>
                </div>
              </div>
              {test === 'SMS' && props.phoneControl}
              <p>
                <FlaskConical /> This sends your current draft, including unsaved edits.
              </p>
              {test !== 'SMS' && (
                <small>
                  {test === 'Email'
                    ? 'Most inboxes show the HTML email. Plain text is included as a fallback.'
                    : 'This sends only the plain text version, without formatting or buttons.'}
                </small>
              )}
            </section>
            <div className="testMessage">
              {test !== 'SMS' && <div className="context">{subject()}</div>}
              <div className="preview" key={test}>
                <Rendered m={m} vars={vars} tab={test} small={small} />
              </div>
            </div>
          </div>
          {error && (
            <p className="modal-error" role="alert">
              {error}
            </p>
          )}
          <footer>
            <button onClick={close}>Cancel</button>
            <button
              disabled={
                busy ||
                !(test === 'SMS' ? host.phone : host.email) ||
                !(
                  test === 'SMS'
                    ? m.sms
                    : test === 'Email'
                      ? autoText(m, vars)
                      : (m.plain ?? autoText(m, vars))
                ).trim()
              }
              className="primary"
              onClick={() =>
                void submit(
                  () => props.onTest(test, people[contact].id),
                  () => dialog('sent'),
                )
              }
            >
              <Send />
              Send {test === 'SMS' ? 'SMS' : test === 'Email' ? 'email' : 'plain text'} test
            </button>
          </footer>
        </Modal>
      )}
      {modal === 'sent' && (
        <Modal title="Test submitted" close={close}>
          <section>
            <div className="line">
              <CheckCircle2 /> {test} test for{' '}
              {(test === 'SMS' ? host.phone : host.email) || 'No verified destination available'}
            </div>
            <p>Filled with {people[contact].name}’s details. The provider accepted your test.</p>
          </section>
          {error && (
            <p className="modal-error" role="alert">
              {error}
            </p>
          )}
          <footer>
            <button className="primary" onClick={close}>
              Done
            </button>
          </footer>
        </Modal>
      )}
      {modal === 'history' && (
        <Modal title="Version history" wide close={close}>
          <div className="historyBody">
            <div className="versions">
              <button aria-pressed={version === 0} onClick={() => view(0)}>
                <div className="line">Working draft</div>
                <span>
                  {current ? 'Matches version ' + current.id : 'No matching saved version'}
                </span>
                <small>{saveState}</small>
              </button>
              {t.versions.map((r) => (
                <button key={r.id} aria-pressed={version === r.id} onClick={() => view(r.id)}>
                  <div className="line">
                    Version {r.id}
                    {t.live === r.id && <span className="pill live">Live</span>}
                  </div>
                  <span>{r.note}</span>
                  <small>{r.date}</small>
                </button>
              ))}
            </div>
            <div className="review">
              <div className="previewTools">{formats(tab, changeTab)}</div>
              <div className="preview">
                {tab !== 'SMS' && subject(v?.content ?? m)}
                <Rendered m={v?.content ?? m} vars={vars} tab={tab} small={false} />
              </div>
            </div>
          </div>
          {error && (
            <p className="modal-error" role="alert">
              {error}
            </p>
          )}
          <footer>
            {v ? (
              <>
                <button
                  className="danger"
                  disabled={busy || !canPublish || v.id === t.live}
                  title={
                    v.id === t.live
                      ? 'Choose another live version before deleting'
                      : 'Delete version'
                  }
                  onClick={() => dialog('delete')}
                >
                  <Trash2 />
                  Delete
                </button>
                <span className="spacer" />
                <button className="outline" onClick={() => dialog('restore')}>
                  Edit as draft
                </button>
                <button
                  className="primary"
                  disabled={busy || !canPublish || v.id === t.live}
                  onClick={() => dialog('publish')}
                >
                  {v.id === t.live ? 'Live' : 'Make live'}
                </button>
              </>
            ) : (
              <button className="primary" onClick={() => save(false)}>
                Save version
              </button>
            )}
          </footer>
        </Modal>
      )}
      {v && (modal === 'delete' || modal === 'publish' || modal === 'restore') && (
        <Modal
          title={
            { delete: 'Delete version ', publish: 'Make version ', restore: 'Edit version ' }[
              modal
            ] +
            v.id +
            { delete: '?', publish: ' live?', restore: ' as a draft?' }[modal]
          }
          close={() => dialog('history')}
        >
          <section>
            {modal === 'delete'
              ? 'The saved snapshot will be removed. Your current draft will stay in the editor.'
              : modal === 'restore'
                ? 'This replaces your current draft across all three formats. You can undo the change.'
                : 'This changes the active version for all formats. Your current draft stays in the editor.'}
          </section>
          {error && (
            <p className="modal-error" role="alert">
              {error}
            </p>
          )}
          <footer>
            <button onClick={() => dialog('history')}>Cancel</button>
            <button
              disabled={busy}
              className={modal === 'delete' ? 'destructive' : 'primary'}
              onClick={() => {
                if (modal === 'restore') {
                  change(v.content);
                  clear();
                  close();
                  message('Version ' + v.id + ' loaded for editing.');
                }
                if (modal === 'delete' || modal === 'publish') {
                  void submit(
                    () => props.onCommit({ kind: modal, version: v.id }),
                    () => {
                      if (modal === 'delete') view(t.versions.find((x) => x.id !== v.id)?.id ?? 0);
                      dialog('history');
                    },
                  );
                }
              }}
            >
              {modal === 'delete'
                ? 'Delete version'
                : modal === 'publish'
                  ? 'Make live'
                  : 'Edit as draft'}
            </button>
          </footer>
        </Modal>
      )}
      {modal === 'visibility' && selected && (
        <ConditionBuilder
          block
          initial={selected.when}
          people={people}
          contact={contact}
          close={close}
          insert={(when) => patch(selected, { when: when || undefined })}
        />
      )}
      {modal === 'condition' && (
        <ConditionBuilder
          initial={rule}
          people={people}
          contact={contact}
          close={close}
          insert={insert}
        />
      )}
      {modal === 'link' && (
        <Modal title="Edit link" close={close}>
          <section>
            <label>
              URL
              <input
                autoFocus
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="https://"
              />
            </label>
            {linkPicker(setLink)}
          </section>
          {error && (
            <p className="modal-error" role="alert">
              {error}
            </p>
          )}
          <footer>
            <button
              onClick={() => {
                ctrl?.chain().focus().unsetLink().run();
                close();
              }}
            >
              Remove link
            </button>
            <button
              disabled={!safeLink(link)}
              className="primary"
              onClick={() => {
                ctrl?.chain().focus().extendMarkRange('link').setLink({ href: link }).run();
                close();
              }}
            >
              Apply link
            </button>
          </footer>
        </Modal>
      )}
      {modal === 'reset' && (
        <Modal title="Sync with email?" close={close}>
          <section>
            This replaces your custom plain text with the current email content. Future email edits
            will update it automatically.
          </section>
          {error && (
            <p className="modal-error" role="alert">
              {error}
            </p>
          )}
          <footer>
            <button onClick={close}>Cancel</button>
            <button
              className="primary"
              onClick={() => {
                change({ plain: null });
                close();
              }}
            >
              Sync with email
            </button>
          </footer>
        </Modal>
      )}
      {error && !modal && (
        <div className="editor-error" role="alert">
          {error}
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}
