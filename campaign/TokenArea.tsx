import { forwardRef, useLayoutEffect, useRef, type ComponentPropsWithoutRef } from 'react';
import { messageTokens } from './tokenColors';

// Keep native editing, selection, spellcheck and undo. Only the background
// marks are painted in the non-interactive layer beneath the textarea.
export const TokenArea = forwardRef<
  HTMLTextAreaElement,
  ComponentPropsWithoutRef<'textarea'> & { value: string }
>(function TokenArea({ value, ...props }, ref) {
  const marks = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const layer = marks.current!;
    const area = layer.nextElementSibling as HTMLTextAreaElement;
    const sync = () => {
      layer.style.width = area.clientWidth + 'px';
      layer.scrollTop = area.scrollTop;
    };
    const observer = new ResizeObserver(sync);
    observer.observe(area);
    area.addEventListener('scroll', sync);
    sync();
    return () => {
      observer.disconnect();
      area.removeEventListener('scroll', sync);
    };
  }, []);
  const parts = [];
  let start = 0;
  for (const m of value.matchAll(messageTokens)) {
    parts.push(
      value.slice(start, m.index),
      <mark key={m.index} className={m[1] ? 'conditionToken' : 'variableToken'}>
        {m[0]}
      </mark>,
    );
    start = m.index! + m[0].length;
  }
  return (
    <span className="tokenArea">
      <span aria-hidden="true" ref={marks}>
        {parts}
        {value.slice(start)}
        {'\u200b'}
      </span>
      <textarea {...props} ref={ref} value={value} />
    </span>
  );
});
