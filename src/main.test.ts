import { beforeEach, describe, expect, it } from "vitest";
import type { PluginSettingTab } from "obsidian";
import { FakeElement } from "../test/fake-element";
import {
  MarkdownView,
  noticeMessages,
  resetNoticeMessages,
  type StubCommand,
} from "../test/obsidian-stub";
import AILabelPlugin from "./main";

type Frontmatter = Record<string, unknown>;

interface Note {
  path: string;
  basename: string;
  extension: string;
}

const note = (basename: string, extension = "md"): Note => ({
  path: `${basename}.${extension}`,
  basename,
  extension,
});

/** A tab that is not a note, such as the graph. */
class OtherView {
  readonly contentEl = new FakeElement("div");
  constructor(public file: unknown = null) {}
}

interface EventRef {
  event: string;
}

/** A vault of notes and their frontmatter, with the tabs that show them. */
function createVault(frontmatter: Record<string, Frontmatter | undefined> = {}) {
  const views: (MarkdownView | OtherView)[] = [];
  const handlers = new Map<string, (...args: unknown[]) => void>();
  const refs: EventRef[] = [];
  let whenReady: (() => void) | null = null;
  const on = (event: string, handler: (...args: unknown[]) => void): EventRef => {
    handlers.set(event, handler);
    const ref = { event };
    refs.push(ref);
    return ref;
  };
  const vault = {
    frontmatter,
    /** Every listener the plugin attached, registered with Obsidian or not. */
    refs,
    /** The tab with the focus, `null` when it is a sidebar or an empty tab. */
    active: null as MarkdownView | OtherView | null,
    /** Paths whose frontmatter can't be parsed, as a note with broken YAML. */
    broken: new Set<string>(),
    /** Opens a note in a new tab and gives it the focus. */
    open(file: Note | null): MarkdownView {
      const view = new MarkdownView(file);
      views.push(view);
      vault.active = view;
      return view;
    },
    /** Opens a tab that is not a note and gives it the focus. */
    openOther(file: Note | null = null): OtherView {
      const view = new OtherView(file);
      views.push(view);
      vault.active = view;
      return view;
    },
    fire(event: string, ...args: unknown[]): void {
      handlers.get(event)?.(...args);
    },
    /** Obsidian finishes its layout, which runs what waited on onLayoutReady. */
    ready(): void {
      whenReady?.();
    },
    app: {
      workspace: {
        // As Obsidian: the last note that was active when the active tab has no file.
        getActiveFile: () => views.filter((view) => view.file).pop()?.file ?? null,
        getActiveViewOfType: (type: typeof MarkdownView) =>
          vault.active instanceof type ? vault.active : null,
        // A tab that has not loaded yet is listed as markdown but its view is not a MarkdownView.
        getLeavesOfType: () => views.map((view) => ({ view })),
        on,
        onLayoutReady: (handler: () => void) => {
          whenReady = handler;
        },
      },
      metadataCache: {
        getFileCache: (file: Note) => ({ frontmatter: frontmatter[file.path] }),
        on,
      },
      fileManager: {
        processFrontMatter: (file: Note, change: (frontmatter: Frontmatter) => void) => {
          if (vault.broken.has(file.path)) return Promise.reject(new Error("bad YAML"));
          const next = { ...frontmatter[file.path] };
          change(next);
          frontmatter[file.path] = next;
          vault.fire("changed", file);
          return Promise.resolve();
        },
      },
    },
  };
  return vault;
}

type Vault = ReturnType<typeof createVault>;

/** Loads the plugin with `saved` as its data file, and lets Obsidian finish its layout. */
async function load(vault: Vault, saved: unknown = null) {
  const plugin = new AILabelPlugin(vault.app as never, {} as never);
  (plugin as unknown as { savedData: unknown }).savedData = saved;
  await plugin.onload();
  vault.ready();
  return plugin;
}

const commands = (plugin: AILabelPlugin) =>
  (plugin as unknown as { commands: StubCommand[] }).commands;

/** The ids of the commands the palette would offer now. */
const offered = (plugin: AILabelPlugin) =>
  commands(plugin)
    .filter((command) => command.checkCallback?.(true))
    .map((command) => command.id);

