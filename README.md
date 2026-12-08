# Trailmarkers

A VS Code extension that keeps you company while you review pull requests on a codebase you are still learning.

You check out the PR branch locally, so you have the whole codebase around the change. Trailmarkers walks you through a review checklist, collects labeled notes as you read, and keeps a record of which parts of the codebase you have already reviewed.

## Status

Milestone 1 is in place: a checklist sidebar loaded from a markdown file. The next milestones add the changed-files tree, notes and familiarity.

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
- [ ] **2. Changed-files tree** with viewed marks and ordering options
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
