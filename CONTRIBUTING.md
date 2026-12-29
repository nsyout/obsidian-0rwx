# Contributing

## Documentation style

Write the documentation in simple technical English. Use the rules of ASD-STE100 Simplified Technical English as a guide:

- Write a maximum of 20 words in a sentence of a procedure.
- Write a maximum of 25 words in a sentence of a description.
- Write one instruction in each sentence. Start the instruction with the verb.
- Write the condition before the instruction: "If the check fails, correct the code."
- Use the active voice and the present tense.
- Use one word for one meaning. Do not use a different word for the same thing.
- Write commands, file names, and interface labels exactly as the system shows them.

## Development environment

You must have Node 26, npm, and `make`. CI uses Node 26.

| Command         | Function                                              |
| --------------- | ----------------------------------------------------- |
| `npm install`   | Installs the dependencies and sets the Git hook path. |
| `npm run dev`   | Builds `main.js` again after each change.             |
| `npm run build` | Does the type check, then builds `main.js`.           |
| `npm run test`  | Runs the unit tests.                                  |
| `npm run lint`  | Runs ESLint.                                          |
| `npm run qa`    | Runs all the checks. See [Checks](#checks).           |
| `make help`     | Shows all the `make` targets.                         |

`npm install` sets `core.hooksPath` to `.githooks`. As a result, `git push` runs `npm run qa` before each push.

To push without the checks, use `git push --no-verify` or `SKIP_HOOKS=1 git push`.

## Checks

`npm run qa` runs these checks in this sequence:

1. The TypeScript type check.
2. ESLint.
3. The unit tests.
4. The Prettier format check.
5. The Obsidian API floor check.
6. The production build.
7. The dependency audit of the production dependencies.
8. The `gitleaks` secret scan.

If `gitleaks` is not installed, the script shows a warning and does not do the secret scan. If a check fails, the script continues, then exits with status 1.

CI runs checks 1 through 6 on each pull request and on each push to `main`. The CI job has the name `verify`.

## Project layout

```text
src/                 TypeScript source. esbuild bundles the source into main.js.
  label.ts           The four labels. Reads and sets the ai property.
  main.ts            The plugin: commands, watermark, and settings tab.
test/                Replacements for Obsidian that the unit tests use.
test-vault/          A vault for manual tests.
.github/workflows/   CI, the weekly API floor check, and the release workflow.
scripts/             Scripts for the checks and for a release.
```

Users receive only `main.js`, `manifest.json`, and `styles.css`.

## Tests

```sh
npm run test
npm run test:coverage
```

The `obsidian` package from npm contains only types. The package has no code that a test can load.

`vitest.config.ts` replaces `obsidian` with `test/obsidian-stub.ts` during the tests. The type check continues to use the types from the `obsidian` package.

`test/fake-element.ts` replaces the HTML element that Obsidian gives to the plugin. `FakeElement` records the elements that the watermark makes.

If a test needs more of the Obsidian API, add only that part to `test/obsidian-stub.ts`.

The unit tests cannot test how Obsidian draws the settings tab or the watermark. Do a manual test for those items.

## Manual test in Obsidian

Do this procedure before each release.

1. Do the installation procedure in [test-vault/README.md](./test-vault/README.md).
2. Do each check in the Checks section of that file.

To install the build into a different vault, run `make install-local VAULT=/path/to/vault`. The command builds the plugin. Then the command copies `main.js`, `manifest.json`, and `styles.css` into `.obsidian/plugins/0rwx/` in that vault.

## Lint

`npm run lint` runs `typescript-eslint` and `eslint-plugin-obsidianmd`. `eslint-plugin-obsidianmd` contains the plugin rules from Obsidian.

`eslint.config.js` applies the Obsidian rules only to `src/`, and not to the test files. The build scripts do not run in Obsidian, so those rules do not apply to the build scripts.

`eslint.config.js` contains one exception. The `ui/sentence-case` rule accepts `AI` as an acronym.

If a rule reports a problem, correct the code. Do not change the configuration.

## Obsidian API compatibility

`minAppVersion` in `manifest.json` is the oldest version of Obsidian that can install the plugin. Two checks make sure that the code uses only the API of that version.

| Check                                 | Command                   | Method                                                             |
| ------------------------------------- | ------------------------- | ------------------------------------------------------------------ |
| `obsidianmd/no-unsupported-api` rule  | `npm run lint`            | Compares each API member with the version that introduced it.      |
| API floor check                       | `npm run check:api-floor` | Compiles `src/` with the `obsidian` types for `minAppVersion`.     |

The API floor check downloads the types from npm. If npm is not available, the check shows a warning and exits with status 0.

`.github/workflows/obsidian-watch.yml` runs the API floor check each Monday. If the check fails, the workflow opens an issue.

If a check fails, do one of these:

- Remove the use of the newer API.
- Increase `minAppVersion` in `manifest.json` and the related value in `versions.json`.

## Commit messages

Use Conventional Commits. The release scripts read the commit subjects to recommend a version change.

| Commit                                                             | Recommended change |
| ------------------------------------------------------------------ | ------------------ |
| A subject with `!:`, or a body that contains `BREAKING CHANGE`     | major              |
| A subject that starts with `feat:` or `feat(scope):`               | minor              |
| All other commits                                                  | patch              |

`make pr` uses the subject of the first commit as the title of the pull request.

## Branches and pull requests

`main` has a ruleset. The ruleset has these effects:

- A change to `main` must be a pull request.
- The `verify` check must be successful before the merge.
- A pull request does not need an approval.
- A force push to `main` is not possible.
- Deletion of `main` is not possible.

To make a change:

1. Run `git checkout -b <branch name>`.
2. Make the change and commit the change.
3. Run `make pr`.

`make pr` does these steps:

1. Stops if the branch is `main` or if there are uncommitted changes.
2. Pushes the branch.
3. If no pull request exists, opens a pull request.
4. Enables automatic merge with the squash method.
5. Shows the URL of the pull request.
6. Runs `scripts/release-notice.sh`.

GitHub deletes the branch after the merge.

## Release decision

A merge does not publish a release. A release is a different procedure.

`scripts/release-notice.sh` tells you if a release is necessary. The script compares the files that users receive: `src/` without the test files, and `styles.css`.

- If those files did not change, the script tells you that no release is necessary.
- If those files changed, the script shows the files, the recommended version, and the command to run.

On a branch, the script compares the branch with `main`. On `main`, the script compares `main` with the last tag.

The script shows colors when the output is a terminal. Set `NO_COLOR` to disable the colors. Set `FORCE_COLOR` to keep the colors in a pipe.

## First release

`package.json` contains version `0.1.0`, and no tag exists. `make release` sees this state as a release that did not complete.

1. If you want release notes that a person wrote, add a `## [0.1.0]` section to `CHANGELOG.md`. Merge the change.
2. Do the procedure in [Manual test in Obsidian](#manual-test-in-obsidian).
3. On `main`, run `npm run qa`. In this state, `make release` does not run the checks.
4. Run `make release`.
5. At the prompt `Finish releasing 0.1.0? [Y/n]:`, press Enter.

Result: the script pushes the tag `0.1.0`, and the release workflow publishes the release.

## Release procedure

Do the procedure in [Manual test in Obsidian](#manual-test-in-obsidian) first.

1. Change to `main`. Make sure that the working tree is clean and agrees with `origin/main`.
2. Run `make release`.
3. Read the recommended version change. Press Enter to accept, or type `patch`, `minor`, `major`, or a version number.
4. Answer the prompts.

To skip the question in step 3, run one of these commands:

```sh
make release-patch
make release-minor
make release-major
make release-version VERSION=0.4.2
```

To see the steps without a change to the repository, add `DRY=1`:

```sh
make release DRY=1
```

`scripts/release.sh` does these steps:

1. Stops if the branch is not `main`, if the working tree is not clean, or if `main` does not agree with `origin/main`.
2. Shows the commits and the changed files since the last tag, and recommends a version change.
3. Runs `npm run qa`. If a check fails, the script stops.
4. Shows a message if the stable version of Obsidian is newer than `minAppVersion`.
5. Changes the version in `package.json`, `package-lock.json`, `manifest.json`, and `versions.json`.
6. If the release needs release notes and `CHANGELOG.md` has no section, asks if you want to continue.
7. Asks if you did the manual test. If you answer no, the script stops.
8. Commits the four files on the branch `release/X.Y.Z`, opens a pull request, and enables automatic merge.
9. Waits for CI and for the merge.
10. Changes to `main` and gets the merged commit.
11. Makes the tag `X.Y.Z` and pushes the tag. The tag has no `v` prefix.
12. Waits for the release workflow.

If the script stops at step 6 or step 7, the script shows the command that discards the version change.

The tag starts `.github/workflows/release.yml`. The workflow does these steps:

1. Runs the type check, ESLint, the unit tests, the API floor check, and the dependency audit.
2. Builds `main.js`.
3. Stops if the version in `manifest.json` is not the same as the tag.
4. Makes build provenance attestations for `main.js`, `manifest.json`, and `styles.css`.
5. Publishes a GitHub release that contains those three files.

## If a release stops

| Symptom                                                   | Action                                                                         |
| --------------------------------------------------------- | ------------------------------------------------------------------------------ |
| CI fails on the release pull request.                     | Correct the problem on the release branch and push. After the merge, run `make release`. |
| The pull request does not merge.                          | Merge the pull request. Then run `make release`.                               |
| The pull request merged, but no tag exists.               | Run `make release`. At the prompt `Finish releasing X.Y.Z?`, press Enter.      |
| The script reports that the tag points to a different commit. | Run the `git tag -d` and `git push --delete` command that the script shows. Then run `make release`. |

When `main` contains a version that has no tag, `make release` makes only the tag. In this state, the script does not run `npm run qa`.

## Version files

Three files contain the version. The release workflow stops if `manifest.json` does not agree with the tag.

| File            | Function                                                              |
| --------------- | --------------------------------------------------------------------- |
| `package.json`  | The source of the version for `npm version`.                          |
| `manifest.json` | Obsidian reads this file to find an update.                           |
| `versions.json` | Gives the `minAppVersion` that each version of the plugin needs.      |

`version-bump.mjs` copies the version from `package.json` into the other two files.

## Release notes

Release notes in `CHANGELOG.md` are optional. `scripts/changelog.sh` tells you when a release needs them.

```sh
scripts/changelog.sh status 0.2.0      # Shows if notes are necessary and if a section exists.
scripts/changelog.sh scaffold 0.2.0    # Prints a draft section.
```

A release needs release notes in these conditions:

- The release is the first release.
- `minAppVersion` changed.
- A commit contains a breaking change.
- The version change is a major change.

`scaffold` makes the draft from the commit subjects since the last tag. If no tag exists, `scaffold` stops with an error. For the first release, write the section manually.

Use this structure for a section:

```markdown
## [0.2.0] - 2026-07-15

One sentence that tells the reader why the release is important.

### Added

- New function A.

### Fixed

- Defect B.
```

Before you run `make release`, merge the section into `main`.

## Dependency updates

Renovate opens the pull requests for dependency updates. `renovate.json` uses the shared preset `local>nsyout/renovate`.

| Update                    | Pull requests                 | Merge                               |
| ------------------------- | ----------------------------- | ----------------------------------- |
| Patch, pin, and digest    | One group each Monday         | Renovate, after CI is successful    |
| Lock file maintenance     | One each Monday               | Renovate, after CI is successful    |
| Minor                     | One group each Monday         | Manual                              |
| Major                     | One for each dependency       | Manual                              |

Dependabot alerts are on, because Renovate reads the alerts. Dependabot update pull requests are off.
