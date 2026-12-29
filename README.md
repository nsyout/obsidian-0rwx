# 0rwx AI Labels

0rwx AI Labels is an Obsidian plugin. The plugin records how much of a note AI made.

The labels come from [0rwx](https://0rwx.com/). Each note keeps its label in the `ai` property of its frontmatter. The plugin does not guess a label.

## Features

- **Four labels.** A command sets each label on the active note.
- **Plain frontmatter.** The label is an ordinary property. Search, Bases and other plugins can read the label.
- **Watermark.** Each open note shows a faint stamp of its label in the top right corner.
- **Settings.** You can hide the watermark. You can also hide the stamp on notes without a label.

## Screenshots

A note with the label AI collaboration. The stamp is in the top right corner.

![A note with the property ai set to w, and the stamp ai:w with the text AI collaboration in the top right corner](docs/screenshots/hero.png)

The commands in the command palette. The palette does not show the command for the label that the note has.

![The command palette with the text 0rwx, and the commands AI made (x), Remove label, Hand made (0), and AI inspired (r)](docs/screenshots/commands.png)

A note without a label. The stamp shows `ai:?`.

![A note without properties, and the stamp ai:? with the text No label in the top right corner](docs/screenshots/unlabeled.png)

The settings.

![The settings tab of the plugin, with the Watermark and Unlabeled notes settings on](docs/screenshots/settings.png)

## Requirements

- Obsidian 1.13.0 or later.

## Installation

### Install from the Community Plugins browser

1. In Obsidian, open **Settings → Community plugins**.
2. If Restricted mode is on, turn off Restricted mode.
3. Select **Browse**.
4. Search for **0rwx AI Labels**.
5. Install the plugin.
6. Enable the plugin.

Result: the commands in [Commands](#commands) are in the command palette.

### Install from a release

1. Download `main.js`, `manifest.json`, and `styles.css` from the [latest release](https://github.com/nsyout/obsidian-0rwx/releases/latest).
2. Copy the three files into `<vault>/.obsidian/plugins/ai-labels/`.
3. Reload Obsidian.
4. Enable **0rwx AI Labels** in **Settings → Community plugins**.

### Install from source

You must have Node 26, npm, and `make`.

1. Clone this repository.
2. Open a terminal in the repository folder.
3. Run `npm install`.
4. Run `make install-local VAULT=/path/to/vault`. Replace `/path/to/vault` with the path of your vault.
5. Reload Obsidian.
6. Enable **0rwx AI Labels** in **Settings → Community plugins**.

## Labels

| Property value | Label            | Stamp  |
| -------------- | ---------------- | ------ |
| `ai: "0"`      | Hand made        | `ai:0` |
| `ai: r`        | AI inspired      | `ai:r` |
| `ai: w`        | AI collaboration | `ai:w` |
| `ai: x`        | AI made          | `ai:x` |
| no property    | No label         | `ai:?` |

The plugin reads the property as follows:

- The property name can be in uppercase or lowercase. `AI: x` is the same as `ai: x`.
- The value can be in uppercase or lowercase. `ai: X` is the same as `ai: x`.
- `ai: 0` without quotation marks is the same as `ai: "0"`. The plugin writes the value with quotation marks. As a result, all four labels are text in Bases and in other plugins.
- A different value is not a label. The note shows `ai:?`.

## Quick start

1. Open a note.
2. Open the command palette.
3. Type `0rwx`.
4. Select **0rwx AI Labels: AI made (x)**.

Result: the frontmatter of the note contains `ai: x`. The top right corner of the note shows the stamp `ai:x` and the text `AI made`.

## Commands

Each command applies to the active note. The command palette shows each command with the prefix `0rwx AI Labels:`.

| Command              | Result                                    | Not available when             |
| -------------------- | ----------------------------------------- | ------------------------------ |
| Hand made (0)        | Sets `ai: "0"`.                           | The note has this label.       |
| AI inspired (r)      | Sets `ai: r`.                             | The note has this label.       |
| AI collaboration (w) | Sets `ai: w`.                             | The note has this label.       |
| AI made (x)          | Sets `ai: x`.                             | The note has this label.       |
| Remove label         | Removes the `ai` property from the note.  | The note does not have a label. |

No command is available when the active tab does not show a Markdown note.

When a command sets a label:

- If the note has no `ai` property, the command adds the property.
- If the property name is not lowercase, the command writes the name again as `ai`.
- If the value is not a label, the command replaces the value.

If Obsidian cannot read the frontmatter of the note, the command does not change the note. Obsidian shows this notice, with the name of the note:

```text
Could not set the AI label: the frontmatter of <note name> can't be read.
```

To correct the problem, repair the YAML in the frontmatter. Then run the command again.

## Settings

The settings are in **Settings → 0rwx AI Labels**.

| Setting         | Default | Effect when on                                             |
| --------------- | ------- | ---------------------------------------------------------- |
| Watermark       | On      | Each open note with a label shows the stamp of its label.  |
| Unlabeled notes | On      | Each open note without a label shows the stamp `ai:?`.     |

**Unlabeled notes** has an effect only when **Watermark** is on. A change to a setting applies immediately to all open notes.

## Search

The label is a property, so the search of Obsidian can find the label. The search ignores uppercase and lowercase. These queries use the property syntax from [Obsidian Help: Search](https://help.obsidian.md/plugins/search).

| Query              | Finds                                    |
| ------------------ | ---------------------------------------- |
| `[ai:x]`           | Notes with the label AI made.            |
| `[ai:r OR w OR x]` | Notes with a label of `r`, `w`, or `x`.  |
| `-[ai]`            | Notes without the `ai` property.         |
| `-[ai:x]`          | Notes that do not have the label AI made. |

## Data access

### Writes

- The plugin changes a note only when you run a command.
- The plugin changes only the `ai` property. Obsidian writes the change to the frontmatter.
- When Obsidian writes the frontmatter, Obsidian can change the format of other properties. For example, `tags: [a]` becomes a list with one item on each line.
- If the `ai` property is the only property, **Remove label** also removes the frontmatter block.
- The plugin saves its two settings in the `data.json` file in its plugin folder.

### Reads

- The plugin reads the frontmatter of open notes from the metadata cache of Obsidian.
- The plugin makes no network requests.

## Contributing

[CONTRIBUTING.md](./CONTRIBUTING.md) contains the build, test, and release procedures. [CHANGELOG.md](./CHANGELOG.md) contains the release notes.

## Disclosure

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/0rwx/AI-W-dark.svg">
  <img alt="0rwx W: AI collaboration" src="docs/0rwx/AI-W-light.svg" width="100">
</picture>

This repository has the label **W: AI collaboration** from [0rwx](https://0rwx.com/). AI had read and write access to the work. The maintainer reads the code.

Namtao Productions made the 0rwx logos and released them with the CC0 license.

## License

MIT. See [LICENSE](./LICENSE).
