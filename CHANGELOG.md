# Changelog

This file contains release notes that a person wrote. The file is optional.

- If this file has a `## [version]` section for a release, the release uses that section as its notes.
- If this file has no section for a release, GitHub generates the notes from the commits and pull requests.

Write a section for the first release, for a major version, and for a breaking change. [CONTRIBUTING.md](./CONTRIBUTING.md#release-notes) gives the procedure.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). The version numbers follow [Semantic Versioning](https://semver.org/).

## [0.1.0] - 2026-12-29

The first release. The plugin records how much of a note AI made, with the labels from [0rwx](https://0rwx.com/).

### Added

- The `ai` property in the frontmatter of a note keeps the label: `0`, `r`, `w`, or `x`.
- Four commands set the label of the active note: Hand made (0), AI inspired (r), AI collaboration (w), and AI made (x).
- The Remove label command removes the label from the active note.
- Each open note shows a faint stamp of its label in the top right corner.
- A note without a label shows the stamp `ai:?`.
- The Watermark setting shows or hides all stamps.
- The Unlabeled notes setting shows or hides the stamp on notes without a label.