/** Commands fire and forget, so let the async chain settle. */
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

async function run(plugin: AILabelPlugin, id: string) {
  commands(plugin)
    .find((command) => command.id === id)
    ?.checkCallback?.(false);
  await flush();
}

/** The stamp in a tab: its two lines of text and whether it is the fainter one. */
function stamp(view: MarkdownView | OtherView) {
  const [mark] = view.contentEl.children;
  if (!mark) return null;
  return { lines: mark.texts(), isUnlabeled: mark.classes.has("is-unlabeled") };
}

beforeEach(() => {
  resetNoticeMessages();
});

describe("commands", () => {
  it("names each label with its character", async () => {
    const plugin = await load(createVault());
    expect(commands(plugin).map((command) => [command.id, command.name])).toEqual([
      ["set-0", "Hand made (0)"],
      ["set-r", "AI inspired (r)"],
      ["set-w", "AI collaboration (w)"],
      ["set-x", "AI made (x)"],
      ["remove", "Remove label"],
    ]);
  });

  it("offers every label but not Remove on an unlabeled note", async () => {
    const vault = createVault();
    vault.open(note("Plums"));
    expect(offered(await load(vault))).toEqual(["set-0", "set-r", "set-w", "set-x"]);
  });

  it("leaves out the label the note already has", async () => {
    const vault = createVault({ "Plums.md": { ai: "x" } });
    vault.open(note("Plums"));
    expect(offered(await load(vault))).toEqual(["set-0", "set-r", "set-w", "remove"]);
  });

  it("offers nothing when no tab is open", async () => {
    expect(offered(await load(createVault()))).toEqual([]);
  });

  it("offers nothing when the focus leaves the note for a tab that is not a note", async () => {
    const vault = createVault({ "Plums.md": { ai: "r" } });
    vault.open(note("Plums"));
    const plugin = await load(vault);
    expect(offered(plugin)).not.toEqual([]);

    // Obsidian still reports Plums as the active file here.
    vault.openOther();
    expect(offered(plugin)).toEqual([]);

    vault.active = null;
    expect(offered(plugin)).toEqual([]);
  });

  it("offers nothing in a tab that shows a file that is not a note", async () => {
    const vault = createVault();
    vault.openOther(note("Plums", "png"));
    expect(offered(await load(vault))).toEqual([]);
  });

  it("does not change the last note from a tab that is not a note", async () => {
    const vault = createVault({ "Plums.md": { ai: "r" } });
    vault.open(note("Plums"));
    const plugin = await load(vault);
    vault.openOther();

    await run(plugin, "set-x");
    await run(plugin, "remove");
    expect(vault.frontmatter["Plums.md"]).toEqual({ ai: "r" });
  });

  it("sets the label in the note's frontmatter", async () => {
    const vault = createVault({ "Plums.md": { title: "Plums" } });
    vault.open(note("Plums"));
    const plugin = await load(vault);

    await run(plugin, "set-w");
    expect(vault.frontmatter["Plums.md"]).toEqual({ title: "Plums", ai: "w" });

    await run(plugin, "set-0");
    expect(vault.frontmatter["Plums.md"]).toEqual({ title: "Plums", ai: "0" });
  });

  it("sets the label of the note with the focus when several are open", async () => {
    const vault = createVault();
    const plums = vault.open(note("Plums"));
    vault.open(note("Pears"));
    const plugin = await load(vault);

    vault.active = plums;
    await run(plugin, "set-x");
    expect(vault.frontmatter["Plums.md"]).toEqual({ ai: "x" });
    expect(vault.frontmatter["Pears.md"]).toBeUndefined();
  });

  it("removes the label", async () => {
    const vault = createVault({ "Plums.md": { title: "Plums", ai: "r" } });
    vault.open(note("Plums"));

    await run(await load(vault), "remove");
    expect(vault.frontmatter["Plums.md"]).toEqual({ title: "Plums" });
  });

  it("says so when the frontmatter can't be read", async () => {
    const vault = createVault();
    vault.open(note("Plums"));
    vault.broken.add("Plums.md");

    await run(await load(vault), "set-x");
    expect(vault.frontmatter["Plums.md"]).toBeUndefined();
    expect(noticeMessages).toEqual([
      "Could not set the AI label: the frontmatter of Plums can't be read.",
    ]);
  });
});

