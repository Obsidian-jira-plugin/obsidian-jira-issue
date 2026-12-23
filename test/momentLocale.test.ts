jest.mock('../src/api/api', () => ({
    __esModule: true,
    default: { base: { getSearchResults: jest.fn() }, macro: { getWorkLogByDates: jest.fn() } },
}))

import 'moment/locale/ar'
import 'moment/locale/de'
import { moment } from '../src/moment'
import API from '../src/api/api'
import { getWorkLogByDates } from '../src/api/apiMacro'
import { getWorklogPerDay } from '../src/api/apiChart'
import { dateToStr } from '../src/rendering/renderTableColumns'
import { SettingsData } from '../src/settings'

// Obsidian sets the language of the app on its moment
describe('dates with the language of Obsidian', () => {
    const originalFormat = SettingsData.dateFormat

    // Importing a locale also makes it the current one
    beforeEach(() => {
        moment.locale('en')
    })

    afterEach(() => {
        moment.locale('en')
        SettingsData.dateFormat = originalFormat
        jest.clearAllMocks()
    })

    test('the language has digits of its own, so the checks below mean something', () => {
        moment.locale('ar')
        expect(moment('2026-12-01').format('YYYY')).not.toEqual('2026')
    })

    test('dates in JQL keep their digits in any language', async () => {
        moment.locale('ar')
        ;(API.base.getSearchResults as jest.Mock).mockResolvedValue({ issues: [] })

        await getWorkLogByDates('AAA', '2026-12-01', '2026-12-18')

        expect((API.base.getSearchResults as jest.Mock).mock.calls[0][0])
            .toEqual('project = "AAA" AND worklogDate >= 2026-12-01 AND worklogDate <= 2026-12-18')
    })

    test('the days of the worklog chart keep their digits in any language', async () => {
        moment.locale('ar')
        ;(API.macro.getWorkLogByDates as jest.Mock).mockResolvedValue([
            { author: { name: 'jane' }, started: '2026-12-02T10:00:00.000', timeSpentSeconds: 3600 },
        ])

        const chart = await getWorklogPerDay('AAA', '2026-12-01', '2026-12-03')

        expect(chart).toContain('labels: ["2026-12-01","2026-12-02","2026-12-03"]')
        expect(chart).toContain('data: [0,3600,0]')
    })

    test('table dates use the names of the language', () => {
        moment.locale('de')
        SettingsData.dateFormat = 'D. MMMM YYYY'

        expect(dateToStr('2026-11-20')).toEqual('20. November 2026')
    })
})
