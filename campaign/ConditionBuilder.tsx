import { useRef, useState } from 'react';
import { Braces, Check, CornerDownRight, Eye, EyeOff, Split } from 'lucide-react';
import { groupVariables } from '../src/utils/variables';
import { TokenArea } from './TokenArea';
import type { EditorProps } from './model';
import type { Variable } from '../src/types';
import {
  blockRule,
  condition,
  matches,
  mergeText,
  operators,
  operatorsFor,
  calendarDay,
  numeric,
  isRange,
  isList,
  validCondition,
  type Operator,
} from './conditions';
import { Modal, Person } from './components';

function Fields({ vars }: { vars: Variable[] }) {
  return Array.from(groupVariables(vars), ([name, fields]) => (
    <optgroup label={name} key={name}>
      {fields.map((v) => (
        <option key={v.key} value={v.key}>
          {v.label}
        </option>
      ))}
    </optgroup>
  ));
}

function Branch({
  label,
  text,
  set,
  vars,
  active,
  fallback = false,
}: {
  label: string;
  text: string;
  set(value: string): void;
  vars: Variable[];
  active: boolean;
  fallback?: boolean;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  function addVariable(key: string) {
    const area = ref.current!;
    const token = '{{' + key + '}}';
    const cursor = area.selectionStart + token.length;
    set(text.slice(0, area.selectionStart) + token + text.slice(area.selectionEnd));
    requestAnimationFrame(() => {
      area.focus();
      area.setSelectionRange(cursor, cursor);
    });
  }
  return (
    <div className="branch" data-match={active}>
      <div className="branchHeading">
        {active ? <Check aria-label="Shown in preview" /> : <CornerDownRight />}
        <strong>{label}</strong>
        <label className="addField">
          <Braces /> Variable
          <select
            aria-label={label + ' variable'}
            value=""
            onChange={(e) => addVariable(e.target.value)}
          >
            <option disabled value="">
              Insert variable
            </option>
            <Fields vars={vars} />
          </select>
        </label>
      </div>
      <TokenArea
        ref={ref}
        rows={3}
        aria-label={label}
        value={text}
        placeholder={
          fallback ? 'Leave blank to show nothing' : 'Write a message for matching recipients'
        }
        onChange={(e) => set(e.target.value.replace(/[\r\n]+/g, ' '))}
      />
    </div>
  );
}

function ComparisonValue({
  field,
  op,
  value,
  set,
}: {
  field: Variable;
  op: Operator;
  value: string;
  set: (next: string) => void;
}) {
  if (op === 'present' || op === 'empty') return null;
  const choices = field.choices;
  if (choices) {
    if (isList(op)) {
      const selected = value
        .toLowerCase()
        .split('|')
        .map((s) => s.trim());
      return (
        <div className="ruleChoices" role="group" aria-label="Compare with">
          {choices.map((choice) => {
            const checked = selected.includes(choice.toLowerCase());
            return (
              <label key={choice}>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    set(
                      choices
                        .filter((item) =>
                          item === choice ? !checked : selected.includes(item.toLowerCase()),
                        )
                        .join('|'),
                    )
                  }
                />
                {choice}
              </label>
            );
          })}
        </div>
      );
    }
    return (
      <select
        aria-label="Compare with"
        value={choices.find((c) => c.toLowerCase() === value.trim().toLowerCase()) ?? ''}
        onChange={(e) => set(e.target.value)}
      >
        <option value="" disabled>
          Choose a value
        </option>
        {choices.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
    );
  }
  const type =
    field.conditionType === 'date' ? 'date' : field.conditionType === 'number' ? 'number' : 'text';
  const range = isRange(op);
  const bounds = range ? value.split('..') : [value];
  function input(i: number) {
    const raw = bounds[i] ?? '';
    return (
      <input
        type={type}
        aria-label={range ? (i ? 'Upper bound' : 'Lower bound') : 'Compare with'}
        placeholder={range ? (i ? 'Maximum' : 'Minimum') : type === 'number' ? 'Number' : 'Value'}
        step={type === 'number' ? 'any' : undefined}
        maxLength={100}
        value={
          type === 'date'
            ? calendarDay(raw)
            : type === 'number' && /[$,%]/.test(raw)
              ? String(numeric(raw))
              : raw
        }
        onChange={(e) => {
          const next = e.target.value;
          set(
            !range ? next : i ? (bounds[0] ?? '') + '..' + next : next + '..' + (bounds[1] ?? ''),
          );
        }}
      />
    );
  }
  return range ? (
    <div className="ruleBounds">
      {input(0)}
      <span>to</span>
      {input(1)}
    </div>
  ) : (
    input(0)
  );
}

export function ConditionBuilder({
  people,
  contact,
  close,
  insert,
  block,
  initial,
}: {
  block?: boolean;
  initial?: string;
  people: EditorProps['contacts'];
  contact: number;
  close(): void;
  insert(key: string): void;
}) {
  const [preview, setPreview] = useState(contact);
  const vars = people[preview].variables;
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
  const field = vars.find((v) => v.key === key);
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
  const supported = field && operatorsFor(field).includes(op);
  const validRule = !!supported && validCondition(op, needsValue ? value : '', field);
  const showYes = validRule && matches(sample, op, value, field);
  const problem = !supported
    ? 'Choose a comparison for this field.'
    : isList(op)
      ? 'Choose at least one option.'
      : isRange(op)
        ? op === 'outside'
          ? 'Enter both limits, lower first. Outside excludes both limits.'
          : 'Enter both limits, lower first. Between includes both limits.'
        : field?.conditionType === 'number'
          ? 'Enter a number to compare.'
          : field?.conditionType === 'date'
            ? 'Choose a date to compare.'
            : 'Enter a value to compare.';
  const invalid =
    !validRule ||
    (!block && !yes.trim() && !no.trim()) ||
    [yes, no].some((s) =>
      /[{}<>]/.test(
        s.replace(/\{\{\s*(\w+)\s*\}\}/g, (t, k) => (vars.some((v) => v.key === k) ? '' : t)),
      ),
    );
  const message = mergeText(showYes ? yes : no, (key) => lookup(key) ?? '');
  const visible = showYes !== inverted;
  return (
    <Modal
      title={block ? 'Block visibility' : initial ? 'Edit conditional' : 'Insert conditional'}
      icon={<Split />}
      close={close}
    >
      <section className="conditions">
        <div className="predicate">
          <strong>If</strong>
          <select
            aria-label="Condition field"
            value={key}
            onChange={(e) => {
              const next = vars.find((v) => v.key === e.target.value)!;
              choose(next.key);
              setValue(next.choices?.[0] ?? '');
              compare(
                next.conditionType === 'number'
                  ? 'gt'
                  : next.conditionType === 'date'
                    ? 'before'
                    : 'eq',
              );
            }}
          >
            <Fields vars={vars} />
          </select>
          <select
            aria-label="Comparison"
            value={op}
            onChange={(e) => {
              const next = e.target.value as Operator;
              if (isList(next) !== isList(op))
                setValue(isList(next) ? '' : (field?.choices?.[0] ?? ''));
              else if (isRange(op) && !isRange(next)) setValue(value.split('..')[0]);
              compare(next);
            }}
          >
            {!supported && (
              <option disabled value={op}>
                Choose a comparison
              </option>
            )}
            {field &&
              operatorsFor(field).map((k) => (
                <option key={k} value={k}>
                  {operators[k]}
                </option>
              ))}
          </select>
          {field && <ComparisonValue field={field} op={op} value={value} set={setValue} />}
        </div>
        {block ? (
          <label className="blockChoice">
            Show this block
            <select
              aria-label="Show for"
              value={inverted ? 'no' : 'yes'}
              onChange={(e) => invert(e.target.value === 'no')}
            >
              <option value="yes">When the condition matches</option>
              <option value="no">When the condition does not match</option>
            </select>
          </label>
        ) : (
          <div className="branches">
            <Branch
              label="Then"
              text={yes}
              set={setYes}
              vars={vars}
              active={validRule && showYes}
            />
            <Branch
              label="Otherwise"
              text={no}
              set={setNo}
              vars={vars}
              active={validRule && !showYes}
              fallback
            />
          </div>
        )}
        <div className="rulePreview">
          <div className="previewHeading">
            <strong>
              <Eye /> Preview as
            </strong>
            <Person people={people} i={preview} set={setPreview} />
            {key !== 'recipientRole' && (
              <small>
                {vars.find((v) => v.key === key)?.label} · {sample || 'Empty'}
              </small>
            )}
          </div>
          <div role="status">
            {!validRule ? (
              <span>{problem}</span>
            ) : block ? (
              <>
                {visible ? <Eye /> : <EyeOff />} This block is {visible ? 'visible' : 'hidden'} for{' '}
                {people[preview].name}.
              </>
            ) : invalid && (yes || no) ? (
              <span>Use plain text and insert fields with the Variable menu.</span>
            ) : message.trim() ? (
              message
            ) : (
              <span>
                {yes || no
                  ? 'No text will appear here for this recipient.'
                  : 'Your personalized message will appear here.'}
              </span>
            )}
          </div>
        </div>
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
