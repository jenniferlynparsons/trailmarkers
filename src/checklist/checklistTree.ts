import * as vscode from 'vscode';
import { ChecklistItem, ChecklistSection } from './parse';

const STATE_KEY = 'trailmarkers.checklist.checked';

export type ChecklistNode =
  | { kind: 'section'; section: ChecklistSection }
  | { kind: 'item'; item: ChecklistItem };

/**
 * Shows checklist sections with their items as checkboxes.
 *
 * Ticked item ids are kept in workspace state, so they survive a reload
 * and stay separate for each repo. Milestone 4 will also write them to
 * the review log when a review finishes.
 */
export class ChecklistTreeProvider implements vscode.TreeDataProvider<ChecklistNode> {
  private sections: ChecklistSection[] = [];
  private readonly checked: Set<string>;
  private readonly changed = new vscode.EventEmitter<ChecklistNode | undefined>();
  readonly onDidChangeTreeData = this.changed.event;

  constructor(private readonly state: vscode.Memento) {
    this.checked = new Set(state.get<string[]>(STATE_KEY, []));
  }

  setSections(sections: ChecklistSection[]): void {
    this.sections = sections;
    this.changed.fire(undefined);
  }

  /** Ids of every ticked item that still exists in the checklist. */
  checkedItemIds(): string[] {
    const known = new Set(this.sections.flatMap((s) => s.items.map((i) => i.id)));
    return [...this.checked].filter((id) => known.has(id));
  }

  async setChecked(changes: ReadonlyArray<[ChecklistNode, vscode.TreeItemCheckboxState]>): Promise<void> {
    for (const [node, state] of changes) {
      if (node.kind !== 'item') {
        continue;
      }
      if (state === vscode.TreeItemCheckboxState.Checked) {
        this.checked.add(node.item.id);
      } else {
        this.checked.delete(node.item.id);
      }
    }
    await this.save();
    this.changed.fire(undefined);
  }

  async clearChecked(): Promise<void> {
    this.checked.clear();
    await this.save();
    this.changed.fire(undefined);
  }

  getChildren(node?: ChecklistNode): ChecklistNode[] {
    if (!node) {
      return this.sections.map((section) => ({ kind: 'section', section }));
    }
    if (node.kind === 'section') {
      return node.section.items.map((item) => ({ kind: 'item', item }));
    }
    return [];
  }

  getTreeItem(node: ChecklistNode): vscode.TreeItem {
    if (node.kind === 'section') {
      const { section } = node;
      const done = section.items.filter((item) => this.checked.has(item.id)).length;
      const total = section.items.length;
      const treeItem = new vscode.TreeItem(section.title, vscode.TreeItemCollapsibleState.Expanded);
      treeItem.id = `section:${section.id}`;
      treeItem.description = `${done} of ${total}`;
      treeItem.iconPath = new vscode.ThemeIcon(done === total ? 'pass-filled' : 'circle-large-outline');
      treeItem.contextValue = 'checklistSection';
      return treeItem;
    }

    const { item } = node;
    const treeItem = new vscode.TreeItem(item.label, vscode.TreeItemCollapsibleState.None);
    treeItem.id = `item:${item.id}`;
    treeItem.checkboxState = this.checked.has(item.id)
      ? vscode.TreeItemCheckboxState.Checked
      : vscode.TreeItemCheckboxState.Unchecked;
    if (item.detail) {
      treeItem.tooltip = new vscode.MarkdownString().appendText(`${item.label}\n\n${item.detail}`);
    }
    treeItem.contextValue = 'checklistItem';
    return treeItem;
  }

  dispose(): void {
    this.changed.dispose();
  }

  private async save(): Promise<void> {
    await this.state.update(STATE_KEY, [...this.checked]);
  }
}
