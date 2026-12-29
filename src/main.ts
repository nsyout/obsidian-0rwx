import {
  type App,
  MarkdownView,
  Notice,
  Plugin,
  PluginSettingTab,
  type SettingDefinitionItem,
  type TFile,
} from "obsidian";
import { type AILabel, LABELS, TITLES, labelIn, setLabel } from "./label";

export interface AILabelSettings {
  /** Whether notes show the stamp of their label. */
  showWatermark: boolean;
  /** Whether a note without a label shows a fainter `ai:?` stamp. */
  showUnlabeled: boolean;
}

export const DEFAULT_SETTINGS: AILabelSettings = {
  showWatermark: true,
  showUnlabeled: true,
};

const SETTING_KEYS = Object.keys(DEFAULT_SETTINGS) as (keyof AILabelSettings)[];

const WATERMARK_CLASS = "ai-label-watermark";
/** On the pane a stamp sits in, so the stamp is placed against the pane. */
const HOST_CLASS = "ai-label-host";

/** A pane's stamp and the label it shows, `null` for `ai:?`. */
interface Watermark {
  stamp: HTMLElement;
  label: AILabel | null;
}

export default class AILabelPlugin extends Plugin {
  settings: AILabelSettings = DEFAULT_SETTINGS;
  /** Each open note's stamp, kept so it is changed in place and removed on unload. */
  private readonly watermarks = new WeakMap<MarkdownView, Watermark>();

  async onload(): Promise<void> {
    this.settings = settingsFrom(await this.loadData());

    for (const label of LABELS) {
      this.addCommand({
        id: `set-${label}`,
        name: `${TITLES[label]} (${label})`,
        // Not offered for the label the note already has.
        checkCallback: (checking) => {
          const file = this.activeNote();
          if (!file || this.labelOf(file) === label) return false;
          if (!checking) void this.setLabel(file, label);
          return true;
        },
      });
    }
    this.addCommand({
      id: "remove",
      name: "Remove label",
      checkCallback: (checking) => {
        const file = this.activeNote();
        if (!file || this.labelOf(file) === null) return false;
        if (!checking) void this.setLabel(file, null);
        return true;
      },
    });

    this.addSettingTab(new AILabelSettingTab(this.app, this));

    // A stamp changes when a pane shows another note, or when its note's label changes. The
    // cache reports every note in the vault, during a sync hundreds at a time, so that event
    // refreshes only the panes that show the note it names.
    this.registerEvent(this.app.workspace.on("layout-change", () => this.refreshWatermarks()));
    this.registerEvent(this.app.workspace.on("file-open", () => this.refreshWatermarks()));
    this.registerEvent(
      this.app.metadataCache.on("changed", (file) => this.refreshWatermarks(file)),
    );
    this.app.workspace.onLayoutReady(() => this.refreshWatermarks());
  }

  onunload(): void {
    for (const view of this.markdownViews()) this.removeWatermark(view);
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
    this.refreshWatermarks();
  }

  /**
   * The note in the active tab, `null` when the tab shows anything else. Not
   * `workspace.getActiveFile()`, which gives the last note that was active when the active tab
   * has no file: a command would then change a note that is not on screen.
   */
  private activeNote(): TFile | null {
    return this.app.workspace.getActiveViewOfType(MarkdownView)?.file ?? null;
  }

  private labelOf(file: TFile): AILabel | null {
    return labelIn(this.app.metadataCache.getFileCache(file)?.frontmatter);
  }

  /** Sets the note's AI label, or removes it for `null`. */
  private async setLabel(file: TFile, label: AILabel | null): Promise<void> {
    try {
      await this.app.fileManager.processFrontMatter(file, (frontmatter: Record<string, unknown>) =>
        setLabel(frontmatter, label),
      );
    } catch {
      new Notice(`Could not set the AI label: the frontmatter of ${file.basename} can't be read.`);
    }
  }

