---
sidebar_position: 3
---
# API Defaulted

This category contains a few functions that access the Jira API directly.

The difference from the [Base](/docs/api/api-base) section is the format of the response: every field is set to a default value when the Jira API response is missing data. This makes the data easier to access, because you don't need to check whether the fields exist.

Responses are cached to reduce network load. You can clear the cache with the [dedicated API](/docs/api/api-util#clearCache) or the [command](/docs/components/commands#clear-cache).

## getIssue {#getIssue}
- `$ji.defaulted.getIssue(issueKey: string, options: { fields?: string[], account?: IJiraIssueAccountSettings } = {})`

Read [$ji.base.getIssue](/docs/api/api-base#getIssue)

## getSearchResults {#getSearchResults}
- `$ji.defaulted.getSearchResults(query: string, options: { limit?: number, offset?: number, fields?: string[], account?: IJiraIssueAccountSettings } = {})`

Read [$ji.base.getSearchResults](/docs/api/api-base#getSearchResults)
