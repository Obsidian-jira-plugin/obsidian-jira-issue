---
sidebar_position: 1
---
# API Introduction

The plugin exposes an API that other plugins with JavaScript access can use.

Compatible plugins include:
- [Dataview](https://github.com/blacksmithgu/obsidian-dataview)
- [Templater](https://github.com/SilentVoid13/Templater)
- [Obsidian Chart](https://github.com/phibr0/obsidian-charts)

You can access the API through the plugin reference
```js
this.app.plugins.plugins['obsidian-jira-issue'].api
```

or the global variable:
```js
$ji
```


## API Categories

The API is divided into categories to make it easier to navigate.

### API Category - [Base](/docs/api/api-base)
This category contains all the functions that access the Jira API directly.

Responses are cached to reduce network load.

- [`$ji.base.getIssue(issueKey: string, options: { fields?: string[], account?: IJiraIssueAccountSettings } = {})`](/docs/api/api-base#getIssue)
- [`$ji.base.getSearchResults(query: string, options: { limit?: number, offset?: number, fields?: string[], account?: IJiraIssueAccountSettings } = {})`](/docs/api/api-base#getSearchResults)
- [`$ji.base.getSearchCount(query: string, options: { account?: IJiraIssueAccountSettings } = {})`](/docs/api/api-base#getSearchCount)
- [`$ji.base.getDevStatus(issueId: string, options: { account?: IJiraIssueAccountSettings } = {})`](/docs/api/api-base#getDevStatus)
- [`$ji.base.getBoards(projectKeyOrId: string, options: { limit?: number, offset?: number, account?: IJiraIssueAccountSettings } = {})`](/docs/api/api-base#getBoards)
- [`$ji.base.getSprint(sprintId: number, options: { account?: IJiraIssueAccountSettings } = {})`](/docs/api/api-base#getSprint)
- [`$ji.base.getSprints(boardId: number, options: { limit?: number, offset?: number, state?: ESprintState[], account?: IJiraIssueAccountSettings } = {})`](/docs/api/api-base#getSprints)
- [`$ji.base.getLoggedUser(account: IJiraIssueAccountSettings = null)`](/docs/api/api-base#getLoggedUser)

### API Category - [Defaulted](/docs/api/api-defaulted)
This category contains a few functions that access the Jira API directly.

The difference from the [Base](#api-category---base) section is the format of the response: every field is set to a default value when the Jira API response is missing data. This makes the data easier to access, because you don't need to check whether the fields exist.

Responses are cached to reduce network load.


- [`$ji.defaulted.getIssue(issueKey: string, options: { fields?: string[], account?: IJiraIssueAccountSettings } = {})`](/docs/api/api-defaulted#getIssue)
- [`$ji.defaulted.getSearchResults(query: string, options: { limit?: number, offset?: number, fields?: string[], account?: IJiraIssueAccountSettings } = {})`](/docs/api/api-defaulted#getSearchResults)

### API Category - [Macro](/docs/api/api-macro)

This category contains functions that make a few Jira API calls to get more advanced information. They help you get to some data in a few steps.

To request more of these functions, open an issue on GitHub.

Responses are cached to reduce network load.

- [`$ji.macro.getActiveSprint(projectKeyOrId: string)`](/docs/api/api-macro#getActiveSprint)
- [`$ji.macro.getActiveSprintName(projectKeyOrId: string)`](/docs/api/api-macro#getActiveSprintName)
- [`$ji.macro.getWorkLogBySprint(projectKeyOrId: string, sprint: IJiraSprint)`](/docs/api/api-macro#getWorkLogBySprint)
- [`$ji.macro.getWorkLogBySprintId(projectKeyOrId: string, sprintId: number)`](/docs/api/api-macro#getWorkLogBySprintId)
- [`$ji.macro.getWorkLogByDates(projectKeyOrId: string, startDate: string, endDate: string = 'now()')`](/docs/api/api-macro#getWorkLogByDates)
- [`$ji.macro.getWorkLogSeriesByUser(projectKeyOrId: string, startDate: string, endDate: string = 'now()')`](/docs/api/api-macro#getWorkLogSeriesByUser)
- [`$ji.macro.getVelocity(projectKeyOrId: string, sprintId: number, storyPointFieldName: string = 'aggregatetimeoriginalestimate')`](/docs/api/api-macro#getVelocity)

### API Category - [Chart](/docs/api/api-chart)

This category contains functions to generate charts using the community plugin [Obsidian-Charts](https://github.com/phibr0/obsidian-charts).

- [`$ji.chart.getWorklogPerDay(projectKeyOrId: string, startDate: string, endDate: string = 'now()')`](/docs/api/api-chart#getWorklogPerDay)
- [`$ji.chart.getWorklogPerUser(projectKeyOrId: string, startDate: string, endDate: string = 'now()', options: { format?: EChartFormat, capacity?: ISeries, hoursPerDay?: number } = {})`](/docs/api/api-chart#getWorklogPerUser)

### API Category - [Account](/docs/api/api-account)

This category contains functions to access the account data stored in this plugin's settings in Obsidian.

- [`$ji.account.getAccountByAlias(alias: string)`](/docs/api/api-account#getAccountByAlias)
- [`$ji.account.getAccountByHost(host: string)`](/docs/api/api-account#getAccountByHost)

### API Category - [Util](/docs/api/api-util)

This category contains generic functions.

- [`$ji.util.clearCache()`](/docs/api/api-util#clearCache)
- [`$ji.util.parseSearchView(text: string)`](/docs/api/api-util#parseSearchView)
