jest.mock('escape-string-regexp', () => (s: string) => s)
jest.mock('../src/main', () => ({ ObsidianApp: { vault: { getConfig: jest.fn() } } }))
jest.mock('../src/settings', () => ({
    SettingsData: { cacheTime: '15m', colorSchema: null as EColorSchema, showColorBand: false, showJiraLink: false, searchResultsLimit: 10, cache: { columns: [] as unknown[] } }
}))
jest.mock('../src/api/apiBase', () => ({ getIssue: jest.fn() }))
jest.mock('../src/client/jiraClient', () => ({
    __esModule: true,
    default: { getSearchResults: jest.fn(), getSearchCount: jest.fn(), customFieldsLoaded: jest.fn(() => Promise.resolve(true)), customFieldNamesKnown: jest.fn(() => false) },
}))
jest.mock('../src/lastGoodCache', () => ({
    __esModule: true,
    trimIssueForChip: jest.fn(),
    default: {
        generation: jest.fn(() => 0),
        getCount: jest.fn(),
        rememberCount: jest.fn(),
        getSearch: jest.fn(),
        rememberSearch: jest.fn(),
        getIssue: jest.fn(),
    },
}))

import type { EColorSchema } from '../src/interfaces/settingsInterfaces'
import JiraClient from '../src/client/jiraClient'
import LastGoodCache from '../src/lastGoodCache'
import ObjectsCache from '../src/objectsCache'
import { CountFenceRenderer } from '../src/rendering/countFenceRenderer'
import { getIssueKey } from '../src/rendering/issueFenceRenderer'
import RC from '../src/rendering/renderingCommon'
import { SearchFenceRenderer } from '../src/rendering/searchFenceRenderer'
import { TestAccountOpen } from './testData'
import { SettingsData } from '../src/settings'

function createFakeElement(options: any = {}): any {
    if (typeof options === 'string') {
        options = { cls: options }
    }
    const element: any = {
        className: options.cls || '',
        textContent: options.text || '',
        title: options.title,
        attr: options.attr || {},
        children: [],
        appendChild(child: any) { this.children.push(child); return child },
        prepend(child: any) { this.children.unshift(child) },
        appendText: jest.fn(),
        setText(text: string) { this.textContent = text },
        onClickEvent: jest.fn(),
        onNodeInserted: jest.fn(),
    }
    if (options.parent) {
        options.parent.appendChild(element)
    }
    return element
}

function buildRootElement(): any {
    return { replaceChildren: jest.fn(), empty: jest.fn() }
}

const settle = () => new Promise(resolve => setTimeout(resolve, 0))
const chipIssue = (key: string) => ({ key, account: TestAccountOpen, fields: { summary: 'Summary', issuetype: { name: 'Task' }, status: { name: 'Done', statusCategory: { colorName: 'green' } } } })
const getSearchResultsMock = JiraClient.getSearchResults as jest.Mock
const getSearchCountMock = JiraClient.getSearchCount as jest.Mock

// All texts rendered into the root element
function renderedTexts(root: any): string[] {
    const texts: string[] = []
    const visit = (el: any) => {
        if (el.textContent) texts.push(el.textContent)
        for (const child of el.children || []) visit(child)
    }
    for (const call of root.replaceChildren.mock.calls) call.forEach(visit)
    return texts
}

beforeAll(() => {
    (global as any).createDiv = (options: any) => createFakeElement(options)
    ;(global as any).createSpan = (options: any) => createFakeElement(options)
    ;(global as any).createEl = (_tag: string, options: any) => createFakeElement(options)
})

beforeEach(() => {
    ObjectsCache.clear()
    jest.spyOn(RC, 'renderSearchError')
    jest.spyOn(RC, 'renderStaleMarker')
})

afterEach(() => {
    jest.restoreAllMocks()
    jest.clearAllMocks()
})

