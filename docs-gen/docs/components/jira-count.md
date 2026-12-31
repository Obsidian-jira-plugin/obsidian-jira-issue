---
sidebar_position: 3
---
# Jira Count

This fence component inserts a count of the issues that a Jira query finds.

![jira-count1](/img/jira-count1.png)

Use it to monitor the progress of a project or to show statistics on a dashboard note.

With **Use 2025 search api** enabled for the account, the counter shows Jira Cloud's approximate count, which can lag behind recent changes for a short time.

Example:
````
```jira-count
project = REF AND status changed to (Done, "Won't Fix", Archived, "Can't Reproduce", "PM Validated") after -14d
```
````

## Advanced usage

The component accepts these additional attributes:

| Keyword | Description | Default | Values |
| :- | :- | :- | :- |
| `query` | Query to use with Jira to retrieve the results |  | `string` |
| `label` | Message to write near the counter | 'Count' | `string` |
| `account` | Explicitly select an account providing the alias | Try all account by priority | Account alias |

Example:

````
```jira-count
query: status = 'In Progress' order by priority DESC
label: Issues to complete
account: Default
```
````
