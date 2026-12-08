import * as os from 'os';
import * as vscode from 'vscode';

const SETTING = 'checklistPath';
const DEFAULT_FILE = 'checklist.md';

/**
 * Finds the checklist file to use.
 *
 * 1. The `trailmarkers.checklistPath` setting, if set.
 * 2. Otherwise `checklist.md` in the extension's global storage folder.
 *    On first use it is created from the bundled default checklist.
 */
export async function resolveChecklistUri(context: vscode.ExtensionContext): Promise<vscode.Uri> {
  const configured = vscode.workspace
    .getConfiguration('trailmarkers')
    .get<string>(SETTING, '')
    .trim();

  if (configured) {
    return vscode.Uri.file(expandHome(configured));
  }

  const storageDir = context.globalStorageUri;
  const target = vscode.Uri.joinPath(storageDir, DEFAULT_FILE);

  if (!(await exists(target))) {
    await vscode.workspace.fs.createDirectory(storageDir);
    const bundled = vscode.Uri.joinPath(context.extensionUri, 'resources', 'default-checklist.md');
    await vscode.workspace.fs.copy(bundled, target, { overwrite: false });
  }

  return target;
}

export async function readText(uri: vscode.Uri): Promise<string> {
  const bytes = await vscode.workspace.fs.readFile(uri);
  return new TextDecoder('utf-8').decode(bytes);
}

export function isChecklistSetting(event: vscode.ConfigurationChangeEvent): boolean {
  return event.affectsConfiguration(`trailmarkers.${SETTING}`);
}

function expandHome(path: string): string {
  if (path === '~') {
    return os.homedir();
  }
  if (path.startsWith('~/')) {
    return `${os.homedir()}${path.slice(1)}`;
  }
  return path;
}

async function exists(uri: vscode.Uri): Promise<boolean> {
  try {
    await vscode.workspace.fs.stat(uri);
    return true;
  } catch {
    return false;
  }
}
