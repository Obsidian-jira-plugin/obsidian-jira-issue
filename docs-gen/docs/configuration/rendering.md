---
sidebar_position: 2
---
# Rendering

The rendering section of the plugin settings controls how the plugin displays Jira data.

## Default search results limit

This setting sets the default maximum number of search results shown by a `jira-search` fence.
You can override it in the fence with the `limit` attribute.

[Read more...](/docs/components/jira-search)

## Render style

This setting chooses the look of Jira tags, inline issues, and status badges in your notes:

- **Modern (Default):** Designed to match Obsidian themes. Uses refined typography, theme-adaptive borders, and soft pastel status badges that stay readable in light and dark themes. Changes apply immediately in Reading View and Live Preview.
- **Classic:** The legacy style using high-contrast, fully-colored Bulma-inspired badges.

## Color schema

This setting chooses light or dark mode for the plugin components, or lets them follow your Obsidian theme (`Follow Obsidian`, `Light`, `Dark`).

Examples:

![light-mode1](/img/light-mode1.png)

![dark-mode1](/img/dark-mode1.png)

## Issue url to tags {#issue-url-to-tag}

This setting enables the conversion of Jira issue URLs to tags. The plugin looks for URLs of this form:

```
<host>/browse/<issue-key>
<host>/jira/browse/<issue-key>
```

Examples:
```
https://my-project.jira.com/browse/ABCD-1234
https://my-project.atlassian.net/jira/browse/ABCD-1234
```

## Inline issue prefix

This setting defines the prefix that marks inline issues. An inline issue is the prefix followed by the issue key.

Example:
```
JIRA:ABCD-711
```

The default value is `JIRA:`.

If this field is kept empty, inline issues are disabled.

## Copy column template

This setting defines the text copied by the [`COPY_TO_CLIPBOARD`](/docs/components/jira-search#copy-to-clipboard) search column. The default value is `{prefix}{key}`, which copies the issue as an inline issue.

The template can span multiple lines and supports these placeholders: `{prefix}`, `{key}`, `{summary}`, `{status}`, `{type}`, `{priority}`, `{assignee}`, `{reporter}`, `{project}`, `{labels}`, `{url}`. Unknown placeholders are copied unchanged.

If this field is kept empty, the default value is used.

## Date format

This setting defines how dates are shown in `jira-search` tables: the columns `CREATED`, `UPDATED`, `DUE_DATE`, `RESOLUTION_DATE` and `LAST_VIEWED`, and the tooltips of compact columns. It uses [moment.js format tokens](https://momentjs.com/docs/#/displaying/format/). Month and weekday names (`MMM`, `dddd`, ...) follow the language of Obsidian, and so do the digits in languages that write them differently, such as Arabic. The settings show an example of the current format while you type.

| Format | Example |
| :--- | :--- |
| `YYYY-MM-DD` | `2026-11-20` |
| `DD.MM.YYYY` | `20.11.2026` |
| `DD.MM.YYYY HH:mm` | `20.11.2026 09:15` |
| `MMM D, YYYY` | `Nov 20, 2026` |

If this field is kept empty, the date format of your system is used.

## Issue summary maximum width

This setting limits the width of issue summaries in tags. The value is expressed in `rem` and defaults to `20`.

When a summary is wider than the configured limit, it stays on one line and is truncated with an ellipsis. Optional scrolling can reveal the complete text in inline issues, `jira-issue` blocks, and list search results.

## Issue status maximum width

This setting limits the width of issue statuses in tags. The value is expressed in `rem` and defaults to `2`.

Statuses wider than the configured limit use the same truncation and optional scrolling behavior as issue summaries. The issue key and icons always remain fixed.

## Animate overflowing text

This setting enables horizontal scrolling for summaries and statuses that exceed their configured maximum width. It is disabled by default.

The full summary and status remain available as a tooltip. When reduced motion is enabled in the operating system, scrolling stays disabled even when this setting is enabled.

## Show color band

Shows the account's color strip on the left border of inline issues, so you can see which Jira account or organization an issue belongs to.

## Show Jira link

When enabled, the result count text in the footer of `jira-search` tables becomes a link that opens the same JQL search in your Jira instance.

## Status colors

The color of a status tag comes from the status name for a few common statuses (e.g. `In Progress` is blue), otherwise from the status category Jira returns. Custom statuses of your workflow, like `In QA` or `Awaiting Validation`, often end up in the default color.

With **Add status color** you choose the color of a status yourself: enter the status name and pick one of the colors grey, blue, green, yellow or red. Upper and lower case of the name you enter don't matter. If several entries match a status, the first one wins. These colors take precedence over the built-in ones and apply to inline issues, `jira-issue` blocks and the `STATUS` column of `jira-search` tables.

### Any other color

Every status tag carries the status name in a `data-status` attribute. With a [CSS snippet](https://help.obsidian.md/snippets) you can give a status any color. `!important` is needed because the render styles color statuses with more specific rules:

```css
.jira-issue-container .ji-tag[data-status="In QA"] {
    background-color: #8e44ad !important;
    border-color: #8e44ad !important;
    color: #fff !important;
}
```

The status name in the snippet has to match Jira exactly, including upper and lower case.
