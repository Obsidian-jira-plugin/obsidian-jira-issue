---
sidebar_position: 4
---
# Inline Issue

Inline issues insert a reference to a Jira issue into the text of your note, without a dedicated fence block.

You can add them inside paragraphs, headings, bullet lists, checkbox lists and fence blocks.

Example:

![inlineIssues](/img/inlineIssues.png)

Syntax:
````
With inline issue you can insert an issue like JIRA:OPEN-351 inside your text.
The plugin will detect urls like https://jira.secondlife.com/browse/OPEN-352 and render the issue as tags.
- [ ] Issue can be extended JIRA:OPEN-353 with the summary
- [x] Or compact JIRA:-OPEN-354 without the summary
- [ ] JIRA:-OPEN-355 use the `-` symbol before the issue key to make it compact
```
The plugin searches inside the note for those patterns and replace them
JIRA:-OPEN-356
```
````

## How to use it

The plugin renders an inline issue when it finds the "inline issue prefix" followed by an issue key in the note.

The default prefix is `JIRA:`. You can change it in the configuration.
[See more](/docs/configuration/rendering#inline-issue-prefix)

The plugin can also render an issue tag from just the URL of the issue on your Jira server.

Example:
```
https://my-project.jira.com/browse/ABCD-1234
```

You can turn this on in the plugin settings. [See more](/docs/configuration/rendering#issue-url-to-tag)

### Compact mode

An inline issue shows its:
- Type icon
- Key
- Summary
- Status

Compact mode hides the summary, so the tag is shorter and takes less space in the note.

To use compact mode, put a `-` symbol between the prefix and the issue key.

Example:

```
Non compact mode: JIRA:AAA-123
Compact mode: JIRA:-AAA-123
```

For URLs, put a `-` before the URL.

Example:
```
Non compact mode: https://my-project.jira.com/browse/ABCD-1234
Compact mode: -https://my-project.jira.com/browse/ABCD-1234
```

### Overflow & Animated Scrolling

So that inline tags fit into sentences, bullet points and tables without breaking the layout:
- Summaries and statuses longer than the configured maximum width (e.g. `20rem` for summaries, `2rem` for statuses) stay on a single line.
- When `Animate overflowing text` is enabled, overflowing text scrolls horizontally to reveal the complete summary or status.
- The tooltip always shows the full summary and status.
- The animation is disabled by default. It also remains disabled when your operating system has *Reduced Motion* enabled, leaving text truncated with an ellipsis (`...`).

### Account Color Bands

When multiple Jira accounts are configured and `Show color band` is enabled, each inline issue tag has a vertical stripe on its left edge in the account's configured accent color.
