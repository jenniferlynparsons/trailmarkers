# Trailmarkers

A VS Code extension that keeps you company while you review pull requests on a codebase you are still learning.

You check out the PR branch locally, so you have the whole codebase around the change. Trailmarkers walks you through a review checklist, collects labeled notes as you read, and keeps a record of which parts of the codebase you have already reviewed.

## Status

Early scaffold (Milestone 0). The sidebar shows a placeholder tree. The real features arrive in the milestones below.

## Run it locally

1. Clone the repo and open the folder in VS Code.
2. Install dependencies:

   ```sh
   npm install
   ```

3. Press `F5` to open an Extension Development Host window.
4. In that window, select the Trailmarkers icon in the activity bar. The Review sidebar opens.

## Roadmap

### v1: learn the codebase while you review

- [ ] **0. Scaffold** with a hello-world sidebar (code in place; tick after the first F5 run)
- [ ] **1. Checklist sidebar** loaded from a markdown file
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
