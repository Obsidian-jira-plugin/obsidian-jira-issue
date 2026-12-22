---
sidebar_position: 4
---
# API Macro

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
