---
sidebar_position: 2
---
# Jira Search

This fence component inserts a table with the results of a Jira query.
Write the query in JQL, as described in the official JQL documentation.

## Basic usage

In the simplest case, put the query directly in the fence. Example:

````
```jira-search
resolution = Unresolved AND assignee = currentUser() AND status = 'In Progress' order by priority DESC
```
````

You can configure the table columns in the settings. [See more](/docs/configuration/search-default-columns)

## Advanced usage

Each jira-search fence can set how its results are rendered with these keywords:

| Keyword | Description | Default | Values |
| :- | :- | :- | :- |
| `type` | Rendering mode of the search results | `TABLE` | `TABLE` or `LIST` |
| `query` | Query to use with Jira to retrieve the results |  |  |
| `limit` | Maximum number of items to display | Use value from settings | Integer number |
| `columns` | List of columns to render ([Available columns](#standard-fields)) | Use value from settings | Comma separated list |
| `account` | Explicitly select an account providing the alias | Try all account by priority | Account alias |

Example:

````
```jira-search
type: TABLE
query: status = 'In Progress' order by priority DESC
limit: 15
columns: KEY, SUMMARY, -ASSIGNEE, -REPORTER, STATUS
account: Default
```
````

## Standard fields

The plugin can show these Jira standard fields as columns:

```
KEY, SUMMARY, DESCRIPTION, TYPE, CREATED, UPDATED, REPORTER, ASSIGNEE, PRIORITY, STATUS, DUE_DATE,
RESOLUTION, RESOLUTION_DATE, PROJECT, ENVIRONMENT, LABELS, FIX_VERSIONS, COMPONENTS,
AGGREGATE_TIME_ESTIMATE, AGGREGATE_TIME_ORIGINAL_ESTIMATE, AGGREGATE_TIME_SPENT,
TIME_ESTIMATE, TIME_ORIGINAL_ESTIMATE, TIME_SPENT, AGGREGATE_PROGRESS, PROGRESS, LAST_VIEWED,
DEV_STATUS
```

- Column names are case insensitive
- A column that starts with `-` uses compact mode

Example:
````
```jira-search
query: status = 'In Progress' order by priority DESC
columns: key, -key, type, -type, reporter, -reporter, created, -created
```
````
![Compact Columns](/img/compactColumns.png)

## Custom fields & Epic / Parent Aliases

To insert Jira non-standard fields (custom fields), use the `$` symbol followed by the custom field name or ID number.

Example:
````
```jira-search
query: status = 'In Progress' order by priority DESC
columns: key, summary, $Epic Link, $Global Rank, $12313422, -$12313499
```
````

### Several fields with the same name

Jira allows several custom fields with the same name, e.g. one "Story Points" field per project type. Names that differ only in case, like "Story Points" and "Story points", count as the same name, as columns find names in any case. A column given by such a name shows only one of these fields. Its header is underlined with dots, and its tooltip lists the ids of all fields with this name and tells which one the column shows.

To pick a field, use its id instead of the name, e.g. `$10653`. The column suggestions list these ids after the name.

### Built-in Epic & Parent Aliases

The plugin has aliases for Epic and Parent relationships that work on both Jira Cloud and Jira Server / Data Center:

| Alias | Description | Resolution Strategy |
| :- | :- | :- |
| `$Epic Link` or `$Epic Name` | Displays the Epic the issue belongs to as a colorized clickable pill | Automatically queries the Jira Cloud `parent` (if type is Epic) or Jira Server custom fields (`customfield_XXXXX`). |
| `$Parent` or `$Parent Link` | Displays the parent issue (for subtasks or hierarchy levels) | Resolves the Jira `parent` field and falls back to Epic links. |

- If compact mode (`-$Epic Link`) is used, only the Epic key is rendered in a pill badge.
- When an Epic has a color in Jira, the pill uses that color.
- If the issue is a subtask whose direct parent is inside an Epic, the plugin recursively resolves the parent hierarchy.

## Link to notes
In `jira-search` tables, the special column `NOTES` shows all the notes that start with the issue key.

Example:
````
```jira-search
query: status = 'In Progress' order by priority DESC
columns: key, summary, status, notes
```
````

![Notes Column](/img/notesColumn.png)

Use this column to connect issues with your notes about them. The note title must start with the issue key, but it can contain other text after the key.
Examples:
```
AAA-123
AAA-123 User story summary
AAA-123 Custom string
```
If there are no notes, the column shows a `➕` button that creates a new note directly from the table.

By default the new note is empty, is named after the issue key (for example `AAA-123.md`) and is created in Obsidian's default location for new notes. In the plugin settings, section **Notes column**, you can change this:

- **Path for new notes:** where the new note is created, relative to the vault root. Placeholders: `{key}` (for example `AAA-123`, required) and `{project}` (for example `AAA`). Missing folders are created. The `.md` extension is optional.
- **Template for new notes:** the content of this note is copied into the new note, for example `Templates/Jira issue`. The `.md` extension is optional. The template is copied as is, template variables are not replaced.

Besides the notes whose name starts with the issue key, the column also shows the note at this path. This way you can use your own naming scheme. Examples:

| Path for new notes | Note of `AAA-123` |
| :--- | :--- |
| *(empty)* | `AAA-123.md` in the default location for new notes |
| `Jira/{key}` | `Jira/AAA-123.md` |
| `Tickets/{project}/TT- {key}` | `Tickets/AAA/TT- AAA-123.md` |

### Frontmatter

You can also access the frontmatter section of the linked notes using the [jsonpath](https://github.com/dchester/jsonpath) syntax after the column `NOTES`. Example:

```jira-search
query: status = 'In Progress' order by priority DESC
columns: key, notes, notes.title, notes.status, notes.tags, notes.tags[0], notes..book[?(@.price<30 && @.category=="fiction")]
```

Filters can compare values of the current element (`@.price<30`), but they can't call functions such as `@.title.startsWith("A")` or refer to the root (`$`). Such a filter shows `Invalid path` in the cells of notes that have the filtered key; hover over it for the reason. In notes without that key, the cell stays empty.

## Copy to clipboard
The special column `COPY_TO_CLIPBOARD` adds a copy button to each row. By default it copies the issue as an [inline issue](inline-issue) (for example `JIRA:AAA-123`), ready to paste into any note.

````
```jira-search
query: status = 'In Progress' order by priority DESC
columns: copy_to_clipboard, key, summary, status
```
````

The copied text can be changed in the settings with the `Copy column template` option. Available placeholders: `{prefix}` (the inline issue prefix), `{key}`, `{summary}`, `{status}`, `{type}`, `{priority}`, `{assignee}`, `{reporter}`, `{project}`, `{labels}`, `{url}`.

Example: `- {prefix}{key} {summary}` copies `- JIRA:AAA-123 User story summary`.

The template can span multiple lines; the line breaks are copied too.

## Footer

The footer of each search table shows:
- Total results of the query
- Alias of the account used
- Last execution date
- Refresh results button

![searchFooter](/img/searchFooter.png)
