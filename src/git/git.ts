import * as vscode from 'vscode';
import { ChangedFile, FileStatus, countPatchLines } from '../review/files';
import { API, Change, DiffChange, GitExtension, RefType, Repository, Status } from './gitTypes';

const DEFAULT_BASES = ['origin/main', 'origin/master', 'main', 'master'];

export async function getGitApi(): Promise<API> {
  const extension = vscode.extensions.getExtension<GitExtension>('vscode.git');
  if (!extension) {
    throw new Error('The built-in Git extension is not available.');
  }
  const exports = extension.isActive ? extension.exports : await extension.activate();
  if (!exports.enabled) {
    throw new Error('Git is turned off. Turn on the git.enabled setting.');
  }
  const api = exports.getAPI(1);
  if (api.state !== 'initialized') {
    await new Promise<void>((resolve) => {
      const listener = api.onDidChangeState((state) => {
        if (state === 'initialized') {
          listener.dispose();
          resolve();
        }
      });
    });
  }
  return api;
}

/** The repo for the active editor, the only open repo, or the one you pick. */
export async function pickRepository(api: API): Promise<Repository | undefined> {
  if (api.repositories.length === 0) {
    throw new Error('No Git repository is open. Open the repo folder first.');
  }
  const active = vscode.window.activeTextEditor?.document.uri;
  const fromEditor = active ? api.getRepository(active) : null;
  if (fromEditor) {
    return fromEditor;
  }
  if (api.repositories.length === 1) {
    return api.repositories[0];
  }
  const pick = await vscode.window.showQuickPick(
    api.repositories.map((repo) => ({ label: lastSegment(repo.rootUri.path), description: repo.rootUri.fsPath, repo })),
    { placeHolder: 'Which repository are you reviewing?' }
  );
  return pick?.repo;
}

export function currentBranch(repo: Repository): string {
  const head = repo.state.HEAD;
  return head?.name ?? head?.commit?.slice(0, 7) ?? 'HEAD';
}

/**
 * Finds the base to compare against. With a configured base, only that one
 * is tried. Otherwise the first of origin/main, origin/master, main, master
 * that shares history with HEAD wins.
 */
export async function findBase(
  repo: Repository,
  configured: string | undefined
): Promise<{ base: string; mergeBase: string; tried: string[] } | { base: undefined; tried: string[] }> {
  const tried = configured ? [configured] : DEFAULT_BASES;
  for (const candidate of tried) {
    const mergeBase = await repo.getMergeBase('HEAD', candidate);
    if (mergeBase) {
      return { base: candidate, mergeBase, tried };
    }
  }
  return { base: undefined, tried };
}

/**
 * Fetches a remote base such as origin/main, so the merge base is current.
 * Does nothing for a local branch.
 */
export async function fetchRemoteBase(repo: Repository, base: string): Promise<boolean> {
  const slash = base.indexOf('/');
  if (slash < 0) {
    return false;
  }
  const remote = base.slice(0, slash);
  if (!repo.state.remotes.some((r) => r.name === remote)) {
    return false;
  }
  await repo.fetch(remote, base.slice(slash + 1));
  return true;
}

/** Branch names to offer when changing the base. */
export async function listBranches(repo: Repository): Promise<string[]> {
  const refs = typeof repo.getRefs === 'function' ? await repo.getRefs({}) : repo.state.refs;
  const names = refs
    .filter((ref) => ref.type !== RefType.Tag && ref.name && !ref.name.endsWith('/HEAD'))
    .map((ref) => ref.name as string);
  return [...new Set(names)].sort((a, b) => a.localeCompare(b));
}

/** Files changed on HEAD since the merge base, with line counts. */
export async function computeChanges(repo: Repository, mergeBase: string): Promise<ChangedFile[]> {
  const root = repo.rootUri;

  let changes: DiffChange[];
  if (typeof repo.diffBetweenWithStats === 'function') {
    changes = await repo.diffBetweenWithStats(mergeBase, 'HEAD');
  } else {
    // Older VS Code: list the files, then count lines from each patch.
    const plain = await repo.diffBetween(mergeBase, 'HEAD');
    changes = await Promise.all(
      plain.map(async (change) => {
        const patch = await repo.diffBetween(mergeBase, 'HEAD', relativePath(root, change.uri));
        return withStats(change, countPatchLines(patch));
      })
    );
  }

  return changes.map((change) => {
    const status = toFileStatus(change.status);
    const file: ChangedFile = {
      path: relativePath(root, change.uri),
      status,
      insertions: change.insertions,
      deletions: change.deletions
    };
    if (status === 'renamed') {
      file.originalPath = relativePath(root, change.originalUri);
    }
    return file;
  });
}

export function relativePath(root: vscode.Uri, uri: vscode.Uri): string {
  const prefix = root.path.endsWith('/') ? root.path : `${root.path}/`;
  return uri.path.startsWith(prefix) ? uri.path.slice(prefix.length) : uri.path;
}

function withStats(change: Change, stats: { insertions: number; deletions: number }): DiffChange {
  return {
    uri: change.uri,
    originalUri: change.originalUri,
    renameUri: change.renameUri,
    status: change.status,
    ...stats
  };
}

function toFileStatus(status: Status): FileStatus {
  switch (status) {
    case Status.INDEX_ADDED:
    case Status.UNTRACKED:
    case Status.INTENT_TO_ADD:
    case Status.ADDED_BY_US:
    case Status.ADDED_BY_THEM:
    case Status.BOTH_ADDED:
      return 'added';
    case Status.INDEX_DELETED:
    case Status.DELETED:
    case Status.DELETED_BY_US:
    case Status.DELETED_BY_THEM:
    case Status.BOTH_DELETED:
      return 'deleted';
    case Status.INDEX_RENAMED:
    case Status.INTENT_TO_RENAME:
      return 'renamed';
    default:
      return 'modified';
  }
}

function lastSegment(path: string): string {
  return path.split('/').filter(Boolean).pop() ?? path;
}