describe("watermark", () => {
  it("stamps a labeled note with its label and title", async () => {
    const vault = createVault({ "Plums.md": { ai: "x" } });
    const tab = vault.open(note("Plums"));
    await load(vault);
    expect(stamp(tab)).toEqual({ lines: ["ai:x", "AI made"], isUnlabeled: false });
  });

  it("stamps an unlabeled note with a fainter ai:?", async () => {
    const vault = createVault();
    const tab = vault.open(note("Plums"));
    await load(vault);
    expect(stamp(tab)).toEqual({ lines: ["ai:?", "No label"], isUnlabeled: true });
  });

  it("treats a label it doesn't know as no label", async () => {
    const vault = createVault({ "Plums.md": { ai: "maybe" } });
    const tab = vault.open(note("Plums"));
    await load(vault);
    expect(stamp(tab)).toEqual({ lines: ["ai:?", "No label"], isUnlabeled: true });
  });

  it("leaves out the ai:? stamp when unlabeled notes are off", async () => {
    const vault = createVault({ "Made.md": { ai: "x" } });
    const unlabeled = vault.open(note("Plums"));
    const labeled = vault.open(note("Made"));
    await load(vault, { showUnlabeled: false });
    expect(stamp(unlabeled)).toBeNull();
    expect(stamp(labeled)).toEqual({ lines: ["ai:x", "AI made"], isUnlabeled: false });
  });

  it("stamps nothing when the watermark is off", async () => {
    const vault = createVault({ "Made.md": { ai: "x" } });
    const unlabeled = vault.open(note("Plums"));
    const labeled = vault.open(note("Made"));
    await load(vault, { showWatermark: false });
    expect(stamp(unlabeled)).toBeNull();
    expect(stamp(labeled)).toBeNull();
  });

  it("stamps nothing in a tab without a note", async () => {
    const vault = createVault();
    const tab = vault.open(null);
    await load(vault);
    expect(stamp(tab)).toBeNull();
  });

  it("stamps nothing in a tab that is not a note", async () => {
    const vault = createVault({ "Plums.md": { ai: "x" } });
    const tab = vault.openOther(note("Plums"));
    await load(vault);
    expect(stamp(tab)).toBeNull();
  });

  it("waits for Obsidian to finish its layout before the first stamp", async () => {
    const vault = createVault({ "Plums.md": { ai: "x" } });
    const tab = vault.open(note("Plums"));
    const plugin = new AILabelPlugin(vault.app as never, {} as never);
    await plugin.onload();
    expect(stamp(tab)).toBeNull();

    vault.ready();
    expect(stamp(tab)).toEqual({ lines: ["ai:x", "AI made"], isUnlabeled: false });
  });

  it("changes the one stamp in place when the label changes", async () => {
    const vault = createVault();
    const tab = vault.open(note("Plums"));
    const plugin = await load(vault);

    await run(plugin, "set-r");
    expect(tab.contentEl.children).toHaveLength(1);
    expect(stamp(tab)).toEqual({ lines: ["ai:r", "AI inspired"], isUnlabeled: false });

    await run(plugin, "remove");
    expect(tab.contentEl.children).toHaveLength(1);
    expect(stamp(tab)).toEqual({ lines: ["ai:?", "No label"], isUnlabeled: true });
  });

  it("stamps a tab opened after the plugin loaded, on file-open", async () => {
    const vault = createVault({ "Plums.md": { ai: "0" } });
    await load(vault);
    const tab = vault.open(note("Plums"));
    expect(stamp(tab)).toBeNull();

    vault.fire("file-open");
    expect(stamp(tab)).toEqual({ lines: ["ai:0", "Hand made"], isUnlabeled: false });
  });

  it("stamps a tab opened after the plugin loaded, on layout-change", async () => {
    const vault = createVault({ "Plums.md": { ai: "0" } });
    await load(vault);
    const tab = vault.open(note("Plums"));

    vault.fire("layout-change");
    expect(stamp(tab)).toEqual({ lines: ["ai:0", "Hand made"], isUnlabeled: false });
  });

  it("follows a tab that changes to another note", async () => {
    const vault = createVault({ "Plums.md": { ai: "x" }, "Pears.md": { ai: "0" } });
    const tab = vault.open(note("Plums"));
    await load(vault);

    tab.file = note("Pears");
    vault.fire("file-open");
    expect(tab.contentEl.children).toHaveLength(1);
    expect(stamp(tab)).toEqual({ lines: ["ai:0", "Hand made"], isUnlabeled: false });

    tab.file = note("Unlabeled");
    vault.fire("file-open");
    expect(stamp(tab)).toEqual({ lines: ["ai:?", "No label"], isUnlabeled: true });
  });

  it("refreshes only the tabs that show the note whose metadata changed", async () => {
    const vault = createVault({ "Plums.md": { ai: "x" }, "Pears.md": { ai: "x" } });
    const plums = vault.open(note("Plums"));
    const plumsAgain = vault.open(note("Plums"));
    const pears = vault.open(note("Pears"));
    await load(vault);

    // Both notes change on disk, but the cache has only reported Plums.
    vault.frontmatter["Plums.md"] = { ai: "r" };
    vault.frontmatter["Pears.md"] = { ai: "r" };
    vault.fire("changed", note("Plums"));

    expect(stamp(plums)?.lines).toEqual(["ai:r", "AI inspired"]);
    expect(stamp(plumsAgain)?.lines).toEqual(["ai:r", "AI inspired"]);
    expect(stamp(pears)?.lines).toEqual(["ai:x", "AI made"]);
  });

  it("leaves a stamp as it is when its label did not change", async () => {
    const vault = createVault({ "Plums.md": { ai: "x" } });
    const tab = vault.open(note("Plums"));
    await load(vault);
    const [mark] = tab.contentEl.children;
    const [code] = mark?.children ?? [];

    vault.frontmatter["Plums.md"] = { ai: "x", title: "Plums" };
    vault.fire("changed", note("Plums"));
    vault.fire("layout-change");
    vault.fire("file-open");

    expect(code).toBeDefined();
    expect(tab.contentEl.children[0]).toBe(mark);
    expect(mark?.children[0]).toBe(code);
  });

  it("puts the stamp back when something empties the pane", async () => {
    const vault = createVault({ "Plums.md": { ai: "x" } });
    const tab = vault.open(note("Plums"));
    await load(vault);

    tab.contentEl.empty();
    vault.fire("layout-change");
    expect(tab.contentEl.children).toHaveLength(1);
    expect(stamp(tab)).toEqual({ lines: ["ai:x", "AI made"], isUnlabeled: false });
  });

  it("marks the pane only while it holds a stamp", async () => {
    const vault = createVault();
    const tab = vault.open(note("Plums"));
    const plugin = await load(vault);
    expect(tab.contentEl.classes.has("ai-label-host")).toBe(true);

    plugin.onunload();
    expect(tab.contentEl.classes.has("ai-label-host")).toBe(false);
  });

  it("is hidden from screen readers", async () => {
    const vault = createVault();
    const tab = vault.open(note("Plums"));
    await load(vault);
    expect(tab.contentEl.children[0]?.attributes.get("aria-hidden")).toBe("true");
  });

  it("removes every stamp when the plugin unloads", async () => {
    const vault = createVault({ "Made.md": { ai: "x" } });
    const unlabeled = vault.open(note("Plums"));
    const labeled = vault.open(note("Made"));
    const plugin = await load(vault);

    plugin.onunload();
    expect(stamp(unlabeled)).toBeNull();
    expect(stamp(labeled)).toBeNull();
  });

  it("registers every listener with Obsidian, which detaches them on unload", async () => {
    const vault = createVault();
    const plugin = await load(vault);
    const registered = (plugin as unknown as { registeredEvents: unknown[] }).registeredEvents;

    expect(vault.refs.map((ref) => ref.event).sort()).toEqual([
      "changed",
      "file-open",
      "layout-change",
    ]);
    expect(registered).toHaveLength(vault.refs.length);
    for (const ref of vault.refs) expect(registered).toContain(ref);
  });
});

