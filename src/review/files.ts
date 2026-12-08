/**
 * Changed-file logic with no VS Code dependency: diff stats, risk hints,
 * generated-file detection and the review order modes.
 */

export type FileStatus = 'added' | 'modified' | 'deleted' | 'renamed';

export interface ChangedFile {
  /** Path relative to the repo root, with forward slashes. */
  path: string;
  /** For renames, the path before the rename. */
  originalPath?: string;
  status: FileStatus;
  insertions: number;
  deletions: number;
}

export type OrderMode = 'size' | 'risk' | 'shuffle' | 'path';

export const ORDER_MODES: ReadonlyArray<{ mode: OrderMode; label: string; detail: string }> = [
  { mode: 'size', label: 'Most changed first', detail: 'Start with the main piece: the file with the most changed lines.' },
  { mode: 'risk', label: 'Riskiest first', detail: 'Config, auth, secrets, data and concurrency files first.' },
  { mode: 'shuffle', label: 'Shuffled', detail: 'A new random order, so attention runs out in a different place.' },
  { mode: 'path', label: 'By path', detail: 'Alphabetical, the way GitHub lists files.' }
];

/** Counts added and removed lines in a unified diff patch. */
export function countPatchLines(patch: string): { insertions: number; deletions: number } {
  let insertions = 0;
  let deletions = 0;
  for (const line of patch.split(/\r?\n/)) {
    if (line.startsWith('+++') || line.startsWith('---')) {
      continue;
    }
    if (line.startsWith('+')) {
      insertions += 1;
    } else if (line.startsWith('-')) {
      deletions += 1;
    }
  }
  return { insertions, deletions };
}

const GENERATED: RegExp[] = [
  /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|Gemfile\.lock|Cargo\.lock|poetry\.lock|composer\.lock|go\.sum)$/,
  /\.min\.(js|css)$/,
  /\.snap$/,
  /(^|\/)(dist|build|vendor|__generated__|generated)\//,
  /\.(pb|generated)\.\w+$/
];

/** Lock files, build output and snapshots: scan these, don't read every line. */
export function isGenerated(path: string): boolean {
  return GENERATED.some((pattern) => pattern.test(path));
}

const RISK_RULES: ReadonlyArray<{ reason: string; test: (path: string) => boolean }> = [
  {
    reason: 'config or build',
    test: (p) =>
      /(^|\/)(package\.json|Dockerfile|docker-compose[^/]*|Makefile|tsconfig[^/]*\.json)$/.test(p) ||
      /\.(ya?ml|toml|ini|tf|tfvars|gradle)$/.test(p) ||
      /(^|\/)\.env[^/]*$/.test(p) ||
      /\.config\.(js|cjs|mjs|ts|json)$/.test(p) ||
      /(^|\/)\.github\//.test(p)
  },
  { reason: 'auth or access control', test: (p) => /auth(?!or)|login|session|permission|polic(y|ies)|(^|[^a-z])roles?([^a-z]|$)|(^|[^a-z])acls?([^a-z]|$)|access/i.test(p) },
  { reason: 'secrets or crypto', test: (p) => /crypto|secret|token|password|credential|(^|[^a-z])certs?([^a-z]|$)|(^|[^a-z])keys?([^a-z]|$)|keystore/i.test(p) },
  { reason: 'data or queries', test: (p) => /migrat|schema|sql|query|queries|database|(^|\/)db\//i.test(p) },
  { reason: 'concurrency', test: (p) => /worker|queue|(^|[^a-z])jobs?([^a-z]|$)|thread|(^|[^a-z])locks?([^a-z]|$)|mutex|cron|schedul/i.test(p) }
];

/** Path-based hints about why a file deserves extra attention. */
export function riskReasons(path: string): string[] {
  if (isGenerated(path)) {
    return [];
  }
  return RISK_RULES.filter((rule) => rule.test(path)).map((rule) => rule.reason);
}

export function orderFiles(files: ReadonlyArray<ChangedFile>, mode: OrderMode, seed: number): ChangedFile[] {
  const byPath = (a: ChangedFile, b: ChangedFile) => a.path.localeCompare(b.path);
  const size = (f: ChangedFile) => f.insertions + f.deletions;
  // Generated files sink to the bottom in every mode except shuffle.
  const generatedLast = (a: ChangedFile, b: ChangedFile) => Number(isGenerated(a.path)) - Number(isGenerated(b.path));

  switch (mode) {
    case 'path':
      return [...files].sort(byPath);
    case 'size':
      return [...files].sort((a, b) => generatedLast(a, b) || size(b) - size(a) || byPath(a, b));
    case 'risk':
      return [...files].sort(
        (a, b) =>
          generatedLast(a, b) ||
          riskReasons(b.path).length - riskReasons(a.path).length ||
          size(b) - size(a) ||
          byPath(a, b)
      );
    case 'shuffle':
      return shuffle([...files].sort(byPath), seed);
  }
}

export function newSeed(): number {
  return Math.floor(Math.random() * 0x100000000);
}

/** Fisher-Yates with a seeded generator, so the order stays put until you reshuffle. */
function shuffle<T>(items: T[], seed: number): T[] {
  const random = mulberry32(seed);
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
