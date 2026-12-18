# WhoAreWe architecture

React 19, Wouter, Tailwind 4 and Vite run alongside the Express and tRPC server. The browser uses TanStack Query; public pages prefetch on the server and hydrate. The production build emits browser, SSR and Node targets; Express serves the combined app on PORT (3000 by default). Preserve Manus OAuth, Drizzle/MySQL ownership checks, Sharp and managed media storage. Use the existing analytics event table for aggregate interactions, attributing each event to the actual published Portal and Node. Keep tests for geometry and event logic in Vitest. Test writes only in an isolated database.

## Design system

WhoAreWe gives creators a navigable link in bio. The existing orbital network motif and official WhoAreWe mark anchor a precise, playful and direct interface. Deep navy frames bright Montserrat type, crisp cyan actions, violet paths and green active states. Use strong editorial headings, readable supporting text and clearly labeled icon buttons. Keep the profile and the links themselves central. Example actions: “Explore the map”, “Add a link”. The network is a real control, not a decorative backdrop: points, lines and focus travel together. Draw quiet halos and moving traces, prefer transforms, honor reduced motion. Place tools outside the interaction area where possible and use touch-sized controls. Keep non-map tasks accessible from a simple list.

## Visual assets and sharing

The network uses locally served glyphs from [Simple Icons](https://www.jsdelivr.com/package/npm/simple-icons) (CC0-1.0, [version 11.15.0 source](https://registry.npmjs.org/simple-icons/-/simple-icons-11.15.0.tgz)), indicating destination services rather than affiliations. Homepage sample profiles are illustrative, using original generated photographs, not member records. The live demo targets the admin-selected published Portal. The icon is the original WhoAreWe 512px managed asset. The share sheet uses the MIT-licensed qrcode-generator package to encode the current public URL locally; no QR service receives the user's URL.

## Account identity

Use the authenticated profile owner as the only grouping key. Sort the complete account by creation time then stable profile ID to identify the main Portal before filtering visibility. Serialize creation and publication under an account row lock. Compute public navigation from published siblings, preserving explicit map placements and labels where present. Automatic edges have stable negative target IDs distinct from positive editable Node IDs. Revalidate the source, owner, visibility and destination for analytics. No stored edge backfill, role assignment, social connection or per-profile identity override is needed.
