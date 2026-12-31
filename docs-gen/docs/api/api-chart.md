---
sidebar_position: 5
---
# API Chart

The period works as for the [worklog macros](/docs/api/api-macro): dates or `now()`, both days included. In `getWorklogPerUser`, the `Days` and `Percentage` formats count in days of work. A day of work is 8 hours (the Jira default), or `options.hoursPerDay` if your Jira is set up otherwise. Without `options.capacity`, the percentage compares the logged time with a full day of work on each day of the period.

## getWorklogPerDay {#getWorklogPerDay}
- `$ji.chart.getWorklogPerDay(projectKeyOrId: string, startDate: string, endDate: string = 'now()')`


## getWorklogPerUser {#getWorklogPerUser}
- `$ji.chart.getWorklogPerUser(projectKeyOrId: string, startDate: string, endDate: string = 'now()', options: { format?: EChartFormat, capacity?: ISeries, hoursPerDay?: number } = {})`

