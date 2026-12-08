# Trailmarkers

A VS Code extension that keeps you company while you review pull requests on a codebase you are still learning.

You check out the PR branch locally, so you have the whole codebase around the change. Trailmarkers walks you through a review checklist, collects labeled notes as you read, and keeps a record of which parts of the codebase you have already reviewed.

## Status

Milestones 1 and 2 are in place: a checklist sidebar loaded from markdown, and a changed-files tree with viewed marks and ordering. The next milestones add labeled notes and familiarity.

## Run it locally

1. Clone the repo and open the folder in VS Code.
2. Install dependencies:

   ```sh
   npm install
   ```

3. Press `F5` to open an Extension Development Host window.
4. In that window, select the Trailmarkers icon in the activity bar. The Checklist sidebar opens.

To run the tests:

```sh
npm test
```

## Reviewing a branch

1. Check out the PR branch, for example with `gh pr checkout 123`.
2. In the **Changed Files** view, select **Start Review**.
3. Trailmarkers finds the base branch, fetches it so it's current, and lists every file the branch changed since it left the base.
4. Select a file to open its diff. The right side is the real file, so go-to-definition and search work while you read.
5. Tick a file's checkbox when you've reviewed it. The view title shows how many you've viewed.

Choose an order with the list icon:

- **Most changed first** (the default): start with the main piece.
- **Riskiest first**: files whose paths suggest config, auth, secrets, data or concurrency come first. Hover over a file to see why.
- **Shuffled**: a new random order each time you pick it, so your attention runs out in a different place.
- **By path**: alphabetical, the way GitHub lists files.

Lock files, minified files, snapshots and build output are marked "generated" and sink to the bottom.

### Base branch

Trailmarkers tries `origin/main`, `origin/master`, `main` and `master`, in that order. Use **Change Base Branch** (the compare icon) to pick another one for this review, or set `trailmarkers.baseBranch` to always use one. Turn off `trailmarkers.fetchBaseOnStart` to skip the fetch.

If you switch branches during a review, the view warns you. Refresh the review after new commits land on the branch; your viewed marks carry over for files that are still in the list.

## Your checklist

The first time it runs, Trailmarkers copies a built-in checklist to its own storage. Select the pencil icon in the Checklist sidebar (or run **Trailmarkers: Edit Checklist**) to open and change it. The sidebar updates when you save.

To keep your checklist somewhere else, such as a notes folder, set `trailmarkers.checklistPath` to the file's path. `~` means your home folder.

The format is plain markdown:

```markdown
## Section name

- **Short label.** Longer detail that shows when you hover.
- An item without a bold label uses the whole line.
```

Each section shows how many items you've ticked. Ticks are saved for each repo. Select the clear icon to clear them for the next review.

## Roadmap

### v1: learn the codebase while you review

- [x] **0. Scaffold** with a hello-world sidebar
- [x] **1. Checklist sidebar** loaded from a markdown file
- [x] **2. Changed-files tree** with viewed marks and ordering options
- [ ] **3. Labeled notes** (issue, suggestion, question, nit, praise) written to a review markdown file
- [ ] **4. Familiarity counts and summary draft**

### v2: make it fun

- **Fog-of-war map.** The codebase starts dark and lights up as you review it.
- **Sticker book.** Collect stamps for areas you have reviewed and lenses you have used, with a few hidden ones to discover.

## How it stores data

Everything stays local, in plain files:

- The checklist is a markdown file that you edit.
- Each review writes its notes to its own markdown file.
- Each finished review adds one line to an append-only review log. Familiarity, the map and the stickers are all computed from that log.
