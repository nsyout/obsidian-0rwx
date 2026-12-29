import { beforeEach, describe, expect, it } from "vitest";
import type { FakeElement } from "../test/fake-element";
import type { PluginSettingTab } from "obsidian";
import {
  MarkdownView,
  noticeMessages,
  resetNoticeMessages,
  type StubCommand,
} from "../test/obsidian-stub";
import AILabelPlugin, { type AILabelSettings } from "./main";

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

/** A vault of notes and their frontmatter, with the tabs that show them. */
function createVault(frontmatter: Record<string, Frontmatter | undefined> = {}) {
  const views: MarkdownView[] = [];
  const handlers = new Map<string, () => void>();
  const vault = {
    frontmatter,
    views,
    active: null as Note | null,
    /** Paths whose frontmatter can't be parsed, as a note with broken YAML. */
    broken: new Set<string>(),
    open(file: Note | null): FakeElement {
      const view = new MarkdownView(file);
      views.push(view);
      vault.active = file;
      return view.contentEl;
    },
    fire(event: string): void {
      handlers.get(event)?.();
    },
    app: {
      workspace: {
        getActiveFile: () => vault.active,
        getLeavesOfType: () => views.map((view) => ({ view })),
        on: (event: string, handler: () => void) => handlers.set(event, handler),
        onLayoutReady: (handler: () => void) => handler(),
      },
      metadataCache: {
        getFileCache: (file: Note) => ({ frontmatter: frontmatter[file.path] }),
        on: (event: string, handler: () => void) => handlers.set(event, handler),
      },
      fileManager: {
        processFrontMatter: (file: Note, change: (frontmatter: Frontmatter) => void) => {
          if (vault.broken.has(file.path)) return Promise.reject(new Error("bad YAML"));
          const next = { ...frontmatter[file.path] };
          change(next);
          frontmatter[file.path] = next;
          vault.fire("changed");
          return Promise.resolve();
        },
      },
    },
  };
  return vault;
}

async function load(vault: ReturnType<typeof createVault>, saved?: Partial<AILabelSettings>) {
  const plugin = new AILabelPlugin(vault.app as never, {} as never);
  (plugin as unknown as { savedData: unknown }).savedData = saved ?? null;
  await plugin.onload();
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
function stamp(content: FakeElement) {
  const [mark] = content.children;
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

  it("offers nothing when the active tab is not a note", async () => {
    const vault = createVault();
    const plugin = await load(vault);
    expect(offered(plugin)).toEqual([]);
    vault.active = note("Plums", "png");
    expect(offered(plugin)).toEqual([]);
  });

  it("sets the label in the note's frontmatter", async () => {
    const vault = createVault({ "Plums.md": { title: "Plums" } });
    vault.open(note("Plums"));
    const plugin = await load(vault);

    await run(plugin, "set-w");
    expect(vault.frontmatter["Plums.md"]).toEqual({ title: "Plums", ai: "w" });

    await run(plugin, "set-0");
    expect(vault.frontmatter["Plums.md"]).toEqual({ title: "Plums", ai: 0 });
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
    const content = vault.open(note("Plums"));
    await load(vault);
    expect(stamp(content)).toEqual({ lines: ["ai:x", "AI made"], isUnlabeled: false });
  });

  it("stamps an unlabeled note with a fainter ai:?", async () => {
    const vault = createVault();
    const content = vault.open(note("Plums"));
    await load(vault);
    expect(stamp(content)).toEqual({ lines: ["ai:?", "No label"], isUnlabeled: true });
  });

  it("treats a label it doesn't know as no label", async () => {
    const vault = createVault({ "Plums.md": { ai: "maybe" } });
    const content = vault.open(note("Plums"));
    await load(vault);
    expect(stamp(content)).toEqual({ lines: ["ai:?", "No label"], isUnlabeled: true });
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
    const content = vault.open(null);
    await load(vault);
    expect(stamp(content)).toBeNull();
  });

  it("changes the one stamp in place when the label changes", async () => {
    const vault = createVault();
    const content = vault.open(note("Plums"));
    const plugin = await load(vault);

    await run(plugin, "set-r");
    expect(content.children).toHaveLength(1);
    expect(stamp(content)).toEqual({ lines: ["ai:r", "AI inspired"], isUnlabeled: false });

    await run(plugin, "remove");
    expect(content.children).toHaveLength(1);
    expect(stamp(content)).toEqual({ lines: ["ai:?", "No label"], isUnlabeled: true });
  });

  it("stamps a tab opened after the plugin loaded", async () => {
    const vault = createVault({ "Plums.md": { ai: "0" } });
    await load(vault);
    const content = vault.open(note("Plums"));
    expect(stamp(content)).toBeNull();

    vault.fire("file-open");
    expect(stamp(content)).toEqual({ lines: ["ai:0", "Hand made"], isUnlabeled: false });
  });

  it("marks the pane only while it holds a stamp", async () => {
    const vault = createVault();
    const content = vault.open(note("Plums"));
    const plugin = await load(vault);
    expect(content.classes.has("ai-label-host")).toBe(true);

    plugin.onunload();
    expect(content.classes.has("ai-label-host")).toBe(false);
  });

  it("is hidden from screen readers", async () => {
    const vault = createVault();
    const content = vault.open(note("Plums"));
    await load(vault);
    expect(content.children[0]?.attributes.get("aria-hidden")).toBe("true");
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
});

describe("settings", () => {
  async function openSettings(vault: ReturnType<typeof createVault>) {
    const plugin = await load(vault);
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
    await tab.setControlValue("showWatermark", "no");
    expect(tab.getControlValue("somethingElse")).toBeUndefined();
    expect(plugin.settings).toEqual({ showWatermark: true, showUnlabeled: true });
    expect(savedData(plugin)).toBeNull();
  });
});