describe('CountFenceRenderer', () => {
    test('guard: a count without total shows the error, not the saved count', async () => {
        // The real client throws before returning no total, this keeps the renderer safe on its own
        getSearchCountMock.mockResolvedValueOnce({ total: undefined, issues: [], account: TestAccountOpen })

        await CountFenceRenderer('project = AAA', buildRootElement(), null)
        await settle()

        expect(RC.renderSearchError).toHaveBeenCalledTimes(1)
        expect(LastGoodCache.getCount).not.toHaveBeenCalled()
        expect(LastGoodCache.rememberCount).not.toHaveBeenCalled()
        expect(ObjectsCache.get('count:project = AAA').isError).toEqual(false)
    })

    test('a failed fetch shows the saved count', async () => {
        getSearchCountMock.mockRejectedValueOnce(new Error('Timeout'))
        ;(LastGoodCache.getCount as jest.Mock).mockReturnValueOnce({ updateTime: 0, data: { total: 7, issues: [], account: TestAccountOpen } })

        await CountFenceRenderer('project = BBB', buildRootElement(), null)
        await settle()

        expect(RC.renderStaleMarker).toHaveBeenCalledTimes(1)
        expect(RC.renderSearchError).not.toHaveBeenCalled()
        expect(ObjectsCache.get('count:project = BBB').isError).toEqual(true)
    })

    test('a count that rendered stays shown when saving it fails', async () => {
        getSearchCountMock.mockResolvedValueOnce({ total: 3, issues: [], account: TestAccountOpen })
        ;(LastGoodCache.rememberCount as jest.Mock).mockImplementationOnce(() => { throw new Error('Cannot save') })
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => null)

        await CountFenceRenderer('project = EEE', buildRootElement(), null)
        await settle()

        expect(RC.renderSearchError).not.toHaveBeenCalled()
        expect(warn).toHaveBeenCalledTimes(1)
    })

    test('renders the count of the account given in the block', async () => {
        const account2025 = { ...TestAccountOpen, alias: 'Cloud', use2025Api: true }
        SettingsData.accounts = [TestAccountOpen, account2025]
        getSearchCountMock.mockResolvedValueOnce({ issues: [], total: 42, account: account2025 })
        const root = buildRootElement()

        try {
            await CountFenceRenderer('query: project = ZZZ\naccount: Cloud', root, null)
            await settle()
        } finally {
            SettingsData.accounts = undefined
        }

        expect(getSearchCountMock).toHaveBeenCalledWith('project = ZZZ', { account: account2025 })
        expect(renderedTexts(root)).toContain('42')
        expect(RC.renderSearchError).not.toHaveBeenCalled()
    })
})

describe('jira-count and jira-search with the same query', () => {
    test('do not use each other\'s cached results', async () => {
        getSearchResultsMock.mockResolvedValueOnce({ issues: [chipIssue('AAA-1'), chipIssue('AAA-2')], isLast: true, account: TestAccountOpen })
        getSearchCountMock.mockResolvedValueOnce({ issues: [], total: 2, account: TestAccountOpen })

        await SearchFenceRenderer('type: LIST\nquery: project = SAME', buildRootElement(), null)
        await settle()
        await CountFenceRenderer('project = SAME', buildRootElement(), null)
        await settle()

        expect(getSearchCountMock).toHaveBeenCalledTimes(1)
        expect((ObjectsCache.get('project = SAME').data as any).issues).toHaveLength(2)
        expect((ObjectsCache.get('count:project = SAME').data as any).total).toEqual(2)
    })
})

