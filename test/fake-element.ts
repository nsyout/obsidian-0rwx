// Minimal stand-in for the HTMLElement that Obsidian hands to rendering code.
//
// createDiv, empty and toggleClass are Obsidian's own additions to
// HTMLElement, not standard DOM, so jsdom alone would not provide them. This
// records the tree instead of building one, which is enough to assert the
// structure a renderer produces.

export interface FakeElementOptions {
  cls?: string;
  text?: string;
}

export class FakeElement {
  readonly children: FakeElement[] = [];
  readonly classes = new Set<string>();
  readonly attributes = new Map<string, string>();
  parent: FakeElement | null = null;

  constructor(
    readonly tag: string,
    cls: string | undefined = undefined,
    public text: string | undefined = undefined,
  ) {
    if (cls) this.classes.add(cls);
  }

  /** Whether the element is in a tree. A pane has no parent here, so only a child reports true. */
  get isConnected(): boolean {
    return this.parent !== null;
  }

  /** Obsidian's HTMLElement.empty(). */
  empty(): void {
    for (const child of this.children) child.parent = null;
    this.children.length = 0;
  }

  remove(): void {
    if (!this.parent) return;
    this.parent.children.splice(this.parent.children.indexOf(this), 1);
    this.parent = null;
  }

  createDiv(options: FakeElementOptions = {}): FakeElement {
    const child = new FakeElement("div", options.cls, options.text);
    child.parent = this;
    this.children.push(child);
    return child;
  }

  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }

  /** Obsidian's HTMLElement.toggleClass(). */
  toggleClass(cls: string, value: boolean): void {
    if (value) this.classes.add(cls);
    else this.classes.delete(cls);
  }

  /** The text of each child, in order. */
  texts(): (string | undefined)[] {
    return this.children.map((child) => child.text);
  }
}
