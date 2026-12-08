/**
 * Parses a checklist markdown file into sections and items.
 *
 * Rules:
 * - A `#` heading is the document title and is ignored.
 * - A `##` (or deeper) heading starts a section.
 * - A top-level list item (`-`, `*` or `+`, with or without `[ ]`) is an item.
 * - Indented lines under an item are added to that item's detail.
 * - Anything else (paragraphs, blank lines) is ignored.
 * - An item that starts with a bold phrase uses that phrase as its label,
 *   and the rest of the line as its detail.
 *
 * This module has no VS Code dependency so it can be tested on its own.
 */

export interface ChecklistItem {
  /** Stable id: section slug + "/" + label slug. */
  id: string;
  label: string;
  detail?: string;
}

export interface ChecklistSection {
  id: string;
  title: string;
  items: ChecklistItem[];
}

const HEADING = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const LIST_ITEM = /^ {0,1}[-*+]\s+(?:\[[ xX]\]\s+)?(.*)$/;
const INDENTED = /^(?: {2,}|\t)\s*(?:[-*+]\s+)?(.*\S.*)$/;
const LEADING_BOLD = /^(\*\*|__)(.+?)\1\s*(.*)$/;

export function parseChecklist(markdown: string): ChecklistSection[] {
  const sections: ChecklistSection[] = [];
  const usedSectionIds = new Set<string>();
  let current: ChecklistSection | undefined;
  let usedItemIds = new Set<string>();
  let lastItem: ChecklistItem | undefined;

  const startSection = (title: string): ChecklistSection => {
    const id = uniqueId(slugify(title) || 'section', usedSectionIds);
    const section: ChecklistSection = { id, title, items: [] };
    sections.push(section);
    usedItemIds = new Set<string>();
    lastItem = undefined;
    return section;
  };

  for (const rawLine of markdown.split(/\r?\n/)) {
    const line = rawLine.replace(/\s+$/, '');

    const heading = HEADING.exec(line);
    if (heading) {
      if (heading[1].length >= 2) {
        current = startSection(stripInline(heading[2]));
      }
      lastItem = undefined;
      continue;
    }

    const listItem = LIST_ITEM.exec(line);
    if (listItem) {
      if (!current) {
        current = startSection('Checklist');
      }
      const { label, detail } = splitLabel(listItem[1]);
      if (!label) {
        continue;
      }
      const id = `${current.id}/${uniqueId(slugify(label) || 'item', usedItemIds)}`;
      lastItem = { id, label, ...(detail ? { detail } : {}) };
      current.items.push(lastItem);
      continue;
    }

    const indented = INDENTED.exec(line);
    if (indented && lastItem) {
      const extra = stripInline(indented[1]);
      lastItem.detail = lastItem.detail ? `${lastItem.detail} ${extra}` : extra;
      continue;
    }

    if (line.trim() === '') {
      continue;
    }

    // A paragraph ends the previous item, so later indented lines
    // are not attached to it by mistake.
    lastItem = undefined;
  }

  return sections.filter((section) => section.items.length > 0);
}

function splitLabel(text: string): { label: string; detail?: string } {
  const bold = LEADING_BOLD.exec(text.trim());
  if (bold) {
    const label = stripInline(bold[2]).replace(/[.:]\s*$/, '');
    const detail = stripInline(bold[3]);
    return detail ? { label, detail } : { label };
  }
  return { label: stripInline(text) };
}

/** Removes common inline markdown so labels read as plain text. */
export function stripInline(text: string): string {
  return text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/\*(.+?)\*/g, '$1')
    // Underscore italics only at word edges, so snake_case names survive.
    .replace(/(^|[^\w])_(.+?)_(?=[^\w]|$)/g, '$1$2')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function uniqueId(base: string, used: Set<string>): string {
  let id = base;
  let n = 2;
  while (used.has(id)) {
    id = `${base}-${n}`;
    n += 1;
  }
  used.add(id);
  return id;
}
