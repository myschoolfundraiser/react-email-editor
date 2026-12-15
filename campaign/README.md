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
