// Runtime stand-in for the `obsidian` module.
//
// The published package is types only: its `main` is an empty string and it
// ships nothing but .d.ts files. Anything that imports obsidian for values
// rather than types therefore cannot be loaded outside Obsidian itself, which
// is why vitest.config.ts aliases the module here. Type resolution is
// untouched, so tsc still checks src/ against the real typings.
//
// Only the surface src/main.ts actually touches at runtime is stubbed.

import { FakeElement } from "./fake-element";

export const noticeMessages: string[] = [];

export function resetNoticeMessages(): void {
  noticeMessages.length = 0;
}

export class Notice {
  constructor(message: string) {
    noticeMessages.push(message);
  }
}

/** A note's tab. Tests build one per open note and hand it to the fake workspace. */
export class MarkdownView {
  readonly contentEl = new FakeElement("div");

  constructor(public file: unknown) {}
}

export class PluginSettingTab {
  constructor(
    readonly app: unknown,
    plugin: unknown,
  ) {
    void plugin;
  }
}

export interface StubCommand {
  id: string;
  name: string;
  checkCallback?: (checking: boolean) => boolean;
}

export class Plugin {
  readonly commands: StubCommand[] = [];
  readonly settingTabs: unknown[] = [];
  /** What the plugin handed to registerEvent, which Obsidian detaches on unload. */
  readonly registeredEvents: unknown[] = [];
  savedData: unknown = null;

  constructor(
    readonly app: never,
    readonly manifest: unknown = {},
  ) {}

  addCommand(command: StubCommand): StubCommand {
    this.commands.push(command);
    return command;
  }

  addSettingTab(tab: unknown): void {
    this.settingTabs.push(tab);
  }

  registerEvent(ref: unknown): void {
    this.registeredEvents.push(ref);
  }

  loadData(): Promise<unknown> {
    return Promise.resolve(this.savedData);
  }

  saveData(data: unknown): Promise<void> {
    this.savedData = JSON.parse(JSON.stringify(data)) as unknown;
    return Promise.resolve();
  }
}
