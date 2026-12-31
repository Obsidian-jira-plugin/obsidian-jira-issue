---
sidebar_position: 4
---
# Advanced configuration
Other plugin settings.

## Cache time
To render issues faster and reduce network usage, the plugin uses an in-memory cache.

The cache stores the issues data and the JQL search results.
When a component is rendered, the plugin first checks the cache and only requests the data from the Jira server if it isn't there.

Cached items expire after the cache time, so that issue status and search results are downloaded again periodically. The default value is `15m`.

Failed requests are kept for 1 minute only (or the cache time, if it is shorter). After that, issues, searches and counts are requested again the next time they are rendered, for example when the note is reopened or a search is refreshed.

The value uses the syntax of the [JavaScript library ms](https://github.com/vercel/ms#readme).

Examples

|Example|Description|
|-|-|
|`5s`|5 seconds|
|`1m`|1 minute|
|`2h`|2 hours|
|`1d`|1 day|

## Request timeout
How long the plugin waits for Jira to answer a request. After that the request counts as failed, and issues, searches and counts show the last data loaded successfully, marked with a `!`. Without a timeout, a request sent on a connection that stopped working (for example right after switching VPN) could stay on "Loading ..." forever.

The default value is `20s`. It uses the same syntax as the cache time, except that a number without unit means seconds. Values under 1 second are raised to 1 second, and values over about 25 days are lowered to that, the longest delay a timer supports. Increase it if large searches on a slow Jira server time out.

## Saved issue data
To keep showing issues, searches and counts when Jira can't be reached, the plugin saves the last data it loaded successfully in `issues-cache.json`, in the plugin folder of your vault.

This file contains Jira data: issue keys, summaries and statuses, and for search tables the fields shown by their columns (for example descriptions, if the table has a description column). People are saved by display name only. Since the file is part of the vault, it is synced and backed up together with it.

The file also keeps the custom field names of each account, so that after an offline start, custom field columns given by name (`$Story Points`) still show the saved values. They are only used for the Jira host they were loaded from, and are replaced when the names are loaded again. The file is only rewritten when the names have changed. All custom field names of an account are kept: on a Jira with thousands of custom fields, this takes about 100 KB.

Entries that could not be refreshed for 30 days are dropped (not the custom field names), the file keeps at most 500 entries (not counting the custom field names), and entries of removed accounts are dropped too. The `Clear cache` command empties the file. The custom field names are loaded from Jira right after that and saved again.

## Debug mode
To help you debug authentication problems and include useful information in GitHub issues, the plugin can write more debug information to the Obsidian.md console.

The `Log data request and responses` option logs all requests and responses exchanged with the Jira server to the console. The `Log images requests and responses` option does the same for the requests that fetch images. Successful requests are logged at the Verbose level, so turn on Verbose in the console's level filter to see them.
