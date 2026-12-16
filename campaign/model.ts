import { generateBlockId } from '../src/utils/id';

import { sanitizeRich } from './emailBrowser';
import type { Variable } from '../src/types';

import { mergeText, visible } from './conditions';
export const resolve = (s: string, vars: Variable[]) =>
  mergeText(
    s,
    (key) => vars.find((v) => v.key === key)?.sample,
    (key) => vars.find((v) => v.key === key),
  );
export type Kind =
  | 'heading'
  | 'text'
  | 'button'
  | 'image'
  | 'divider'
  | 'spacer'
  | 'progress'
  | 'thanks'
  | 'checklist'
  | 'share';
export type Block = {
  id: string;
  kind: Kind;
  value: string;
  href?: string;
  src?: string;
  align?: 'left' | 'center' | 'right';
  color?: string;
  height?: number;
  when?: string;
};
export type Message = { subject: string; blocks: Block[]; plain: string | null; sms: string };
export type Version = { id: number; note: string; date: string; content: Message };
export type Template = {
  id: string;
  name: string;
  campaign: string;
  revision: number;
  draft: Message;
  versions: Version[];
  live: number | null;
  next: number;
};
export function block(kind: Kind, value?: string): Block {
  const defaults = {
    heading: 'New heading',
    text: 'Write your message here.',
    button: 'Donate now',
    image: '',
    divider: '',
    spacer: '',
    progress: 'Fundraising progress',
    thanks:
      'Thank you, {{firstName}}!\nYour support means so much to {{studentName}} and everyone at {{schoolName}}.',
    checklist:
      'Your family checklist\nSet a goal with {{studentName}}\nLog your first activity\nInvite a friend or family member to sponsor',
    share:
      'Help spread the word\nShare this link with friends and family to support {{schoolName}}.',
  };
  return {
    kind,
    id: generateBlockId(),
    value: value ?? defaults[kind],
    href: kind === 'button' ? '{{donationLink}}' : '',
    height: 28,
  };
}
export function plain(html: string) {
  const el = document.createElement('div');
  el.innerHTML = sanitizeRich(html);
  el.querySelectorAll('a[href]').forEach((a) => a.append(' (' + a.getAttribute('href') + ')'));
  el.querySelectorAll('p,li,br,h1,h2,h3').forEach((p) => p.after('\n'));
  return (el.textContent || '').trim();
}
export const visibleBlocks = (m: Message, vars?: Variable[]) =>
  vars
    ? m.blocks.filter((b) =>
        visible(
          b.when,
          (k) => vars.find((v) => v.key === k)?.sample,
          (key) => vars.find((v) => v.key === key),
        ),
      )
    : m.blocks;
export const autoText = (m: Message, vars?: Variable[]) =>
  visibleBlocks(m, vars)
    .map((b) => {
      if (b.kind === 'button') return b.value + ' — ' + b.href;
      if (b.kind === 'progress') return b.value + '\n{{raised}} of {{goal}} ({{progress}})';
      if (b.kind === 'share') return b.value + '\n{{donationLink}}';
      if (b.kind === 'checklist') return b.value.replaceAll('\n', '\n• ');
      if (b.kind === 'divider') return '————';
      return b.kind === 'text' || b.kind === 'heading' ? plain(b.value) : b.value;
    })
    .filter(Boolean)
    .join('\n\n');

export type Contact = {
  id: string;
  name: string;
  role: string;
  student: string;
  variables: Variable[];
};
export type Command =
  | { kind: 'save'; note: string; publish: boolean }
  | { kind: 'publish' | 'delete'; version: number };
export interface EditorProps {
  embeddedEmail?: {
    templates: readonly { id: string; name: string; message: Message }[];
  };
  template: Template;
  contacts: [Contact, ...Contact[]];
  host: { email?: string; phone?: string };
  canPublish: boolean;
  phoneControl?: import('react').ReactNode;
  saving: string;
  error?: string;
  usages: string[];
  source?: { encode(blocks: Block[]): string; parse(html: string): Block[] | undefined };
  onRecover?: () => Promise<boolean>;
  onExit(): void;
  onChange(data: Pick<Template, 'draft' | 'name'>): void;
  onCommit(command: Command): Promise<boolean>;
  onTest(channel: 'Email' | 'Plain text' | 'SMS', contact: string): Promise<boolean>;
}
