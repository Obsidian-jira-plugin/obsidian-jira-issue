---
sidebar_position: 2
---
# API Base

This category contains all the functions to directly access the Jira API. You can find all the api description at the [official documentation page](https://developer.atlassian.com/cloud/jira/platform/rest).

The responses are cached in order to reduce the network load. You can clean the cache using [dedicated api](/docs/api/api-util#clearCache) or the [command](/docs/components/commands#clear-cache).

## getIssue {#getIssue}
- `$ji.base.getIssue(issueKey: string, options: { fields?: string[], account?: IJiraIssueAccountSettings } = {})`

Retrieve all details related to an issue based on the key. Use the parameter `options.fields` to specify the list of fields you need, in order to reduce the Jira and network load.

| Parameter | Required | Type | Default value | Description |
|-|-|-|-|-|
| issueKey | True | `string` | - | Id or Key of the issue to retrieve |
| options.fields | False | `string[]` | Most of the fields | List of fields to retrieve |
| options.account | False | `IJiraIssueAccountSettings` | Automatically detect | Jira account to use. Use the [util api](/docs/api/api-util) to retrieve an account object. |

Return value type: [`Promise<IJiraIssue>`](https://github.com/Obsidian-jira-plugin/obsidian-jira-issue/blob/master/src/interfaces/issueInterfaces.ts)

## getSearchResults {#getSearchResults}
- `$ji.base.getSearchResults(query: string, options: { limit?: number, offset?: number, fields?: string[], account?: IJiraIssueAccountSettings } = {})`

Execute a JQL query to get all the matching issues.

| Parameter | Required | Type | Default value | Description |
|-|-|-|-|-|
| query | True | `string` | - | JQL query to find the issues |
| options.limit | False | `number > 0` | Configured in Settings | Maximum number of issue to extract |
| options.offset | False | `number >= 0` | 0 | Number of matching issues to skip, to get the next pages. Rounded down to a whole number; `Infinity` is refused |
| options.fields | False | `string[]` | Most of the fields | List of fields to retrieve |
| options.account | False | `IJiraIssueAccountSettings` | Automatically detect | Jira account to use. Use the [util api](/docs/api/api-util) to retrieve an account object. |

Return value type: [`Promise<IJiraSearchResults>`](https://github.com/Obsidian-jira-plugin/obsidian-jira-issue/blob/master/src/interfaces/issueInterfaces.ts)

With **Use 2025 search api** enabled for the account, Jira doesn't return `total` in the search results. Use [getSearchCount](#getSearchCount) to get the number of matching issues. This API has no offset of its own, so `options.offset` is reached by skipping that many issues in pages that contain only the key, before the requested page is fetched. A large offset takes several light requests, about one per 5000 skipped issues.

Jira may return fewer issues than `options.limit`. To get the next page, increase the offset by the number of issues returned (`searchResults.issues.length`), not by the limit. With the 2025 search API, an offset past the last matching issue gives no issues and `isLast: true`. Without it, compare the offset with `total` instead, as `isLast` isn't set.

With the 2025 search API, every call skips again from the first matching issue. Reading many pages one after the other therefore takes more and more requests: prefer a larger `options.limit` and fewer pages.

## getSearchCount {#getSearchCount}
- `$ji.base.getSearchCount(query: string, options: { account?: IJiraIssueAccountSettings } = {})`

Get the number of issues matching a JQL query, without loading the issues. Works with both search APIs. With **Use 2025 search api**, the number comes from Jira Cloud's approximate count, which can lag behind recent changes for a short time.

| Parameter | Required | Type | Default value | Description |
|-|-|-|-|-|
| query | True | `string` | - | JQL query to count the issues |
| options.account | False | `IJiraIssueAccountSettings` | Automatically detect | Jira account to use. Use the [util api](/docs/api/api-util) to retrieve an account object. |

Return value type: `Promise<number>`

## getDevStatus {#getDevStatus}
- `$ji.base.getDevStatus(issueId: string, options: { account?: IJiraIssueAccountSettings } = {})`

Retrieve the pull requests open/merged/declined related to a user story.

This API works only if the version control software has been connected to your Jira account using OAuth2.
To check your the list of Authorized Application go to [`Profile > Tools > View OAuth Access Tokens`](https://community.atlassian.com/t5/Jira-questions/Where-does-JIRA-s-Authorized-Application-s-list-information/qaq-p/602471).

| Parameter | Required | Type | Default value | Description |
|-|-|-|-|-|
| issueId | True | `string` | - | Issue ID. The id can be found using the [getIssue](/docs/api/api-base#getIssue) API. |
| options.account | False | `IJiraIssueAccountSettings` | Automatically detect | Jira account to use. Use the [util api](/docs/api/api-util) to retrieve an account object. |

Return value type: [`Promise<IJiraDevStatus>`](https://github.com/Obsidian-jira-plugin/obsidian-jira-issue/blob/master/src/interfaces/issueInterfaces.ts)

## getBoards {#getBoards}
- `$ji.base.getBoards(projectKeyOrId: string, options: { limit?: number, offset?: number, account?: IJiraIssueAccountSettings } = {})`

Retrieve list of boards associated to a project.

| Parameter | Required | Type | Default value | Description |
|-|-|-|-|-|
| projectKeyOrId | True | `string` | - | Project key or numeric id |
| options.limit | False | `number > 0` | Configured in Settings | Maximum number of boards to extract |
| options.account | False | `IJiraIssueAccountSettings` | Automatically detect | Jira account to use. Use the [util api](/docs/api/api-util) to retrieve an account object. |

Return value type: [`Promise<IJiraBoard[]>`](https://github.com/Obsidian-jira-plugin/obsidian-jira-issue/blob/master/src/interfaces/issueInterfaces.ts)

## getSprint {#getSprint}
- `$ji.base.getSprint(sprintId: number, options: { account?: IJiraIssueAccountSettings } = {})`

Retrieve a sprint by its id.

| Parameter | Required | Type | Default value | Description |
|-|-|-|-|-|
| sprintId | True | `number` | - | Sprint numeric id |
| options.account | False | `IJiraIssueAccountSettings` | Automatically detect | Jira account to use. Use the [util api](/docs/api/api-util) to retrieve an account object. |

Return value type: [`Promise<IJiraSprint>`](https://github.com/Obsidian-jira-plugin/obsidian-jira-issue/blob/master/src/interfaces/issueInterfaces.ts)

## getSprints {#getSprints}
- `$ji.base.getSprints(boardId: number, options: { limit?: number, offset?: number, state?: ESprintState[], account?: IJiraIssueAccountSettings } = {})`

Retrieve list of sprints associated to a board.

| Parameter | Required | Type | Default value | Description |
|-|-|-|-|-|
| boardId | True | `number` | - | Board numeric id |
| options.limit | False | `number > 0` | Configured in Settings | Maximum number of sprints to extract |
| options.account | False | `IJiraIssueAccountSettings` | Automatically detect | Jira account to use. Use the [util api](/docs/api/api-util) to retrieve an account object. |

Return value type: [`Promise<IJiraSprint[]>`](https://github.com/Obsidian-jira-plugin/obsidian-jira-issue/blob/master/src/interfaces/issueInterfaces.ts)

## getLoggedUser {#getLoggedUser}
- `$ji.base.getLoggedUser(account: IJiraIssueAccountSettings = null)`

Retrieve information related to the user associated to the credentials configured in the plugin settings.

| Parameter | Required | Type | Default value | Description |
|-|-|-|-|-|
| account | True | `IJiraIssueAccountSettings` | - | Jira account to use. Use the [util api](/docs/api/api-util) to retrieve an account object. |

Return value type: [`Promise<IJiraUser>`](https://github.com/Obsidian-jira-plugin/obsidian-jira-issue/blob/master/src/interfaces/issueInterfaces.ts)
