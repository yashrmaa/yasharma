# Private pages

Link-only pages that stay unreadable in this public repo. `build.mjs` encrypts the
whole page, photos included, with AES-256-GCM and writes only the ciphertext to
`static/p/<slug>/index.html`. The key travels in the link's `#k=` fragment, which
browsers never send to a server, so the page opens only for people with the full link.
The page is also `noindex`, has no links pointing to it, and is skipped by site search.

The plain source and the key live in `private/moving-sale/` (gitignored):

- `sale.json`: text, prices and status (`available`, `pending` or `sold`) for each item
- `images/`: the photos
- `secret.json`: the URL slug and key. Lose it and the next build needs `--rotate`,
  which makes a new link.

To update the moving sale, edit `sale.json`, then:

```bash
npm run build:sale
```

Commit `static/p/` and push. The link printed by the build stays the same.

- `npm run build:sale -- --preview /tmp/sale.html` also writes the plain page for a local look (don't commit it).
- `npm run build:sale -- --rotate` makes a new URL and key, which kills the old link once deployed.
