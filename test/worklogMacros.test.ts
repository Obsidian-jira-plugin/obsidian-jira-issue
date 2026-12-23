jest.mock('../src/api/api', () => ({
    __esModule: true,
    default: { base: { getSearchResults: jest.fn() }, macro: { getWorkLogByDates: jest.fn(), getWorkLogSeriesByUser: jest.fn() } },
}))
jest.mock('../src/api/apiBase', () => ({ getIssueWorklogs: jest.fn() }))

import API from '../src/api/api'
import { getIssueWorklogs } from '../src/api/apiBase'
import { getVelocity, getWorkLogByDates, getWorkLogBySprint, getWorkLogSeriesByUser } from '../src/api/apiMacro'
import { getWorklogPerDay, getWorklogPerUser } from '../src/api/apiChart'
import { TestAccountOpen } from './testData'

const searchMock = API.base.getSearchResults as jest.Mock
const getIssueWorklogsMock = getIssueWorklogs as jest.Mock
const worklogsByDatesMock = API.macro.getWorkLogByDates as jest.Mock

const worklog = (started: string, timeSpentSeconds: number, author: Record<string, string> = { name: 'jane' }) =>
    ({ started, timeSpentSeconds, timeSpent: 'x', author }) as any
const issue = (key: string, worklogs: any[], total = worklogs.length) =>
    ({ key, account: TestAccountOpen, fields: { worklog: { worklogs, total } } }) as any

