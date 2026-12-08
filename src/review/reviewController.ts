import * as vscode from 'vscode';
import {
  computeChanges,
  currentBranch,
  fetchRemoteBase,
  findBase,
  getGitApi,
  listBranches,
  pickRepository
} from '../git/git';
import { API, Repository } from '../git/gitTypes';
import { ChangedFile, ORDER_MODES, OrderMode, newSeed } from './files';
import { FilesTreeProvider } from './filesTree';
import { ReviewState } from './reviewState';

const STATE_KEY = 'trailmarkers.review';
const ACTIVE_CONTEXT = 'trailmarkers.reviewActive';

/** Starts, refreshes and ends reviews, and keeps the Changed Files view in step. */
export class ReviewController implements vscode.Disposable {
  private review: ReviewState | undefined;
  private readonly tree = new FilesTreeProvider();
  private readonly view: vscode.TreeView<ChangedFile>;
  private readonly disposables: vscode.Disposable[] = [];
  private repoListener: vscode.Disposable | undefined;
  private watchedRepo: Repository | undefined;

  constructor(private readonly state: vscode.Memento) {
    this.view = vscode.window.createTreeView('trailmarkers.files', {
      treeDataProvider: this.tree,
      manageCheckboxStateManually: true
    });

    this.disposables.push(
      this.view,
      this.tree,
      this.view.onDidChangeCheckboxState((event) => this.setViewed(event.items)),
      vscode.commands.registerCommand('trailmarkers.startReview', () => this.startReview()),
      vscode.commands.registerCommand('trailmarkers.refreshReview', () => this.refreshReview()),
      vscode.commands.registerCommand('trailmarkers.changeBase', () => this.changeBase()),
      vscode.commands.registerCommand('trailmarkers.orderFiles', () => this.chooseOrder()),
      vscode.commands.registerCommand('trailmarkers.discardReview', () => this.discardReview()),
      vscode.commands.registerCommand('trailmarkers.openChangedFile', (file: ChangedFile) => this.openFile(file))
    );

    this.review = state.get<ReviewState>(STATE_KEY);
    this.render();
    void this.watchRepository();
  }

  /** The review in progress, if any. Milestones 3 and 4 build on this. */
  get current(): ReviewState | undefined {
    return this.review;
  }

  private async startReview(): Promise<void> {
    if (this.review) {
      const choice = await vscode.window.showWarningMessage(
        `A review of ${this.review.branch} is in progress. Start a new one?`,
        { modal: true },
        'Start New Review'
      );
      if (choice !== 'Start New Review') {
        return;
      }
    }

    await this.run('Starting review', async () => {
      const api = await getGitApi();
      const repo = await pickRepository(api);
      if (!repo) {
        return;
      }
      const review = await this.buildReview(repo, settings().baseBranch || undefined);
      if (!review) {
        return;
      }
      await this.save(review);
      void this.watchRepository();
      if (review.files.length === 0) {
        void vscode.window.showInformationMessage(
          `No changes between ${review.branch} and ${review.base}. Check out the PR branch first, for example with gh pr checkout.`
        );
      }
    });
  }

  private async refreshReview(): Promise<void> {
    const previous = this.review;
    if (!previous) {
      return this.startReview();
    }
    await this.run('Refreshing review', async () => {
      const repo = await this.repository();
      const review = await this.buildReview(repo, previous.base, previous);
      if (review) {
        await this.save(review);
      }
    });
  }

  private async changeBase(): Promise<void> {
    const previous = this.review;
    await this.run('Loading branches', async () => {
      const repo = previous ? await this.repository() : await pickRepository(await getGitApi());
      if (!repo) {
        return;
      }
      const branches = await listBranches(repo);
      const picked = await vscode.window.showQuickPick(
        branches.map((name) => ({ label: name, description: name === previous?.base ? 'current base' : undefined })),
        { placeHolder: 'Compare the branch against which base?' }
      );
      if (!picked) {
        return;
      }
      const review = await this.buildReview(repo, picked.label, previous);
      if (review) {
        await this.save(review);
      }
    });
  }

  private async chooseOrder(): Promise<void> {
    const review = this.review;
    if (!review) {
      return;
    }
    const picked = await vscode.window.showQuickPick(
      ORDER_MODES.map((option) => ({
        label: option.label,
        detail: option.detail,
        description: option.mode === review.order ? (option.mode === 'shuffle' ? 'current, pick to reshuffle' : 'current') : undefined,
        mode: option.mode
      })),
      { placeHolder: 'Order the changed files' }
    );
    if (!picked) {
      return;
    }
    await this.save({ ...review, order: picked.mode, seed: picked.mode === 'shuffle' ? newSeed() : review.seed });
  }

  private async discardReview(): Promise<void> {
    if (!this.review) {
      return;
    }
    const choice = await vscode.window.showWarningMessage(
      `Discard the review of ${this.review.branch}? Viewed marks are lost.`,
      { modal: true },
      'Discard'
    );
    if (choice === 'Discard') {
      await this.save(undefined);
    }
  }

  private async setViewed(items: ReadonlyArray<[ChangedFile, vscode.TreeItemCheckboxState]>): Promise<void> {
    const review = this.review;
    if (!review) {
      return;
    }
    const viewed = new Set(review.viewed);
    for (const [file, state] of items) {
      if (state === vscode.TreeItemCheckboxState.Checked) {
        viewed.add(file.path);
      } else {
        viewed.delete(file.path);
      }
    }
    await this.save({ ...review, viewed: [...viewed] });
  }