  private markdownViews(): MarkdownView[] {
    return this.app.workspace
      .getLeavesOfType("markdown")
      .map((leaf) => leaf.view)
      .filter((view): view is MarkdownView => view instanceof MarkdownView);
  }

  /** Refreshes the stamp of every pane, or of only the panes that show `file`. */
  private refreshWatermarks(file?: TFile): void {
    for (const view of this.markdownViews()) {
      if (file && view.file?.path !== file.path) continue;
      this.refreshWatermark(view);
    }
  }

  /**
   * A faint stamp of the note's AI label in the pane's top corner, so a reader notices it without
   * it getting in the way. A note without a label gets a fainter `ai:?`, unless Settings turns
   * that off.
   */
  private refreshWatermark(view: MarkdownView): void {
    const label = view.file ? this.labelOf(view.file) : null;
    const isShown =
      this.settings.showWatermark &&
      view.file !== null &&
      (label !== null || this.settings.showUnlabeled);
    if (!isShown) {
      this.removeWatermark(view);
      return;
    }

    const existing = this.watermarks.get(view);
    // Something else can empty the pane, which takes the stamp out of it.
    const isInPane = existing?.stamp.isConnected === true;
    if (existing && isInPane && existing.label === label) return;

    const stamp =
      (isInPane ? existing?.stamp : undefined) ??
      view.contentEl.createDiv({ cls: WATERMARK_CLASS });
    this.watermarks.set(view, { stamp, label });
    view.contentEl.toggleClass(HOST_CLASS, true);
    stamp.setAttribute("aria-hidden", "true");
    stamp.toggleClass("is-unlabeled", label === null);
    stamp.empty();
    stamp.createDiv({ cls: `${WATERMARK_CLASS}-code`, text: `ai:${label ?? "?"}` });
    stamp.createDiv({
      cls: `${WATERMARK_CLASS}-title`,
      text: label ? TITLES[label] : "No label",
    });
  }

  private removeWatermark(view: MarkdownView): void {
    this.watermarks.get(view)?.stamp.remove();
    this.watermarks.delete(view);
    view.contentEl.toggleClass(HOST_CLASS, false);
  }
}

class AILabelSettingTab extends PluginSettingTab {
  private readonly plugin: AILabelPlugin;

  constructor(app: App, plugin: AILabelPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  getSettingDefinitions(): SettingDefinitionItem<keyof AILabelSettings>[] {
    return [
      {
        name: "Watermark",
        desc: "Show a faint stamp of each note's AI label in its top right corner.",
        control: { type: "toggle", key: "showWatermark" },
      },
      {
        name: "Unlabeled notes",
        desc: "Show a fainter stamp on notes without a label. Needs the watermark on.",
        control: { type: "toggle", key: "showUnlabeled" },
      },
    ];
  }

  // Settings live on the plugin and persist through saveSettings(), not in the
  // vault config the base implementation reads, so both halves are overridden.
  getControlValue(key: string): unknown {
    return isSettingKey(key) ? this.plugin.settings[key] : undefined;
  }

  async setControlValue(key: string, value: unknown): Promise<void> {
    // Every control above is a toggle, so anything else means a definition and
    // this method have drifted apart. Drop it rather than coercing it.
    if (!isSettingKey(key) || typeof value !== "boolean") return;
    this.plugin.settings[key] = value;
    await this.plugin.saveSettings();
  }
}

function isSettingKey(key: string): key is keyof AILabelSettings {
  return (SETTING_KEYS as string[]).includes(key);
}

/** The saved settings, with the default for each one that is missing or not a switch. */
function settingsFrom(saved: unknown): AILabelSettings {
  const settings = { ...DEFAULT_SETTINGS };
  if (typeof saved !== "object" || saved === null) return settings;
  for (const key of SETTING_KEYS) {
    const value = (saved as Record<string, unknown>)[key];
    if (typeof value === "boolean") settings[key] = value;
  }
  return settings;
}
