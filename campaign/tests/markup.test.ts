// @vitest-environment jsdom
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

import * as browser from '../emailBrowser';
import * as server from '../emailServer';
it('uses the same safe email vocabulary in the browser and at the write boundary', () => {
  for (const policy of [browser, server]) {
    for (const html of [
      '<a href="jav&#x61;script:alert(1)">link</a>',
      '<svg onload="x"></svg>',
      '<p style="color:red">x</p>',
      '<iframe src="https://example.org"></iframe>',
      '<a href="//example.org">x</a>',
      '<b onclick="x">x</b>',
      '<p><strong>x</p>',
      '<a href="{{studentName}}">x</a>',
      '<span data-variable-key="x">x</span>',
    ])
      expect(policy.editorMarkup(html), html).toBe(false);
    for (const html of [
      '<h2>Text &amp; more</h2><p><u>A</u><br><s>B</s></p><hr>',
      '<a target="_blank" rel="noopener noreferrer" href="{{familyShareLink}}">Give</a>',
      '<a href="https://school.test/?x=a&amp;y=b">School</a>',
      '<pre><code>3 &lt; 4</code></pre><blockquote><ul><li>Item</li></ul></blockquote>',
    ])
      expect(policy.editorMarkup(html), html).toBe(true);
  }
});
it('keeps both branches in a single chip and escapes recipient values', () => {
  const html = '<p>{{#if recipientRole eq Parent}}Hi {{firstName}}{{else}}Thanks!{{/if}}</p>';
  expect(serialize(displayMarkup(html))).toBe(html);
  expect(
    displayMarkup(html, [
      { key: 'recipientRole', sample: 'Parent' },
      { key: 'firstName', sample: '<script>' },
    ]),
  ).toBe('<p>Hi &lt;script&gt;</p>');
  expect(displayMarkup(html, [])).toBe('<p>Thanks!</p>');
});
