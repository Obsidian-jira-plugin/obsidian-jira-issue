import { isoDay, moment } from "../moment"
import ms from "ms"
import { IMultiSeries, ISeries } from "../interfaces/issueInterfaces"
import API from "./api"
import { periodDay, worklogAuthor, worklogDay } from "./apiMacro"

const CHART_WIDTH = '800px'

enum EChartFormat {
    HOURS = 'Hours',
    DAYS = 'Days',
    PERCENTAGE = 'Percentage',
}

interface IChartSeries {
    title: string
    data: number[]
}

const MS_IN_A_HOUR = ms('1h')
// The work time of a logged day ("1d") in Jira, unless the Jira is set up otherwise
const DEFAULT_HOURS_PER_DAY = 8


// Labels and titles are quoted, as JSON is valid YAML: a name like "Doe, Jane" would be two labels otherwise
function createChart(type: string, labels: string[], series: IChartSeries[]) {
    return `\`\`\`chart
type: ${type}
width: ${CHART_WIDTH}
labels: ${JSON.stringify(labels)}
series:
${series.map(s => {
        return `  - title: ${JSON.stringify(s.title)}
    data: [${s.data.join(',')}]`
    }).join('\n')}
\`\`\``
}


export async function getWorklogPerDay(projectKeyOrId: string, startDate: string, endDate = 'now()') {
    const worklogs = await API.macro.getWorkLogByDates(projectKeyOrId, startDate, endDate)
    const lastDay = periodDay(endDate)
    const labels = []
    const emptySeries: ISeries = {}
    // Both days included, as in the search
    for (const day = moment(periodDay(startDate)); isoDay(day) <= lastDay; day.add(1, 'd')) {
        labels.push(isoDay(day))
        emptySeries[isoDay(day)] = 0
    }
    const usersSeries: IMultiSeries = {}
    for (const worklog of worklogs) {
        const author = worklogAuthor(worklog)
        if (!usersSeries[author]) {
            usersSeries[author] = Object.assign({}, emptySeries)
        }
        const worklogStart = worklogDay(worklog)
        if (worklogStart in usersSeries[author]) {
            usersSeries[author][worklogStart] += worklog.timeSpentSeconds
        }
    }

    return createChart('line',
        labels,
        Object.entries(usersSeries).map(u => {
            return {
                title: u[0],
                data: Object.values(u[1])
            }
        }))
}

export async function getWorklogPerUser(projectKeyOrId: string, startDate: string, endDate = 'now()', options: { format?: EChartFormat, capacity?: ISeries, hoursPerDay?: number } = {}) {
    const opt = {
        format: options.format || EChartFormat.PERCENTAGE,
        capacity: options.capacity || null,
        hoursPerDay: options.hoursPerDay || DEFAULT_HOURS_PER_DAY,
    }
    // Days are days of work, as a day logged in Jira
    const msInADay = opt.hoursPerDay * MS_IN_A_HOUR
    // A copy, as the values are converted in place
    const series = { ...await API.macro.getWorkLogSeriesByUser(projectKeyOrId, startDate, endDate) }
    switch (opt.format) {
        case EChartFormat.HOURS:
            for (const a in series) {
                series[a] = series[a] / MS_IN_A_HOUR
            }
            break
        case EChartFormat.DAYS:
            for (const a in series) {
                series[a] = series[a] / msInADay
            }
            break
        case EChartFormat.PERCENTAGE: {
            // Both days included
            const days = moment(periodDay(endDate)).diff(moment(periodDay(startDate)), 'days') + 1
            for (const author in series) {
                if (opt.capacity) {
                    if (author in opt.capacity) {
                        series[author] = series[author] / opt.capacity[author] / msInADay * 100
                    } else {
                        delete series[author]
                    }
                } else {
                    series[author] = series[author] / days / msInADay * 100
                }
            }
            break
        }
        default:
            throw new Error('Invalid chart format')
    }

    return createChart('bar',
        Object.keys(series),
        [{
            title: `Time logged ${opt.format}`,
            data: Object.values(series)
        }])
}
