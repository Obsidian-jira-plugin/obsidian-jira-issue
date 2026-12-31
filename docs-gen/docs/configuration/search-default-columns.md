---
sidebar_position: 3
---
# Search default columns

This section defines the default columns of the [jira-search component](/docs/components/jira-search).

- Select the column to display from the drop-down menu
- Choose if you want the column to be displayed in compact ![compact-icon](/img/compact-icon.png) or extended ![extended-icon](/img/extended-icon.png) mode
- Sort the columns in the table using the up and down buttons ![up-down-icon](/img/up-down-icon.png)
- Delete the columns using the delete button ![delete-icon](/img/delete-icon.png)
- The `Add Column` button inserts a new column that you can then configure
- The `Reset columns` button restores the default column configuration

:::caution
Custom field columns can't be added from this view at the moment.
:::

## Default columns configuration

The default column configuration is hardcoded in the plugin. Pressing `Reset columns` applies it.

| Column Name | Compact |
|-|-|
| Key | False |
| Summary | False |
| Type | True |
| Created | False |
| Updated | False |
| Reporter | False |
| Assignee | False |
| Priority | True |
| Status | False |
