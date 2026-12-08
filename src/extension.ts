import * as vscode from 'vscode';
import { ReviewTreeProvider } from './reviewTree';

export function activate(context: vscode.ExtensionContext): void {
  const reviewTree = new ReviewTreeProvider();

  context.subscriptions.push(
    vscode.window.registerTreeDataProvider('trailmarkers.review', reviewTree),
    vscode.commands.registerCommand('trailmarkers.hello', () => {
      vscode.window.showInformationMessage('Hello from Trailmarkers.');
    })
  );
}

export function deactivate(): void {
  // Nothing to clean up yet.
}
