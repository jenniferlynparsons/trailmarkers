# Review checklist

Edit this file to change your checklist. Each `##` heading becomes a section, and each list item becomes a checkbox. Start an item with a bold phrase to give it a short label; the rest of the line shows when you hover over it.

## Before you read the diff

- **Set the bar.** Approve once the change clearly improves overall code health, even if it isn't perfect.
- **Check the size.** About 100 lines is fine and 1,000 is too large. If it's too big, ask for a split or give design feedback fast.
- **Check you're the right reviewer.** If part of the change needs a specialist (security, concurrency, privacy, accessibility, i18n), say so and pull one in.

## Read in a deliberate order

- **Read the description.** Ask whether the change should exist at all. If not, say so right away.
- **Start with the main piece.** Review the file with the most logic change first, then the rest in a sensible order. Sometimes read the tests first.
- **Open the surrounding code.** Look at the whole file and the code around it, not only the changed lines.
- **Understand every human-written line.** If you can't follow it, future readers can't either. Ask the author to clarify.
- **Vary your starting point.** Files read last get less attention. Start from the riskiest file or the bottom sometimes.

## What to look for

- **Design.** Do the pieces fit? Does it belong here? Is now the right time?
- **Functionality.** Does it do what's intended, and is that good for users? Think through edge cases and concurrency.
- **Complexity.** Can you understand it quickly? Is it built for needs that don't exist yet?
- **Tests.** Would they fail if the code broke? Are they simple and free of false positives?
- **Naming and comments.** Names are clear and short. Comments say why, not what.
- **Style.** Follow the style guide. Mark your own preferences as "Nit:".
- **Docs.** Were the docs updated if build, test, usage or release behavior changed?
- **Config and build files.** Give them extra attention; they tend to get less useful feedback.
- **Security.** Trace data from sources to sinks. Check validation, parameterized queries, server-side authorization and hardcoded secrets.
- **UI changes.** Ask for a demo if you can't judge from the code.

## Writing comments

- **Comment on the code, not the person.** Write "this adds complexity without a benefit I can see," not "why did you...".
- **Explain why.** Give your reasoning, not only a directive.
- **Label severity.** Use issue, suggestion, question, nit or praise. Unlabeled comments tend to be treated as required.
- **Pair each issue with a suggestion.** Use a question if you aren't sure there's a problem.
- **Praise specifically.** One sincere, specific praise. Skip filler.
- **Read or run it before asking.** Don't ask questions only to educate yourself.

## Finishing

- **Give a clear verdict.** Say what's blocking and what isn't.
- **Make your approval mean something.** It should mean "meets our standards."
- **Don't approve changes that make code health worse.**