describe('SearchFenceRenderer', () => {
    test('results Jira returned that cannot be rendered show the error, not the saved results', async () => {
        getSearchResultsMock.mockResolvedValueOnce({ issues: [{ key: 'AAA-1', fields: {} }], account: TestAccountOpen })

        await SearchFenceRenderer('type: LIST\nquery: project = AAA', buildRootElement(), null)
        await settle()

        expect(RC.renderSearchError).toHaveBeenCalledTimes(1)
        expect(LastGoodCache.getSearch).not.toHaveBeenCalled()
        expect(LastGoodCache.rememberSearch).not.toHaveBeenCalled()
        expect(ObjectsCache.get('project = AAA').isError).toEqual(false)
    })

    test('rendered results are saved under the key of their view', async () => {
        const issue = { key: 'AAA-2', account: TestAccountOpen, fields: { summary: 'Summary', issuetype: { name: 'Task' }, status: { name: 'Done', statusCategory: { colorName: 'green' } } } }
        getSearchResultsMock.mockResolvedValueOnce({ issues: [issue], account: TestAccountOpen })

        await SearchFenceRenderer('type: LIST\nquery: project = CCC', buildRootElement(), null)
        await settle()

        expect(RC.renderSearchError).not.toHaveBeenCalled()
        expect(LastGoodCache.rememberSearch).toHaveBeenCalledWith('project = CCC|LIST', expect.anything(), expect.anything(), 0)
    })

    test('a failed fetch looks up the saved results of the same view', async () => {
        getSearchResultsMock.mockRejectedValueOnce(new Error('Timeout'))

        await SearchFenceRenderer('type: LIST\nquery: project = DDD', buildRootElement(), null)
        await settle()

        expect(LastGoodCache.getSearch).toHaveBeenCalledWith('project = DDD|LIST')
        expect(RC.renderSearchError).toHaveBeenCalledTimes(1)
    })

    test('results that rendered stay shown when saving them fails', async () => {
        getSearchResultsMock.mockResolvedValueOnce({ issues: [chipIssue('AAA-3')], account: TestAccountOpen })
        ;(LastGoodCache.rememberSearch as jest.Mock).mockImplementationOnce(() => { throw new Error('Cannot save') })
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => null)

        await SearchFenceRenderer('type: LIST\nquery: project = EEE', buildRootElement(), null)
        await settle()

        expect(RC.renderSearchError).not.toHaveBeenCalled()
        expect(warn).toHaveBeenCalledWith('JiraIssue: unable to save the data for offline use', expect.any(Error))
    })

    test('a table with a custom field column given by name is not saved when the field names could not be loaded', async () => {
        getSearchResultsMock.mockResolvedValueOnce({ issues: [chipIssue('AAA-4')], account: TestAccountOpen })
        // Before drawing the table and before saving it
        ;(JiraClient.customFieldsLoaded as jest.Mock).mockResolvedValueOnce(false).mockResolvedValueOnce(false)

        await SearchFenceRenderer('type: TABLE\nquery: project = FFF\ncolumns: KEY, $Team', buildRootElement(), null)
        await settle()

        expect(RC.renderSearchError).not.toHaveBeenCalled()
        expect(LastGoodCache.rememberSearch).not.toHaveBeenCalled()
    })

    test('a table waits at most 3 seconds for field names that do not come', async () => {
        jest.useFakeTimers()
        try {
            getSearchResultsMock.mockResolvedValueOnce({ issues: [chipIssue('AAA-8')], account: TestAccountOpen })
            ;(JiraClient.customFieldsLoaded as jest.Mock).mockImplementationOnce(() => new Promise(() => null))
            const root = buildRootElement()

            await SearchFenceRenderer('type: TABLE\nquery: project = SLOW\ncolumns: KEY, $Team', root, null)
            await jest.advanceTimersByTimeAsync(2999)
            expect(root.replaceChildren).not.toHaveBeenCalled()

            await jest.advanceTimersByTimeAsync(1)
            expect(root.replaceChildren).toHaveBeenCalled()
            expect(RC.renderSearchError).not.toHaveBeenCalled()
        } finally {
            jest.useRealTimers()
        }
    })

    test('field names that failed to load are loaded before the table is drawn', async () => {
        const account = { ...TestAccountOpen, cache: { ...TestAccountOpen.cache, customFieldsNameToId: {} as Record<string, string> } }
        const issue = { ...chipIssue('AAA-9'), account, fields: { ...chipIssue('AAA-9').fields, customfield_10010: 'Blue team' } }
        getSearchResultsMock.mockResolvedValueOnce({ issues: [issue], account })
        ;(JiraClient.customFieldsLoaded as jest.Mock).mockImplementationOnce(async () => {
            account.cache.customFieldsNameToId = { Team: '10010' }
            return true
        })
        const root = buildRootElement()

        await SearchFenceRenderer('type: TABLE\nquery: project = NAMES\ncolumns: KEY, $Team', root, null)
        await settle()

        const texts: string[] = []
        const visit = (el: any) => { if (el?.textContent) texts.push(el.textContent); (el?.children || []).forEach(visit) }
        root.replaceChildren.mock.calls.forEach((call: any[]) => call.forEach(visit))
        expect(texts).toContain('Blue team')
    })

    test('the header of a column whose name several fields have tells which field it shows', async () => {
        const account = {
            ...TestAccountOpen,
            cache: {
                ...TestAccountOpen.cache,
                customFieldsNameToId: { 'Story Points': '10653', Team: '10010', 'Parent Link': '10200' },
                customFieldsDuplicateIds: { 'STORY POINTS': ['10623', '10653'], 'PARENT LINK': ['10200', '10201'] },
            },
        }
        getSearchResultsMock.mockResolvedValueOnce({ issues: [{ ...chipIssue('AAA-10'), account }], account })
        const root = buildRootElement()

        await SearchFenceRenderer('type: TABLE\nquery: project = DUP\ncolumns: KEY, $Story Points, -$STORY POINTS, $Team, $Parent Link, -$99999', root, null)
        await settle()

        const headers: any[] = []
        const visit = (el: any) => { if (el?.title !== undefined || el?.attr?.['aria-label']) headers.push(el); (el?.children || []).forEach(visit) }
        root.replaceChildren.mock.calls.forEach((call: any[]) => call.forEach(visit))
        const hint = 'Several fields are called Story Points: 10623, 10653. This column shows 10653. Use $<id> to pick another one, e.g. $10623'
        const storyPoints = headers.find(th => th.textContent === 'Story Points')
        expect(storyPoints.title).toEqual(hint)
        expect(storyPoints.className).toEqual('jira-issue-ambiguous-column')
        const compact = headers.find(th => th.textContent === 'S')
        expect(compact.attr['aria-label']).toEqual(hint)
        const team = headers.find(th => th.textContent === 'Team')
        expect(team.title).toEqual('CUSTOM_FIELD')
        expect(team.className).toEqual('')
        // Always the parent of the issue, whatever fields have this name
        const parentLink = headers.find(th => th.textContent === 'Parent Link')
        expect(parentLink.title).toEqual('CUSTOM_FIELD')
        // An unknown id doesn't break the table
        expect(headers.find(th => th.textContent === '9').attr['aria-label']).toEqual('CUSTOM_FIELD')
    })

    test('the header hint lists the spelling of each field when the names differ only in case', async () => {
        const account = {
            ...TestAccountOpen,
            cache: {
                ...TestAccountOpen.cache,
                customFieldsIdToName: { '10016': 'Story Points', '10026': 'Story points' },
                customFieldsNameToId: { 'Story Points': '10016', 'Story points': '10026' },
                customFieldsDuplicateIds: { 'STORY POINTS': ['10016', '10026'] },
            },
        }
        getSearchResultsMock.mockResolvedValueOnce({ issues: [{ ...chipIssue('AAA-11'), account }], account })
        const root = buildRootElement()

        await SearchFenceRenderer('type: TABLE\nquery: project = CASE\ncolumns: KEY, $STORY POINTS', root, null)
        await settle()

        const headers: any[] = []
        const visit = (el: any) => { if (el?.title !== undefined) headers.push(el); (el?.children || []).forEach(visit) }
        root.replaceChildren.mock.calls.forEach((call: any[]) => call.forEach(visit))
        expect(headers.find(th => th.textContent === 'STORY POINTS').title)
            .toEqual('Several fields have this name: 10016 (Story Points), 10026 (Story points). This column shows 10016. Use $<id> to pick another one, e.g. $10026')
    })

    test('a table with a custom field column given by name is saved once the field names are loaded', async () => {
        getSearchResultsMock.mockResolvedValueOnce({ issues: [chipIssue('AAA-5')], account: TestAccountOpen })

        await SearchFenceRenderer('type: TABLE\nquery: project = GGG\ncolumns: KEY, $Team', buildRootElement(), null)
        await settle()

        expect(JiraClient.customFieldsLoaded).toHaveBeenCalledWith(TestAccountOpen)
        expect(LastGoodCache.rememberSearch).toHaveBeenCalledWith('project = GGG|TABLE:KEY,CUSTOM_FIELD.Team', expect.anything(), expect.anything(), 0)
    })

    test.each([
        ['a list', 'type: LIST\nquery: project = HHH', 'project = HHH|LIST'],
        ['a table without custom field columns given by name', 'type: TABLE\nquery: project = HHH\ncolumns: KEY, $10010, $Epic Link', 'project = HHH|TABLE:KEY,CUSTOM_FIELD.10010,CUSTOM_FIELD.Epic Link'],
    ])('%s is saved without waiting for the field names', async (_view, source, savedKey) => {
        getSearchResultsMock.mockResolvedValueOnce({ issues: [chipIssue('AAA-6')], account: TestAccountOpen })

        await SearchFenceRenderer(source, buildRootElement(), null)
        await settle()

        expect(RC.renderSearchError).not.toHaveBeenCalled()
        expect(JiraClient.customFieldsLoaded).not.toHaveBeenCalled()
        expect(LastGoodCache.rememberSearch).toHaveBeenCalledWith(savedKey, expect.anything(), expect.anything(), 0)
    })
})

describe('jira-issue lines', () => {
    test.each([
        ['a key', 'AAA-123'],
        ['an issue url', 'https://my.jira-server.com/browse/AAA-123'],
        ['a Jira Cloud url', 'https://xxx.atlassian.net/jira/browse/AAA-123'],
        ['an issue url with a query string', 'https://xxx.atlassian.net/jira/browse/AAA-123?atlOrigin=abc'],
        ['an issue url with a fragment', 'https://xxx.atlassian.net/browse/AAA-123#comment-1  '],
    ])('reads the key from %s', (_name, line) => {
        expect(getIssueKey(line)).toEqual('AAA-123')
    })

    test.each([
        ['a comment', '# AAA-123'],
        ['a sub page of the issue', 'https://xxx.atlassian.net/browse/AAA-123/worklog'],
    ])('ignores %s', (_name, line) => {
        expect(getIssueKey(line)).toBeNull()
    })
})

export { }
