/**
 * How much of a note AI made, as the `ai` frontmatter property gives it, following 0rwx
 * (https://0rwx.com/). A note without the property is unknown: the plugin never guesses.
 */
export const LABELS = ["0", "r", "w", "x"] as const;

export type AILabel = (typeof LABELS)[number];

/** The frontmatter property the label is kept in. */
export const PROPERTY = "ai";

export const TITLES: Record<AILabel, string> = {
  "0": "Hand made",
  r: "AI inspired",
  w: "AI collaboration",
  x: "AI made",
};

type Frontmatter = Record<string, unknown>;

/** The label a property value names, ignoring case, or `null` for anything else. */
export function labelFromValue(value: unknown): AILabel | null {
  // YAML reads `ai: 0` as the number 0.
  if (typeof value !== "string" && typeof value !== "number") return null;
  const cleaned = String(value).trim().toLowerCase();
  return (LABELS as readonly string[]).includes(cleaned) ? (cleaned as AILabel) : null;
}

/** The label in a note's frontmatter, or `null` when it has none or one the plugin doesn't know. */
export function labelIn(frontmatter: Frontmatter | null | undefined): AILabel | null {
  if (!frontmatter) return null;
  // The exact name wins over the same name in another case.
  const key = PROPERTY in frontmatter ? PROPERTY : propertyKeys(frontmatter)[0];
  return key === undefined ? null : labelFromValue(frontmatter[key]);
}

/**
 * Sets the frontmatter's `ai` property to `label`, or removes it for `null`. A property written
 * in another case, such as `AI`, is replaced by `ai`. Every other property stays as it was.
 */
export function setLabel(frontmatter: Frontmatter, label: AILabel | null): void {
  for (const key of propertyKeys(frontmatter)) {
    if (key !== PROPERTY || label === null) delete frontmatter[key];
  }
  // Always text, so the note reads `ai: "0"` and not `ai: 0`. As a number, hand made would be
  // the one label of another type, which Bases and Dataview filter and sort apart from the rest.
  if (label !== null) frontmatter[PROPERTY] = label;
}

/** The `ai` property's keys, in any case. */
function propertyKeys(frontmatter: Frontmatter): string[] {
  return Object.keys(frontmatter).filter((key) => key.toLowerCase() === PROPERTY);
}
