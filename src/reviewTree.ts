import * as vscode from 'vscode';

/**
 * Placeholder tree for the Review sidebar. Milestone 1 replaces these
 * items with the checklist loaded from a markdown file.
 */
export class ReviewTreeProvider implements vscode.TreeDataProvider<vscode.TreeItem> {
  getTreeItem(element: vscode.TreeItem): vscode.TreeItem {
    return element;
  }

  getChildren(element?: vscode.TreeItem): vscode.TreeItem[] {
    if (element) {
      return [];
    }

    const hello = new vscode.TreeItem('Hello from Trailmarkers');
    hello.iconPath = new vscode.ThemeIcon('milestone');
    hello.tooltip = 'Click to run the hello command';
    hello.command = {
      command: 'trailmarkers.hello',
      title: 'Say Hello'
    };

    const next = new vscode.TreeItem('Checklist arrives in Milestone 1');
    next.iconPath = new vscode.ThemeIcon('checklist');

    return [hello, next];
  }
}