  private async openFile(file: ChangedFile): Promise<void> {
    const review = this.review;
    if (!review) {
      return;
    }
    const api = await getGitApi();
    const root = vscode.Uri.file(review.repoRoot);
    const current = vscode.Uri.joinPath(root, ...file.path.split('/'));
    const name = file.path.split('/').pop() ?? file.path;

    if (file.status === 'added') {
      await vscode.commands.executeCommand('vscode.open', current);
      return;
    }
    if (file.status === 'deleted') {
      await vscode.commands.executeCommand('vscode.open', api.toGitUri(current, review.mergeBase));
      return;
    }
    const before = file.originalPath ? vscode.Uri.joinPath(root, ...file.originalPath.split('/')) : current;
    await vscode.commands.executeCommand(
      'vscode.diff',
      api.toGitUri(before, review.mergeBase),
      current,
      `${name} (${review.base} vs ${review.branch})`
    );
  }

  private async buildReview(repo: Repository, base: string | undefined, previous?: ReviewState): Promise<ReviewState | undefined> {
    let found = await findBase(repo, base);
    if (found.base === undefined) {
      void vscode.window.showErrorMessage(
        `Trailmarkers could not find a base branch. Tried ${found.tried.join(', ')}. Use Change Base, or set trailmarkers.baseBranch.`
      );
      return undefined;
    }

    if (settings().fetchBaseOnStart) {
      try {
        if (await fetchRemoteBase(repo, found.base)) {
          found = await findBase(repo, found.base);
        }
      } catch {
        void vscode.window.showWarningMessage(
          `Could not fetch ${found.base}, so the review uses your local copy. Run git fetch if the file list looks wrong.`
        );
      }
      if (found.base === undefined) {
        return undefined;
      }
    }

    const files = await computeChanges(repo, found.mergeBase);
    const stillChanged = new Set(files.map((f) => f.path));

    return {
      repoRoot: repo.rootUri.fsPath,
      branch: currentBranch(repo),
      base: found.base,
      mergeBase: found.mergeBase,
      startedAt: previous?.startedAt ?? new Date().toISOString(),
      files,
      viewed: (previous?.viewed ?? []).filter((path) => stillChanged.has(path)),
      order: previous?.order ?? settings().defaultFileOrder,
      seed: previous?.seed ?? newSeed()
    };
  }

  private async repository(): Promise<Repository> {
    const api = await getGitApi();
    const repo = this.review ? api.getRepository(vscode.Uri.file(this.review.repoRoot)) : null;
    if (!repo) {
      throw new Error('The repository for this review is not open. Open its folder, or discard the review.');
    }
    return repo;
  }

  /** Shows a warning in the view when you switch away from the review's branch. */
  private async watchRepository(): Promise<void> {
    this.repoListener?.dispose();
    this.repoListener = undefined;
    this.watchedRepo = undefined;
    const review = this.review;
    if (!review) {
      return;
    }
    let api: API;
    try {
      api = await getGitApi();
    } catch {
      return;
    }
    const attach = (repo: Repository | null): boolean => {
      if (!repo) {
        return false;
      }
      this.repoListener?.dispose();
      this.watchedRepo = repo;
      this.repoListener = repo.state.onDidChange(() => this.render());
      this.render();
      return true;
    };
    if (!attach(api.getRepository(vscode.Uri.file(review.repoRoot)))) {
      const opened = api.onDidOpenRepository((repo) => {
        if (repo.rootUri.fsPath === review.repoRoot && attach(repo)) {
          opened.dispose();
        }
      });
      this.repoListener = opened;
    }
  }

  private async save(review: ReviewState | undefined): Promise<void> {
    this.review = review;
    await this.state.update(STATE_KEY, review);
    this.render();
  }

  private render(): void {
    const review = this.review;
    const repo = review && this.watchedRepo?.rootUri.fsPath === review.repoRoot ? this.watchedRepo : undefined;
    this.tree.setReview(review);
    void vscode.commands.executeCommand('setContext', ACTIVE_CONTEXT, Boolean(review));

    if (!review) {
      this.view.description = undefined;
      this.view.message = undefined;
      return;
    }

    this.view.description = `${review.viewed.length} of ${review.files.length} viewed`;
    const order = ORDER_MODES.find((option) => option.mode === review.order)?.label ?? '';
    const onBranch = repo ? currentBranch(repo) : review.branch;
    this.view.message =
      onBranch === review.branch
        ? `${review.branch} vs ${review.base}. ${order}.`
        : `You're on ${onBranch}, but this review is for ${review.branch}. Switch back, or start a new review.`;
  }

  private async run(title: string, task: () => Promise<void>): Promise<void> {
    try {
      await vscode.window.withProgress({ location: { viewId: 'trailmarkers.files' }, title }, task);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      void vscode.window.showErrorMessage(`Trailmarkers: ${message}`);
    }
  }

  dispose(): void {
    this.repoListener?.dispose();
    for (const disposable of this.disposables) {
      disposable.dispose();
    }
  }
}

function settings(): { baseBranch: string; fetchBaseOnStart: boolean; defaultFileOrder: OrderMode } {
  const config = vscode.workspace.getConfiguration('trailmarkers');
  return {
    baseBranch: config.get<string>('baseBranch', '').trim(),
    fetchBaseOnStart: config.get<boolean>('fetchBaseOnStart', true),
    defaultFileOrder: config.get<OrderMode>('defaultFileOrder', 'size')
  };
}
