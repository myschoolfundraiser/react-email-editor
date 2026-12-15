import { useState } from 'react';
import type { Variable } from '../src/types';
import {
  blockRule,
  condition,
  matches,
  mergeText,
  operators,
  validCondition,
  type Operator,
} from './conditions';
import { Modal } from './components';

export function ConditionBuilder({
  vars,
  close,
  insert,
  block,
  initial,
}: {
  block?: boolean;
  initial?: string;
  vars: Variable[];
  close(): void;
  insert(key: string): void;
}) {
  const previous = block && initial ? blockRule(initial) : undefined;
  const inline =
    !block && initial ? new RegExp(condition.source).exec('{{' + initial + '}}') : null;
  const [inverted, invert] = useState(previous?.inverted ?? false);
  const [key, choose] = useState(
    previous?.key ??
      inline?.[1] ??
      vars.find((v) => v.key === 'recipientRole')?.key ??
      vars[0]?.key ??
      '',
  );
  const [op, compare] = useState<Operator>(
    previous?.op ?? (inline?.[2] as Operator) ?? (key === 'recipientRole' ? 'eq' : 'present'),
  );
  const [value, setValue] = useState(
    previous?.value ?? inline?.[3] ?? (key === 'recipientRole' ? 'Parent' : ''),
  );
  const [yes, setYes] = useState(inline?.[4] ?? ''),
    [no, setNo] = useState(inline?.[5] ?? '');
  const needsValue = op !== 'present' && op !== 'empty';
  const lookup = (k: string) => vars.find((v) => v.key === k)?.sample;
  const sample = lookup(key) ?? '';
  const showYes = matches(sample, op, value);
  const invalid =
    !key ||
    !validCondition(op, needsValue ? value : '') ||
    (!block && !yes.trim() && !no.trim()) ||
    [yes, no].some((s) =>
      /[{}<>]/.test(
        s.replace(/\{\{(\w+)\}\}/g, (t, k) => (vars.some((v) => v.key === k) ? '' : t)),
      ),
    );
  function branch(label: string, text: string, set: (s: string) => void, shown: boolean) {
    const preview = mergeText(text, (k) => {
      const field = vars.find((v) => v.key === k);
      if (!field) return undefined;
      return shown ? field.sample ?? '' : field.sample || '[' + field.label + ']';
    });
    return (
      <div className="branch" data-match={shown}>
        <div className="line">
          <strong>{label}</strong>
          <span className="spacer" />
          <select
            aria-label={label + ' variable'}
            value=""
            onChange={(e) => set(text + '{{' + e.target.value + '}}')}
          >
            <option disabled value="">
              + Variable
            </option>
            {vars.map((v) => (
              <option key={v.key} value={v.key}>
                {v.label}
              </option>
            ))}
          </select>
        </div>
        <textarea
          rows={2}
          aria-label={label}
          value={text}
          placeholder={shown ? 'Write your message' : 'Optional message'}
          onChange={(e) => set(e.target.value.replace(/[\r\n]+/g, ' '))}
        />
        <small>
          {shown ? 'Selected preview' : 'Other branch'} · {preview || 'No text'}
        </small>
      </div>
    );
  }
  return (
    <Modal
      title={block ? 'Block visibility' : initial ? 'Edit conditional' : 'Insert conditional'}
      close={close}
    >
      <section className="conditions">
        <label>
          {block ? 'Show this block when' : 'Show this text when'}
          <select
            value={key}
            onChange={(e) => {
              choose(e.target.value);
              setValue('');
              compare('present');
            }}
          >
            {vars.map((v) => (
              <option key={v.key} value={v.key}>
                {v.label}
              </option>
            ))}
          </select>
        </label>
        <div className="line">
          <select
            aria-label="Comparison"
            value={op}
            onChange={(e) => {
              compare(e.target.value as Operator);
              if (key === 'recipientRole') setValue('Parent');
            }}
          >
            {Object.entries(operators)
              .filter(
                ([k]) => key !== 'recipientRole' || ['eq', 'neq', 'present', 'empty'].includes(k),
              )
              .map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
          </select>
          {needsValue &&
            (key === 'recipientRole' && ['eq', 'neq'].includes(op) ? (
              <select
                aria-label="Compare with"
                value={value}
                onChange={(e) => setValue(e.target.value)}
              >
                <option value="" disabled>
                  Choose role
                </option>
                <option>Parent</option>
                <option>Sponsor</option>
              </select>
            ) : (
              <input
                aria-label="Compare with"
                placeholder={['eq', 'neq'].includes(op) ? 'Value' : 'Number'}
                maxLength={100}
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
            ))}
        </div>
        <small>Current value · {sample || 'Empty'}</small>
        {block ? (
          <>
            <label>
              Show for
              <select
                value={inverted ? 'no' : 'yes'}
                onChange={(e) => invert(e.target.value === 'no')}
              >
                <option value="yes">If yes · condition matches</option>
                <option value="no">Otherwise · condition does not match</option>
              </select>
            </label>
            <div className="branch" data-match={showYes !== inverted}>
              <strong>
                {showYes !== inverted ? 'Visible in this preview' : 'Hidden in this preview'}
              </strong>
              <small>
                The editor always shows every block. Choose Otherwise on a second block for an
                alternate version.
              </small>
            </div>
          </>
        ) : (
          <>
            {branch('If yes', yes, setYes, showYes)}
            {branch('Otherwise', no, setNo, !showYes)}
          </>
        )}
        {invalid && (yes || no) && (
          <small role="alert">
            Check the comparison and use plain text or the variable picker.
          </small>
        )}
      </section>
      <footer>
        {block && initial && (
          <button
            onClick={() => {
              insert('');
              close();
            }}
          >
            Always show
          </button>
        )}
        <button onClick={close}>Cancel</button>
        <button
          disabled={invalid}
          className="primary"
          onClick={() => {
            const predicate = key + ' ' + op + (needsValue ? ' ' + value.trim() : '');
            insert(
              block
                ? (inverted ? '!' : '') + predicate
                : '#if ' + predicate + '}}' + yes + '{{else}}' + no + '{{/if',
            );
            close();
          }}
        >
          {block || initial ? 'Apply changes' : 'Insert conditional'}
        </button>
      </footer>
    </Modal>
  );
}
