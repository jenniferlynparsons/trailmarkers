import * as vscode from 'vscode';
import { isChecklistSetting, readText, resolveChecklistUri } from './checklist/checklistFile';
import { ChecklistNode, ChecklistTreeProvider } from './checklist/checklistTree';
import { parseChecklist } from './checklist/parse';
import { ReviewController } from './review/reviewController';

export function activate(context: vscode.ExtensionContext): void {
  const checklist = new ChecklistTreeProvider(context.workspaceState);
  const checklistView = vscode.window.createTreeView<ChecklistNode>('trailmarkers.checklist', {
    treeDataProvider: checklist,
    manageCheckboxStateManually: true,
    showCollapseAll: true
  });

  let checklistUri: vscode.Uri | undefined;
  let watcher: vscode.FileSystemWatcher | undefined;

  const loadChecklist = async (): Promise<void> => {
    try {
      const uri = await resolveChecklistUri(context);
      if (!checklistUri || checklistUri.toString() !== uri.toString()) {
        checklistUri = uri;
        watcher?.dispose();
        watcher = watchFile(uri, () => void loadChecklist());
      }
      const sections = parseChecklist(await readText(uri));
      checklist.setSections(sections);
      checklistView.message = sections.length === 0
        ? 'This checklist has no items yet. Use Edit Checklist to add some.'
        : undefined;
    } catch (error) {
      checklist.setSections([]);
      const message = error instanceof Error ? error.message : String(error);
      checklistView.message = 'Could not load the checklist. Check the trailmarkers.checklistPath setting.';
      void vscode.window.showErrorMessage(`Trailmarkers could not load the checklist: ${message}`);
    }
  };

  context.subscriptions.push(
    checklistView,
    checklist,
    { dispose: () => watcher?.dispose() },

    checklistView.onDidChangeCheckboxState((event) => checklist.setChecked(event.items)),

    vscode.workspace.onDidSaveTextDocument((document) => {
      if (checklistUri && document.uri.toString() === checklistUri.toString()) {
        void loadChecklist();
      }
    }),

    vscode.workspace.onDidChangeConfiguration((event) => {
      if (isChecklistSetting(event)) {
        void loadChecklist();
      }
    }),

    vscode.commands.registerCommand('trailmarkers.editChecklist', async () => {
      const uri = checklistUri ?? (await resolveChecklistUri(context));
      await vscode.window.showTextDocument(uri);
    }),

    vscode.commands.registerCommand('trailmarkers.reloadChecklist', () => loadChecklist()),

    vscode.commands.registerCommand('trailmarkers.clearChecklist', async () => {
      const choice = await vscode.window.showWarningMessage(
        'Clear every tick in the checklist?',
        { modal: true },
        'Clear'
      );
      if (choice === 'Clear') {
        await checklist.clearChecked();
      }
    })
  );

  context.subscriptions.push(new ReviewController(context.workspaceState));

  void loadChecklist();
}

export function deactivate(): void {
  // Everything is disposed through context.subscriptions.
}

function watchFile(uri: vscode.Uri, onChange: () => void): vscode.FileSystemWatcher {
  const folder = vscode.Uri.joinPath(uri, '..');
  const name = uri.path.split('/').pop() ?? '';
  const watcher = vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(folder, name));
  watcher.onDidChange(onChange);
  watcher.onDidCreate(onChange);
  watcher.onDidDelete(onChange);
  return watcher;
}
