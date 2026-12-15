# Campaign editor

Build from this checkout with `npm ci` in the repository root, then run
`npm ci --legacy-peer-deps`, `npm run build` and `npm pack` here.
Import CampaignEditor and @myschoolfundraiser/react-email-editor/styles.css
from the resulting package. React, React DOM and lucide-react are peers.

The host owns the draft, contacts, authorization, delivery and snapshots.
Provide an example contact when no other data exists. Pass authenticated
destinations only. A resolved onCommit or onTest callback returns true only
when the host has confirmed success. Keep the header and footer outside the
editable block list. Validate every mutation and render using server-owned
data before sending. Never use contact names as a destination.

The email-html export shares the campaign rich-text policy between DOMPurify
in browsers and sanitize-html in Node. Check editorMarkup before persisting
input and use sanitizeRich when rendering. The policy covers paragraphs,
headings, lists, emphasis, quotes, code, line breaks, rules and safe links.
Keep styles, images, layout and chrome in validated block fields and rendering
code. The separate MJML editor does not participate in this flow.

Use the Variables panel to insert a conditional or select Show when on a block.
Use Then and Otherwise to write each message. Preview as switches the sample
inside the builder without changing the editor’s recipient. The checkmark
identifies the matching branch. Pick Variable to insert at the current caret.

Inline conditions occupy one text node. For example,
`{{#if recipientRole eq Parent}}Log minutes{{else}}View progress{{/if}}`.
Branches support text and variable tokens. A block's optional when field uses
the same predicate, with a leading ! for the opposite branch.

Set each variable’s `conditionType` to `text` (default), `number`, `date` or
`enum`. Supply the allowed `choices` for enums. Use the same field metadata
with `operatorsFor`, `validCondition`, `visible` and `mergeText` on the server.
For dates use YYYY-MM-DD. Amounts use dollars and percentages use percentage
points. Separate inclusive bounds with `..` and selected options with `|`.
Examples include `firstName contains ay`, `minutesRemaining outside 0..60`,
`eventStartDate between 2027-03-01..2027-03-31` and
`paymentStatus oneOf Processing|Paid`. Missing values match only `empty`.
