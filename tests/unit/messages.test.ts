import { describe, expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import it_ from "../../messages/it.json";
import { locales } from "@/i18n/routing";

type Tree = { [key: string]: string | Tree };

function leaves(tree: Tree, prefix = ""): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") out.set(path, value);
    else for (const [k, v] of leaves(value, path)) out.set(k, v);
  }
  return out;
}

/** Top-level ICU arguments and rich-text tags, e.g. {count} or <more>; plural branches are ignored. */
function placeholders(message: string): string[] {
  const args = new Set<string>();
  let depth = 0;
  for (let i = 0; i < message.length; i++) {
    if (message[i] === "{") {
      if (depth === 0) args.add(/^\{(\w+)/.exec(message.slice(i))?.[1] ?? "");
      depth++;
    } else if (message[i] === "}") depth--;
  }
  for (const m of message.matchAll(/<(\w+)>/g)) args.add(`<${m[1]}>`);
  return [...args].sort();
}

const files = { de, fr, it: it_, en } as Record<string, Tree>;

describe("messages", () => {
  it("has a file for every active language", () => {
    expect(Object.keys(files).sort()).toEqual([...locales].sort());
  });

  it("nests keys instead of putting dots in them (next-intl reads dots as nesting)", () => {
    for (const locale of locales) {
      const dotted = (tree: Tree): string[] =>
        Object.entries(tree).flatMap(([k, v]) => (k.includes(".") ? [k] : typeof v === "object" ? dotted(v as Tree) : []));
      expect(dotted(files[locale]), locale).toEqual([]);
    }
  });

  const reference = leaves(files.de);
  for (const locale of locales.filter((l) => l !== "de")) {
    it(`${locale} has the same keys and placeholders as de`, () => {
      const other = leaves(files[locale]);
      expect([...other.keys()].sort()).toEqual([...reference.keys()].sort());
      for (const [key, text] of reference) {
        expect(placeholders(other.get(key)!), `${locale}: ${key}`).toEqual(placeholders(text));
        expect(other.get(key)!.trim(), `${locale}: ${key}`).not.toBe("");
      }
    });
  }
});
