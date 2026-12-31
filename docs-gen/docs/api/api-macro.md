---
sidebar_position: 4
---
# API Macro

The worklog functions take a period: `startDate` and `endDate` are dates such as `2026-12-01`, or `now()` for today (the default end). Both days are included. Other JQL functions such as `startOfWeek()` can't be used, because the plugin itself picks the worklogs of the period. Compute the date in your script instead, for example with `moment().startOf('week').format('YYYY-MM-DD')`. The functions read all matching issues and all their worklogs, not only the first page. Time is summed exactly as logged (`timeSpentSeconds`). People are grouped by user name on Jira Server / Data Center and by display name on Jira Cloud, so two Cloud users with the same name count as one.

## getActiveSprint {#getActiveSprint}
- `$ji.macro.getActiveSprint(projectKeyOrId: string)`


## getActiveSprintName {#getActiveSprintName}
- `$ji.macro.getActiveSprintName(projectKeyOrId: string)`


## getWorkLogBySprint {#getWorkLogBySprint}
- `$ji.macro.getWorkLogBySprint(projectKeyOrId: string, sprint: IJiraSprint)`


## getWorkLogBySprintId {#getWorkLogBySprintId}
- `$ji.macro.getWorkLogBySprintId(projectKeyOrId: string, sprintId: number)`


## getWorkLogByDates {#getWorkLogByDates}
- `$ji.macro.getWorkLogByDates(projectKeyOrId: string, startDate: string, endDate: string = 'now()')`


## getWorkLogSeriesByUser {#getWorkLogSeriesByUser}
- `$ji.macro.getWorkLogSeriesByUser(projectKeyOrId: string, startDate: string, endDate: string = 'now()')`


## getVelocity {#getVelocity}
- `$ji.macro.getVelocity(projectKeyOrId: string, sprintId: number, storyPointFieldName: string = 'aggregatetimeoriginalestimate')`
