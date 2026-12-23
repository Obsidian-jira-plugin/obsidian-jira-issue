import { ESprintState, IJiraIssue, IJiraSprint, IJiraWorklog, ISeries } from "../interfaces/issueInterfaces"
import API from "./api"
import { isoDay, moment } from "../moment"
import { getIssueWorklogs } from "./apiBase"

// Jira returns at most this many issues per page of a search
const SEARCH_PAGE_SIZE = 100
// A query matching more issues is most likely not what was meant
const MAX_SEARCHED_ISSUES = 10000

// A day of a period, e.g. 2026-12-18: a date, or now() for today. Other JQL functions can't be
// used, as the worklogs of the period are picked here and only Jira could compute them
export function periodDay(date: string): string {
    // Not a valid date, e.g. 18/12/2026, would be sent as "Invalid date"
    if (typeof date === 'string' && /^\d/.test(date) && moment(date).isValid()) {
        return isoDay(date)
    }
    if (typeof date === 'string' && /^now\(\)$/i.test(date.trim())) {
        return isoDay(moment())
    }
    throw new Error(`A period needs dates or now(), not ${date === undefined ? 'no date' : JSON.stringify(date)}`)
}

// The day of a worklog as Jira counts it for worklogDate: Jira gives the start in the time zone of the user
export function worklogDay(worklog: IJiraWorklog): string {
    return /^\d{4}-\d{2}-\d{2}/.exec(worklog.started || '')?.[0] || isoDay(worklog.started)
}

// The person of a worklog: the user name on Jira Server, which Jira Cloud no longer gives, so the display name there
export function worklogAuthor(worklog: IJiraWorklog): string {
    return worklog.author?.name || worklog.author?.displayName || ''
}

// All issues matching the query, page by page
async function searchAllIssues(query: string, fields: string[]): Promise<IJiraIssue[]> {
    const issues: IJiraIssue[] = []
    for (;;) {
        const page = await API.base.getSearchResults(query, { limit: SEARCH_PAGE_SIZE, offset: issues.length, fields })
        issues.push(...page.issues)
        // The 2025 search API tells the last page, the older one the total
        if (page.issues.length === 0 || page.isLast === true || (typeof page.total === 'number' && issues.length >= page.total)) {
            return issues
        }
        if (issues.length >= MAX_SEARCHED_ISSUES) {
            throw new Error(`More than ${MAX_SEARCHED_ISSUES} issues match: ${query}`)
        }
    }
}

export async function getActiveSprint(projectKeyOrId: string): Promise<IJiraSprint> {
    const boards = await API.base.getBoards(projectKeyOrId, { limit: 1 })
    if (boards.length > 0) {
        const sprints = await API.base.getSprints(boards[0].id, { state: [ESprintState.ACTIVE], limit: 1 })
        if (sprints.length > 0) {
            return sprints[0]
        }
    }
    return null
}

export async function getActiveSprintName(projectKeyOrId: string): Promise<string> {
    const sprint = await API.macro.getActiveSprint(projectKeyOrId)
    return sprint ? sprint.name : ''
}

export async function getWorkLogBySprint(projectKeyOrId: string, sprint: IJiraSprint): Promise<IJiraWorklog[]> {
    return await getWorkLogByDates(projectKeyOrId, sprint.startDate, sprint.endDate)
}

export async function getWorkLogBySprintId(projectKeyOrId: string, sprintId: number): Promise<IJiraWorklog[]> {
    const sprint = await API.base.getSprint(sprintId)
    return await getWorkLogByDates(projectKeyOrId, sprint.startDate, sprint.endDate)
}

// The worklogs of the issues of the project, from the start to the end day, both included
export async function getWorkLogByDates(projectKeyOrId: string, startDate: string, endDate = 'now()'): Promise<IJiraWorklog[]> {
    const firstDay = periodDay(startDate)
    const lastDay = periodDay(endDate)
    const issues = await searchAllIssues(
        `project = "${projectKeyOrId}" AND worklogDate >= ${firstDay} AND worklogDate <= ${lastDay}`,
        ['worklog'])
    const worklogs: IJiraWorklog[] = []
    for (const issue of issues) {
        let issueWorklogs = issue.fields.worklog?.worklogs || []
        // Search results only list the first worklogs of an issue
        if ((issue.fields.worklog?.total ?? 0) > issueWorklogs.length) {
            issueWorklogs = await getIssueWorklogs(issue.key, { account: issue.account })
        }
        // An issue lists all its worklogs, also outside the period
        for (const worklog of issueWorklogs) {
            const day = worklogDay(worklog)
            if (day >= firstDay && day <= lastDay) {
                worklog.issueKey = issue.key
                worklogs.push(worklog)
            }
        }
    }
    return worklogs
}

// Time logged per person in milliseconds
export async function getWorkLogSeriesByUser(projectKeyOrId: string, startDate: string, endDate = 'now()'): Promise<ISeries> {
    const worklogs = await API.macro.getWorkLogByDates(projectKeyOrId, startDate, endDate)
    const series: ISeries = {}
    for (const worklog of worklogs) {
        const author = worklogAuthor(worklog)
        // timeSpent ("1d 2h") counts days and weeks of work time as Jira is set up, timeSpentSeconds is exact
        series[author] = (series[author] || 0) + worklog.timeSpentSeconds * 1000
    }
    return series
}

export async function getVelocity(projectKeyOrId: string, sprintId: number, storyPointFieldName = 'aggregatetimeoriginalestimate') {
    const issues = await searchAllIssues(
        `project = "${projectKeyOrId}" AND sprint = ${sprintId} AND resolution = Done`,
        [storyPointFieldName])
    let velocity = 0
    for (const issue of issues) {
        // An issue without the field counts nothing
        velocity += Number(issue.fields[storyPointFieldName]) || 0
    }
    return velocity
}
