# 0rwx AI Labels

An Obsidian plugin that says how much of a note AI made, following [0rwx](https://0rwx.com/).

A note carries its label in an `ai` frontmatter property:

| Property | Label |
|---|---|
| `ai: 0` | Hand made |
| `ai: r` | AI inspired |
| `ai: w` | AI collaboration |
| `ai: x` | AI made |

A note without the property is unknown. The plugin never guesses a label.

## Setting the label

Open the command palette and type `ai labels`:

- **Hand made (0)**, **AI inspired (r)**, **AI collaboration (w)** and **AI made (x)** set the label. The label the note already has is not offered.
- **Remove label** removes the property.

You can also edit the `ai` property by hand.

## The watermark

A labeled note shows a faint stamp, such as `ai:x` with AI made under it, in its top right corner. A note without a label shows a fainter `ai:?`.

Settings > 0rwx AI Labels has two switches:

- **Watermark** turns the stamp on or off.
- **Unlabeled notes** turns the `ai:?` stamp on notes without a label on or off.

## Searching

The label is an ordinary property, so Obsidian's search finds it:

| Query | Finds |
|---|---|
| `[ai:x]` | Notes AI made |
| `[ai:r OR w OR x]` | Notes AI had a hand in |
| `-[ai]` | Notes without the property |
| `-[ai:x]` | Every note except those AI made |

## Development

```sh
npm install
npm run dev      # rebuild on change
npm run test     # vitest
npm run qa       # typecheck, lint, tests, format, API floor, build, audit and secret scan
make help        # every target
```

`npm install` points `core.hooksPath` at `.githooks`, so `git push` runs `npm run qa` first.

To try it, run `make install-local VAULT=/path/to/vault`, which builds the plugin and copies `main.js`, `manifest.json` and `styles.css` into the vault's `.obsidian/plugins/0rwx/`. Then turn the plugin on under Settings > Community plugins. `test-vault/` is a fixture vault with a note for each case.