describe("settings", () => {
  async function openSettings(vault: Vault, saved: unknown = null) {
    const plugin = await load(vault, saved);
    const [tab] = (plugin as unknown as { settingTabs: PluginSettingTab[] }).settingTabs;
    if (!tab) throw new Error("no settings tab");
    return { plugin, tab };
  }

  const savedData = (plugin: AILabelPlugin) =>
    (plugin as unknown as { savedData: unknown }).savedData;

  it("defines a toggle for every stored setting", async () => {
    const { plugin, tab } = await openSettings(createVault());
    const controls = tab
      .getSettingDefinitions()
      .map((item) =>
        "control" in item && item.control ? [item.name, item.control.type, item.control.key] : [],
      );
    expect(controls).toEqual([
      ["Watermark", "toggle", "showWatermark"],
      ["Unlabeled notes", "toggle", "showUnlabeled"],
    ]);
    expect(controls.map(([, , key]) => key)).toEqual(Object.keys(plugin.settings));
  });

  it("shows both stamps by default", async () => {
    const { plugin, tab } = await openSettings(createVault());
    expect(plugin.settings).toEqual({ showWatermark: true, showUnlabeled: true });
    expect(tab.getControlValue("showWatermark")).toBe(true);
    expect(tab.getControlValue("showUnlabeled")).toBe(true);
  });

  it("keeps a saved setting and defaults the rest", async () => {
    const plugin = await load(createVault(), { showUnlabeled: false });
    expect(plugin.settings).toEqual({ showWatermark: true, showUnlabeled: false });
  });

  it("uses the default for a saved setting that is not a switch", async () => {
    const defaults = { showWatermark: true, showUnlabeled: true };
    for (const saved of [{ showWatermark: "false", showUnlabeled: 0 }, "broken", 7, []]) {
      expect((await load(createVault(), saved)).settings).toEqual(defaults);
    }
    const plugin = await load(createVault(), { showWatermark: false, extra: true });
    expect(plugin.settings).toEqual({ showWatermark: false, showUnlabeled: true });
  });

  it("turning Unlabeled notes off removes the ai:? stamp at once and saves", async () => {
    const vault = createVault({ "Made.md": { ai: "x" } });
    const unlabeled = vault.open(note("Plums"));
    const labeled = vault.open(note("Made"));
    const { plugin, tab } = await openSettings(vault);

    await tab.setControlValue("showUnlabeled", false);
    expect(stamp(unlabeled)).toBeNull();
    expect(stamp(labeled)).not.toBeNull();
    expect(savedData(plugin)).toEqual({ showWatermark: true, showUnlabeled: false });

    await tab.setControlValue("showUnlabeled", true);
    expect(stamp(unlabeled)).toEqual({ lines: ["ai:?", "No label"], isUnlabeled: true });
  });

  it("turning Watermark off removes every stamp at once and saves", async () => {
    const vault = createVault({ "Made.md": { ai: "x" } });
    const unlabeled = vault.open(note("Plums"));
    const labeled = vault.open(note("Made"));
    const { plugin, tab } = await openSettings(vault);

    await tab.setControlValue("showWatermark", false);
    expect(stamp(unlabeled)).toBeNull();
    expect(stamp(labeled)).toBeNull();
    expect(savedData(plugin)).toEqual({ showWatermark: false, showUnlabeled: true });
  });

  it("ignores a key or value it doesn't know", async () => {
    const { plugin, tab } = await openSettings(createVault());

    await tab.setControlValue("somethingElse", false);
    await tab.setControlValue("toString", false);
    await tab.setControlValue("showWatermark", "no");
    expect(tab.getControlValue("somethingElse")).toBeUndefined();
    expect(tab.getControlValue("toString")).toBeUndefined();
    expect(plugin.settings).toEqual({ showWatermark: true, showUnlabeled: true });
    expect(savedData(plugin)).toBeNull();
  });
});
