# Test vault

Fixture vault for checking the plugin inside Obsidian, which unit tests cannot
reach: the commands in the palette, the frontmatter Obsidian writes, and where
the watermark sits.

    make install-local VAULT=test-vault

Open this folder as a vault and turn the plugin on under Settings > Community
plugins. Reset the notes with `git checkout test-vault` after a run.

| Note                  | Exercises                                                  |
| --------------------- | ---------------------------------------------------------- |
| `Hand made.md`        | `ai: 0`, which YAML reads as a number                       |
| `AI inspired.md`      | `ai: r`                                                     |
| `AI collaboration.md` | `ai: w` among other properties, which must stay as they are |
| `AI made.md`          | `ai: x` as the only property, for Remove label              |
| `Unlabeled.md`        | no frontmatter: the `ai:?` stamp and its setting            |
| `Odd label.md`        | an unknown value, which counts as no label                  |
| `Capitals.md`         | `AI: "X"`, read in any case and rewritten as `ai`           |

## What to check

- The palette offers every label except the note's own, and Remove label only on
  a labeled note.
- Setting a label on `Unlabeled.md` adds frontmatter; `ai: 0` is written without
  quotes.
- Remove label on `AI made.md`: whether Obsidian drops the empty frontmatter
  block.
- The stamp sits in the pane's top right corner, clear of the scrollbar, in
  editing and reading view, and changes as soon as the label does.
- Both settings take effect without reopening the note.
