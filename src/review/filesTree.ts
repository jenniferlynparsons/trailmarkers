import * as vscode from 'vscode';
import { ChangedFile, isGenerated, orderFiles, riskReasons } from './files';
import { ReviewState } from './reviewState';

const STATUS_LABEL: Record<ChangedFile['status'], string> = {
  added: 'Added',
  modified: 'Modified',
  deleted: 'Deleted',
  renamed: 'Renamed'
};

/** The changed files of the current review, in the chosen order, with viewed checkboxes. */
export class FilesTreeProvider implements vscode.TreeDataProvider<ChangedFile> {
  private review: ReviewState | undefined;
  private readonly changed = new vscode.EventEmitter<ChangedFile | undefined>();
  readonly onDidChangeTreeData = this.changed.event;

  setReview(review: ReviewState | undefined): void {
    this.review = review;
    this.changed.fire(undefined);
  }

  getChildren(element?: ChangedFile): ChangedFile[] {
    if (element || !this.review) {
      return [];
    }
    return orderFiles(this.review.files, this.review.order, this.review.seed);
  }

  getTreeItem(file: ChangedFile): vscode.TreeItem {
    const review = this.review;
    const root = vscode.Uri.file(review?.repoRoot ?? '/');
    const uri = vscode.Uri.joinPath(root, ...file.path.split('/'));

    const item = new vscode.TreeItem(uri, vscode.TreeItemCollapsibleState.None);
    item.id = `file:${file.path}`;

    const slash = file.path.lastIndexOf('/');
    const folder = slash >= 0 ? file.path.slice(0, slash) : '';
    const stats = `+${file.insertions} -${file.deletions}`;
    const parts = [stats];
    if (file.status !== 'modified') {
      parts.unshift(STATUS_LABEL[file.status].toLowerCase());
    }
    if (isGenerated(file.path)) {
      parts.push('generated');
    }
    item.description = folder ? `${folder} · ${parts.join(' · ')}` : parts.join(' · ');

    item.checkboxState = review?.viewed.includes(file.path)
      ? vscode.TreeItemCheckboxState.Checked
      : vscode.TreeItemCheckboxState.Unchecked;

    item.tooltip = tooltipFor(file);
    item.command = { command: 'trailmarkers.openChangedFile', title: 'Open Diff', arguments: [file] };
    item.contextValue = 'changedFile';
    return item;
  }

  dispose(): void {
    this.changed.dispose();
  }
}

function tooltipFor(file: ChangedFile): vscode.MarkdownString {
  const lines = [`${file.path}`, '', `${STATUS_LABEL[file.status]}, ${file.insertions} added, ${file.deletions} removed`];
  if (file.originalPath) {
    lines.push(`Renamed from ${file.originalPath}`);
  }
  if (isGenerated(file.path)) {
    lines.push('Looks generated: scan it, no need to read every line.');
  }
  const reasons = riskReasons(file.path);
  if (reasons.length > 0) {
    lines.push(`Worth extra attention (from the path): ${reasons.join(', ')}`);
  }
  return new vscode.MarkdownString().appendText(lines.join('\n'));
}