describe('worklog macros', () => {
    beforeEach(() => {
        jest.useFakeTimers().setSystemTime(new Date('2026-12-18T12:00:00'))
    })

    afterEach(() => {
        jest.useRealTimers()
        jest.resetAllMocks()
    })

    describe('getWorkLogByDates', () => {
        test('includes both days, and now() as end means today', async () => {
            searchMock.mockResolvedValue({ issues: [], isLast: true })

            await getWorkLogByDates('AAA', '2026-12-01')

            expect(searchMock.mock.calls[0][0]).toEqual('project = "AAA" AND worklogDate >= 2026-12-01 AND worklogDate <= 2026-12-18')
        })

        test('refuses other JQL functions, as the worklogs of the period are picked here', async () => {
            await expect(getWorkLogByDates('AAA', 'startOfWeek()')).rejects.toThrow('A period needs dates or now(), not "startOfWeek()"')
            expect(searchMock).not.toHaveBeenCalled()
        })

        test.each(['18/12/2026', '2026-13-45'])('refuses %p, which is not a valid date', async (date) => {
            await expect(getWorkLogByDates('AAA', date)).rejects.toThrow(`A period needs dates or now(), not "${date}"`)
            expect(searchMock).not.toHaveBeenCalled()
        })

        test('a sprint without dates (a future one) tells so', async () => {
            await expect(getWorkLogBySprint('AAA', { startDate: undefined, endDate: undefined } as any)).rejects.toThrow('A period needs dates or now(), not no date')
        })

        test('takes the day of a worklog as Jira counts it, in the time zone Jira gives', async () => {
            // In the time zone of the Jira user, still the 18th
            searchMock.mockResolvedValue({ issues: [issue('AAA-1', [worklog('2026-12-18T23:30:00.000-0800', 60)])], isLast: true })

            expect(await getWorkLogByDates('AAA', '2026-12-01', '2026-12-18')).toHaveLength(1)
        })

        test('only keeps the worklogs of the period, as an issue lists all of its worklogs', async () => {
            searchMock.mockResolvedValue({
                issues: [issue('AAA-1', [worklog('2026-11-30T10:00:00', 60), worklog('2026-12-01T10:00:00', 120), worklog('2026-12-18T10:00:00', 180), worklog('2026-12-19T10:00:00', 240)])],
                isLast: true,
            })

            const worklogs = await getWorkLogByDates('AAA', '2026-12-01', '2026-12-18')

            expect(worklogs.map(w => w.timeSpentSeconds)).toEqual([120, 180])
            expect(worklogs.every(w => w.issueKey === 'AAA-1')).toEqual(true)
        })

        test('reads every page of issues, with the total of the older search API', async () => {
            searchMock
                .mockResolvedValueOnce({ issues: [issue('AAA-1', [worklog('2026-12-02T10:00:00', 60)])], total: 2 })
                .mockResolvedValueOnce({ issues: [issue('AAA-2', [worklog('2026-12-03T10:00:00', 120)])], total: 2 })

            const worklogs = await getWorkLogByDates('AAA', '2026-12-01', '2026-12-18')

            expect(worklogs.map(w => w.issueKey)).toEqual(['AAA-1', 'AAA-2'])
            expect(searchMock.mock.calls.map(call => call[1].offset)).toEqual([0, 1])
        })

        test('reads every page of issues, until the last page of the 2025 search API', async () => {
            searchMock
                .mockResolvedValueOnce({ issues: [issue('AAA-1', [])], isLast: false })
                .mockResolvedValueOnce({ issues: [issue('AAA-2', [])], isLast: true })

            await getWorkLogByDates('AAA', '2026-12-01', '2026-12-18')

            expect(searchMock).toHaveBeenCalledTimes(2)
        })

        test('loads all worklogs of an issue when the search lists only the first ones', async () => {
            searchMock.mockResolvedValue({ issues: [issue('AAA-1', [worklog('2026-12-02T10:00:00', 60)], 21)], isLast: true })
            getIssueWorklogsMock.mockResolvedValue(Array.from({ length: 21 }, () => worklog('2026-12-02T10:00:00', 60)))

            const worklogs = await getWorkLogByDates('AAA', '2026-12-01', '2026-12-18')

            expect(getIssueWorklogsMock).toHaveBeenCalledWith('AAA-1', { account: TestAccountOpen })
            expect(worklogs).toHaveLength(21)
        })
    })

    describe('getWorkLogSeriesByUser', () => {
        test('sums the exact time, as a logged day is work time, not 24 hours', async () => {
            // "1d" on a Jira with 8 hour days
            worklogsByDatesMock.mockResolvedValue([worklog('2026-12-02T10:00:00', 8 * 3600), worklog('2026-12-03T10:00:00', 1800)])

            expect(await getWorkLogSeriesByUser('AAA', '2026-12-01')).toEqual({ jane: (8 * 3600 + 1800) * 1000 })
        })

        test('Jira Cloud gives no user name, the display name is used there', async () => {
            worklogsByDatesMock.mockResolvedValue([worklog('2026-12-02T10:00:00', 60, { displayName: 'Jane Doe' })])

            expect(await getWorkLogSeriesByUser('AAA', '2026-12-01')).toEqual({ 'Jane Doe': 60000 })
        })
    })

    describe('getVelocity', () => {
        test('sums the field over every page, an issue without it counts nothing', async () => {
            searchMock
                .mockResolvedValueOnce({ issues: [{ fields: { points: 3 } }, { fields: { points: null } }], total: 3 })
                .mockResolvedValueOnce({ issues: [{ fields: { points: 5 } }], total: 3 })

            expect(await getVelocity('AAA', 7, 'points')).toEqual(8)
        })
    })

    describe('charts', () => {
        test('the days of the chart include both days, until today with now()', async () => {
            worklogsByDatesMock.mockResolvedValue([worklog('2026-12-17T10:00:00', 3600)])

            const chart = await getWorklogPerDay('AAA', '2026-12-16')

            expect(chart).toContain('labels: ["2026-12-16","2026-12-17","2026-12-18"]')
            expect(chart).toContain('data: [0,3600,0]')
        })

        test('quotes the names, so a comma in a name gives no extra label', async () => {
            (API.macro.getWorkLogSeriesByUser as jest.Mock).mockResolvedValue({ 'Doe, Jane': 3600 * 1000, 'Bob': 2 * 3600 * 1000 })

            const chart = await getWorklogPerUser('AAA', '2026-12-01', '2026-12-18', { format: 'Hours' as any })

            expect(chart).toContain('labels: ["Doe, Jane","Bob"]')
            expect(chart).toContain('data: [1,2]')
        })

        test('quotes the names in the titles of the series', async () => {
            worklogsByDatesMock.mockResolvedValue([worklog('2026-12-17T10:00:00', 3600, { displayName: 'Doe: Jane' })])

            expect(await getWorklogPerDay('AAA', '2026-12-16')).toContain('  - title: "Doe: Jane"')
        })

        test('days are days of work, 8 hours unless told otherwise', async () => {
            (API.macro.getWorkLogSeriesByUser as jest.Mock).mockResolvedValue({ jane: 8 * 3600 * 1000 })

            expect(await getWorklogPerUser('AAA', '2026-12-01', '2026-12-18', { format: 'Days' as any })).toContain('data: [1]')
            expect(await getWorklogPerUser('AAA', '2026-12-01', '2026-12-18', { format: 'Days' as any, hoursPerDay: 4 })).toContain('data: [2]')
        })

        test('the percentage counts both days of the period', async () => {
            // A full work day on each of the 3 days
            (API.macro.getWorkLogSeriesByUser as jest.Mock).mockResolvedValue({ jane: 3 * 8 * 3600 * 1000 })

            expect(await getWorklogPerUser('AAA', '2026-12-01', '2026-12-03')).toContain('data: [100]')
        })
    })
})
