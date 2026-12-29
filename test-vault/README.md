# Test vault

This folder is a vault for manual tests of the plugin in Obsidian.

The unit tests do not run in Obsidian. Use this vault to test the items that the unit tests cannot test:

- The commands in the command palette.
- The frontmatter that Obsidian writes.
- The position of the watermark.

## Install the plugin into this vault

1. In Obsidian, open this folder as a vault. Obsidian creates the `.obsidian/` folder.
2. In the repository folder, run `make install-local VAULT=test-vault`.
3. In Obsidian, open **Settings → Community plugins**.
4. If Restricted mode is on, turn off Restricted mode.
5. Enable **0rwx AI Labels**.

After each new build, do step 2 again. Then disable and enable the plugin.

## Notes

| Note                  | Content                                | Purpose                                        |
| --------------------- | -------------------------------------- | ---------------------------------------------- |
| `Hand made.md`        | `ai: 0`                                | YAML reads `0` as a number.                    |
| `AI inspired.md`      | `ai: r`                                | A label.                                       |
| `AI collaboration.md` | `ai: w` with `title` and `tags`        | The other properties must not change.          |
| `AI made.md`          | `ai: x` as the only property           | The **Remove label** command.                  |
| `Unlabeled.md`        | No frontmatter                         | The stamp `ai:?` and its setting.              |
| `Odd label.md`        | `ai: maybe`                            | A value that is not a label shows as no label. |
| `Capitals.md`         | `AI: "X"`                              | The plugin reads uppercase and writes `ai`.    |

## Checks

Do each check in editing view and in reading view.

1. Open each note. Make sure that the stamp agrees with the table in the repository `README.md`.
2. Make sure that the stamp is in the top right corner and does not cover the scroll bar.
3. Open the command palette on `AI made.md`. Make sure that **AI made (x)** is not in the list.
4. Open the command palette on `Unlabeled.md`. Make sure that **Remove label** is not in the list.
5. Run **Hand made (0)** on `Unlabeled.md`. Make sure that the frontmatter contains `ai: 0` without quotation marks.
6. Run **AI made (x)** on `AI collaboration.md`. Make sure that the values of `title` and `tags` did not change. Obsidian writes `tags` as a list with one item on each line.
7. Run **Remove label** on `AI made.md`. Make sure that Obsidian removes the frontmatter block.
8. Run **AI inspired (r)** on `Capitals.md`. Make sure that the property name is `ai`.
9. Make sure that the stamp changes immediately after each command.
10. Turn off **Unlabeled notes**. Make sure that only the `ai:?` stamps go out of view.
11. Turn off **Watermark**. Make sure that all stamps go out of view.

## Reset the notes

To discard the changes from a test, run `git checkout test-vault` in the repository folder.

## Tests with the Obsidian command line

If **Settings → General → Command line interface** is on, you can do the tests from a terminal. Run the commands from this folder, so that the commands use this vault.

```sh
obsidian open path="Unlabeled.md"
obsidian command id=ai-labels:set-0
obsidian commands filter=ai-labels
obsidian dev:screenshot path=/tmp/shot.png
```

The command identifiers are `ai-labels:set-0`, `ai-labels:set-r`, `ai-labels:set-w`, `ai-labels:set-x`, and `ai-labels:remove`.
