import { ChangedFile, OrderMode } from './files';

/**
 * The review in progress. This is working state, kept in workspace state
 * while you review. Milestone 4 writes a finished review to the review log.
 */
export interface ReviewState {
  /** File system path of the repo root. */
  repoRoot: string;
  branch: string;
  /** The ref you compare against, such as origin/main. */
  base: string;
  /** The commit where the branch left the base. */
  mergeBase: string;
  startedAt: string;
  files: ChangedFile[];
  /** Paths of files you marked as viewed. */
  viewed: string[];
  order: OrderMode;
  seed: number;
}
