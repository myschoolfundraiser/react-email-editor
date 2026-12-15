import { expect, it } from 'vitest';
import { displayMarkup, serialize } from '../markup';
import { autoText, resolve } from '../model';

it('keeps donation links intact when round-tripping variable chips', () => {
  const html = '<p><a href="{{donationLink}}">Hi {{firstName}}</a></p>';
  const editor = displayMarkup(html);
  expect(editor).toContain('data-variable-key="firstName"');
  expect(editor).not.toContain('data-variable-key="donationLink"');
  expect(serialize(editor)).toBe(html);
});
it('renders values as text and removes active links and foreign markup from preview', () => {
  const html = displayMarkup(
    '<p><a href="{{donationLink}}" onclick="run()">{{firstName}}</a><img src="bad"></p>',
    [
      { key: 'donationLink', label: 'URL', sample: 'https://example.test' },
      { key: 'firstName', label: 'Name', sample: '<img src=x>' },
    ],
  );
  expect(html).toContain('&lt;img src=x&gt;');
  expect(html).not.toMatch(/href=|onclick=|<img/);
});
it('keeps personalization in synchronized text and supports empty values', () => {
  const text = autoText({
    subject: '',
    sms: '',
    plain: null,
    blocks: [
      { id: 'hello', kind: 'text', value: '<p>Hi {{firstName}} {lastName}!</p>' },
      { id: 'link', kind: 'button', value: 'Give', href: '{{donationLink}}' },
    ],
  });
  expect(
    resolve(text, [
      { key: 'firstName', sample: 'Riley' },
      { key: 'lastName', sample: '' },
      { key: 'donationLink', sample: 'https://example.test' },
    ]),
  ).toBe('Hi Riley !\n\nGive — https://example.test');
});
