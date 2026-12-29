jest.mock('escape-string-regexp', () => (s: string) => s)
// The build esbuild bundles (the browser field of jsonpath), not the one Node would load. It exports an
// instance with its methods on the prototype: ts-jest's import * copies only own properties and would lose
// query, esbuild keeps the prototype. Marked as ES module, it is used as it is
jest.mock('jsonpath', () => Object.assign(jest.requireActual('jsonpath/jsonpath.js'), { __esModule: true }))
jest.mock('../src/main', () => ({
    ObsidianApp: { vault: { getConfig: jest.fn() } }
}))
jest.mock('../src/api/apiBase', () => ({ getIssue: jest.fn() }))
jest.mock('../src/client/jiraClient', () => ({ __esModule: true, default: { getDevStatus: jest.fn() } }))
jest.mock('../src/rendering/issueNote', () => ({
    ...jest.requireActual('../src/rendering/issueNote'),
    openOrCreateIssueNote: jest.fn(),
}))

import { getIssue } from '../src/api/apiBase'
import JiraClient from '../src/client/jiraClient'
import { dateToStr, formatCopyTemplate, hasCustomFieldColumnsByName, renderTableColumn, trimIssueForColumns } from '../src/rendering/renderTableColumns'
import { SettingsData } from '../src/settings'
import { ESearchColumnsTypes, ISearchColumn } from '../src/interfaces/settingsInterfaces'
import { IJiraIssue, toDefaultedIssue } from '../src/interfaces/issueInterfaces'
import { TestAccountOpen } from './testData'
import RC from '../src/rendering/renderingCommon'
import { openOrCreateIssueNote } from '../src/rendering/issueNote'

describe('renderTableColumns', () => {
    beforeAll(() => {
        (global as any).createEl = (tag: string, options: any = {}) => {
            const el = {
                tagName: tag,
                text: options.text || '',
                textContent: options.text || '',
                href: options.href || '',
                title: options.title || '',
                cls: options.cls || '',
                listeners: {} as Record<string, (event: any) => void>,
                addEventListener: function(type: string, listener: (event: any) => void) { this.listeners[type] = listener },
                children: [] as any[],
                parent: options.parent,
                setText: function(t: string) { this.textContent = t }
            }
            if (options.parent) {
                if (options.parent.cells) {
                    options.parent.cells.push(el)
                }
                if (options.parent.children) {
                    options.parent.children.push(el)
                }
            }
            return el
        }
        ;(global as any).createSpan = (options: any = {}) => (global as any).createEl('span', options)
    })

    afterEach(() => {
        jest.clearAllMocks()
    })

    const originalPrefix = SettingsData.inlineIssuePrefix
    afterEach(() => {
        SettingsData.inlineIssuePrefix = originalPrefix
    })

    // https://github.com/Obsidian-jira-plugin/obsidian-jira-issue/issues/71
    test.each([
        ['full', false, 'In QA'],
        ['compact', true, 'I'],
    ])('colors the %s STATUS column with the status colors from the settings', async (_name, compact, text) => {
        const originalStatusColors = SettingsData.statusColors
        SettingsData.statusColors = [{ status: 'in qa', color: 'is-warning' }]
        try {
            const issue = {
                id: '10007',
                key: 'TASK-7',
                fields: { status: { name: 'In QA', statusCategory: { colorName: 'blue-gray' } } },
                account: TestAccountOpen,
            } as any
            const row = { cells: [] } as any
            await renderTableColumn([{ type: ESearchColumnsTypes.STATUS, compact, extra: '' }], issue, row)

            const tag = row.cells[0].children[0]
            expect(tag.cls.split(' ')).toContain('is-warning')
            expect(tag.cls.split(' ')).not.toContain('is-info')
            expect(tag.textContent).toEqual(text)
        } finally {
            SettingsData.statusColors = originalStatusColors
        }
    })

    test('renders EPIC NAME custom field column as a link from issue.fields.parent', async () => {
        const columns: ISearchColumn[] = [
            { type: ESearchColumnsTypes.CUSTOM_FIELD, compact: false, extra: 'EPIC NAME' }
        ]
        const mockIssue: IJiraIssue = {
            id: '10001',
            key: 'TASK-1',
            fields: {
                summary: 'Task summary',
                parent: {
                    id: '10000',
                    key: 'EPIC-1',
                    fields: {
                        summary: 'Project Overhaul Epic',
                        issuetype: { name: 'Epic' }
                    }
                }
            } as any,
            account: {
                ...TestAccountOpen,
                cache: {
                    ...TestAccountOpen.cache,
                    customFieldsNameToId: {
                        'EPIC NAME': 'VIRTUAL_EPIC_NAME'
                    }
                }
            }
        }

        const row = { cells: [] } as any
        await renderTableColumn(columns, mockIssue, row)

        expect(row.cells.length).toEqual(1)
        const cell = row.cells[0]
        expect(cell.children.length).toEqual(1)
        expect(cell.children[0].tagName).toEqual('a')
        expect(cell.children[0].text).toEqual('EPIC-1: Project Overhaul Epic')
        expect(cell.children[0].href).toEqual('https://test-company.atlassian.net/browse/EPIC-1')
    })

    test('renders EPIC NAME for subtask with nested grandparent epic', async () => {
        const columns: ISearchColumn[] = [
            { type: ESearchColumnsTypes.CUSTOM_FIELD, compact: false, extra: 'EPIC NAME' }
        ]
        const mockIssue: IJiraIssue = {
            id: '10002',
            key: 'SUB-1',
            fields: {
                summary: 'Subtask summary',
                issuetype: { name: 'Sub-task', subtask: true },
                parent: {
                    id: '10001',
                    key: 'STORY-10',
                    fields: {
                        summary: 'Parent Story Summary',
                        issuetype: { name: 'Story' },
                        parent: {
                            id: '10000',
                            key: 'EPIC-99',
                            fields: { summary: 'Grandparent Epic' }
                        }
                    }
                }
            } as any,
            account: {
                ...TestAccountOpen,
                cache: {
                    ...TestAccountOpen.cache,
                    customFieldsNameToId: {
                        'EPIC NAME': 'VIRTUAL_EPIC_NAME'
                    }
                }
            }
        }

        const row = { cells: [] } as any
        await renderTableColumn(columns, mockIssue, row)

        expect(row.cells.length).toEqual(1)
        const cell = row.cells[0]
        expect(cell.children.length).toEqual(1)
        expect(cell.children[0].tagName).toEqual('a')
        expect(cell.children[0].text).toEqual('EPIC-99: Grandparent Epic')
        expect(cell.children[0].href).toEqual('https://test-company.atlassian.net/browse/EPIC-99')
    })

    test.each([
        ['an array of users', [{ accountId: 'a1', displayName: 'Jane Doe' }, { accountId: 'a2', displayName: 'John Roe' }], 'Jane Doe, John Roe'],
        ['a single user', { accountId: 'a1', displayName: 'Jane Doe' }, 'Jane Doe'],
        ['a select option', { id: '1', value: 'High' }, 'High'],
        ['an array of options', [{ value: 'A' }, { value: 'B' }], 'A, B'],
        ['an unknown object', { foo: 'bar' }, '{"foo":"bar"}'],
        ['a cascading select', { value: 'Hardware', child: { value: 'Laptop' } }, 'Hardware / Laptop'],
        ['a cascading select with an empty child', { value: 'Hardware', child: { value: '' } }, 'Hardware'],
        ['an array of strings', ['red', 'green'], 'red, green'],
        ['an array containing null', [{ displayName: 'Jane Doe' }, null, { displayName: 'John Roe' }], 'Jane Doe, John Roe'],
        ['an object whose value is an object', { value: { id: 1 } }, '{"value":{"id":1}}'],
        ['an SLA', { name: 'Time to resolution', ongoingCycle: { remainingTime: { friendly: '2h' } } }, '{"name":"Time to resolution","ongoingCycle":{"remainingTime":{"friendly":"2h"}}}'],
    ])('renders a custom field holding %s as readable text', async (_label, fieldValue, expected) => {
        const columns: ISearchColumn[] = [
            { type: ESearchColumnsTypes.CUSTOM_FIELD, compact: false, extra: '10524' }
        ]
        const mockIssue = {
            id: '10001',
            key: 'TASK-1',
            fields: { summary: 'Task summary', customfield_10524: fieldValue } as any,
            account: TestAccountOpen,
        } as IJiraIssue

        const row = { cells: [] } as any
        await renderTableColumn(columns, mockIssue, row)

        expect(row.cells.length).toEqual(1)
        expect(row.cells[0].textContent).toEqual(expected)
    })

    test('formatCopyTemplate fills placeholders and keeps unknown ones', () => {
        SettingsData.inlineIssuePrefix = 'JIRA:'
        const issue = {
            key: 'TASK-1',
            fields: { summary: 'Fix login', status: { name: 'Done' }, assignee: null },
            account: TestAccountOpen,
        } as any

        expect(formatCopyTemplate('{prefix}{key}', issue)).toEqual('JIRA:TASK-1')
        expect(formatCopyTemplate('- {key} {summary} [{status}] {assignee}{nope}', issue)).toEqual('- TASK-1 Fix login [Done] {nope}')
        expect(formatCopyTemplate('{url}', issue)).toEqual('https://test-company.atlassian.net/browse/TASK-1')
    })

    test('formatCopyTemplate ignores Object.prototype member names', () => {
        const issue = { key: 'TASK-1', fields: {}, account: TestAccountOpen } as any

        expect(formatCopyTemplate('{constructor}{__proto__}{toString}', issue)).toEqual('{constructor}{__proto__}{toString}')
    })

    describe('offline (saved results shown while Jira is unreachable)', () => {
        const epicLinkIssue = (): IJiraIssue => ({
            id: '10003',
            key: 'TASK-3',
            fields: {
                summary: 'Task summary',
                customfield_10014: 'EPIC-7',
            } as any,
            account: {
                ...TestAccountOpen,
                cache: {
                    ...TestAccountOpen.cache,
                    customFieldsNameToId: { 'EPIC LINK': '10014' }
                }
            }
        })
        const epicLinkColumns: ISearchColumn[] = [
            { type: ESearchColumnsTypes.CUSTOM_FIELD, compact: false, extra: 'EPIC LINK' }
        ]

        test('looks up the Epic summary when online', async () => {
            (getIssue as jest.Mock).mockResolvedValueOnce({ fields: { summary: 'Epic summary' } })

            const row = { cells: [] } as any
            await renderTableColumn(epicLinkColumns, epicLinkIssue(), row)

            expect(getIssue).toHaveBeenCalledTimes(1)
            expect(row.cells[0].children[0].text).toEqual('EPIC-7: Epic summary')
        })

        test('shows the Epic key without looking it up', async () => {
            const row = { cells: [] } as any
            await renderTableColumn(epicLinkColumns, epicLinkIssue(), row, true)

            expect(getIssue).not.toHaveBeenCalled()
            expect(row.cells[0].children[0].text).toEqual('EPIC-7')
        })

        test('shows the assignee name from trimmed results in a compact column', async () => {
            const columns: ISearchColumn[] = [{ type: ESearchColumnsTypes.ASSIGNEE, compact: true, extra: '' }]
            const issue = trimIssueForColumns({
                ...epicLinkIssue(),
                fields: { assignee: { displayName: 'Jane Doe', emailAddress: 'jane@example.com', avatarUrls: { '16x16': 'data:image/png;base64,AAAA' } } } as any,
            }, columns)

            const row = { cells: [] } as any
            await renderTableColumn(columns, toDefaultedIssue({ ...issue, account: TestAccountOpen }), row, true)

            expect(row.cells[0].textContent).toEqual('Jane Doe')
        })

        test('shows the Epic key found in a custom field without an Epic Link mapping', async () => {
            const issue: IJiraIssue = {
                id: '10006',
                key: 'TASK-6',
                fields: {
                    summary: 'Task summary',
                    customfield_10100: 'Some text',
                    customfield_10200: 'EPIC-9',
                    customfield_10300: { key: 'EPIC-8', summary: 'Epic summary', self: 'https://host/rest/api/2/issue/10008', colorKey: 'blue' },
                } as any,
                account: TestAccountOpen,
            }
            const trimmed = trimIssueForColumns(issue, epicLinkColumns)

            expect(trimmed.fields).toEqual({
                customfield_10200: 'EPIC-9',
                customfield_10300: { key: 'EPIC-8', summary: 'Epic summary' },
            })

            const row = { cells: [] } as any
            await renderTableColumn(epicLinkColumns, { ...trimmed, account: TestAccountOpen }, row, true)

            expect(getIssue).not.toHaveBeenCalled()
            expect(row.cells[0].children[0].text).toEqual('EPIC-9')
        })

        test('shows no dev status instead of fetching it', async () => {
            const row = { cells: [] } as any
            await renderTableColumn([{ type: ESearchColumnsTypes.DEV_STATUS, compact: false, extra: '' }], epicLinkIssue(), row, true)

            expect(JiraClient.getDevStatus).not.toHaveBeenCalled()
            expect(row.cells[0].children[0].textContent).toEqual('-')
        })
    })

    describe('trimIssueForColumns', () => {
        test('keeps only the fields the columns render, and people by name only', () => {
            const parent = { key: 'EPIC-1', fields: { summary: 'Epic summary' } }
            const issue = {
                id: '10004',
                key: 'TASK-4',
                account: {
                    ...TestAccountOpen,
                    cache: { ...TestAccountOpen.cache, customFieldsNameToId: { 'EPIC LINK': '10014', 'Story Points': '10016' } },
                },
                fields: {
                    summary: 'Task summary',
                    description: 'Not shown by any column',
                    status: { name: 'Done', statusCategory: { colorName: 'green' } },
                    reporter: { displayName: 'Jane Doe', emailAddress: 'jane@example.com', accountId: '712020:abc', avatarUrls: { '16x16': 'data:image/png;base64,AAAA' } },
                    comment: { comments: [{ body: 'Not shown either' }] },
                    parent,
                    customfield_10014: 'EPIC-7',
                    customfield_10016: 5,
                    customfield_10099: 'Unused custom field',
                },
            } as any
            const columns: ISearchColumn[] = [
                { type: ESearchColumnsTypes.KEY, compact: false, extra: '' },
                { type: ESearchColumnsTypes.SUMMARY, compact: false, extra: '' },
                { type: ESearchColumnsTypes.STATUS, compact: false, extra: '' },
                { type: ESearchColumnsTypes.REPORTER, compact: true, extra: '' },
                { type: ESearchColumnsTypes.CUSTOM_FIELD, compact: false, extra: 'EPIC LINK' },
                { type: ESearchColumnsTypes.CUSTOM_FIELD, compact: false, extra: 'Story Points' },
            ]

            expect(trimIssueForColumns(issue, columns)).toEqual({
                id: '10004',
                key: 'TASK-4',
                account: null,
                fields: {
                    summary: 'Task summary',
                    status: { name: 'Done', statusCategory: { colorName: 'green' } },
                    reporter: { displayName: 'Jane Doe' },
                    parent,
                    customfield_10014: 'EPIC-7',
                    customfield_10016: 5,
                },
            })
        })

        test('finds a custom field given by name in another case, as the column suggestions insert it', () => {
            const issue = {
                id: '10006',
                key: 'TASK-6',
                account: { ...TestAccountOpen, cache: { ...TestAccountOpen.cache, customFieldsNameToId: { 'Story Points': '10016' } } },
                fields: { customfield_10016: 5 },
            } as any
            const columns: ISearchColumn[] = [{ type: ESearchColumnsTypes.CUSTOM_FIELD, compact: false, extra: 'STORY POINTS' }]

            expect(trimIssueForColumns(issue, columns).fields).toEqual({ customfield_10016: 5 })
        })

        test('finds names in another case of a new load, not of the earlier one', () => {
            const account = { ...TestAccountOpen, cache: { ...TestAccountOpen.cache, customFieldsNameToId: { 'Story Points': '10016' } as Record<string, string> } }
            const issue = { id: '10007', key: 'TASK-7', account, fields: { customfield_10016: 5, customfield_10099: 8 } } as any
            const columns: ISearchColumn[] = [{ type: ESearchColumnsTypes.CUSTOM_FIELD, compact: false, extra: 'STORY POINTS' }]
            expect(trimIssueForColumns(issue, columns).fields).toEqual({ customfield_10016: 5 })

            // A load replaces the names
            account.cache.customFieldsNameToId = { 'Story points': '10099' }
            expect(trimIssueForColumns(issue, columns).fields).toEqual({ customfield_10099: 8 })
        })

        test('keeps what the copy column template can use, people by name only', () => {
            const issue = {
                id: '10005',
                key: 'TASK-5',
                account: TestAccountOpen,
                fields: {
                    summary: 'Fix login',
                    description: 'Not used by the copy column',
                    status: { name: 'Done' },
                    labels: ['backend'],
                    assignee: { displayName: 'Jane Doe', emailAddress: 'jane@example.com' },
                },
            } as any

            const trimmed = trimIssueForColumns(issue, [{ type: ESearchColumnsTypes.COPY_TO_CLIPBOARD, compact: false, extra: '' }])

            expect(trimmed.fields).toEqual({
                summary: 'Fix login',
                status: { name: 'Done' },
                labels: ['backend'],
                assignee: { displayName: 'Jane Doe' },
            })
            expect(formatCopyTemplate('{key} {summary} [{status}] {assignee}', { ...trimmed, account: TestAccountOpen })).toEqual('TASK-5 Fix login [Done] Jane Doe')
        })
    })

    describe('hasCustomFieldColumnsByName', () => {
        const customField = (extra: string): ISearchColumn => ({ type: ESearchColumnsTypes.CUSTOM_FIELD, compact: false, extra })

        test('is true for a custom field column given by name', () => {
            expect(hasCustomFieldColumnsByName([{ type: ESearchColumnsTypes.KEY, compact: false, extra: '' }, customField('Team')])).toEqual(true)
        })

        test('is false for custom field columns given by id, Epic or Parent', () => {
            expect(hasCustomFieldColumnsByName([customField('10010'), customField('Epic Link'), customField('PARENT')])).toEqual(false)
        })

        test('is false without custom field columns', () => {
            expect(hasCustomFieldColumnsByName([{ type: ESearchColumnsTypes.KEY, compact: false, extra: '' }])).toEqual(false)
        })
    })
    describe('NOTES column create link', () => {
        const notesColumn: ISearchColumn[] = [{ type: ESearchColumnsTypes.NOTES, compact: false }]
        const issue = { id: '1', key: 'AAA-1', fields: {}, account: TestAccountOpen } as unknown as IJiraIssue

        beforeEach(() => {
            jest.spyOn(RC, 'getNotes').mockReturnValue([])
        })

        test('click creates or opens the note through the plugin', async () => {
            const row = { cells: [] } as any
            await renderTableColumn(notesColumn, issue, row, false, 'Projects/overview.md')
            const link = row.cells[0].children[0]
            expect(link.text).toEqual('➕')
            const event = { preventDefault: jest.fn() }
            link.listeners.click(event)
            expect(event.preventDefault).toHaveBeenCalled()
            expect(openOrCreateIssueNote).toHaveBeenCalledWith('AAA-1', false, 'Projects/overview.md')
        })

        test('middle click opens the note in a new tab', async () => {
            const row = { cells: [] } as any
            await renderTableColumn(notesColumn, issue, row, false, 'Projects/overview.md')
            const link = row.cells[0].children[0]
            link.listeners.auxclick({ button: 2, preventDefault: jest.fn() })
            expect(openOrCreateIssueNote).not.toHaveBeenCalled()
            link.listeners.auxclick({ button: 1, preventDefault: jest.fn() })
            expect(openOrCreateIssueNote).toHaveBeenCalledWith('AAA-1', 'tab', 'Projects/overview.md')
        })
    })

    describe('NOTES column with a front matter path', () => {
        const issue = { id: '1', key: 'AAA-1', fields: {}, account: TestAccountOpen } as unknown as IJiraIssue
        const notesColumn = (extra: string): ISearchColumn[] => [{ type: ESearchColumnsTypes.NOTES, compact: false, extra }]

        const texts = (row: any, tagName: string) => row.cells[0].children.filter((el: any) => el.tagName === tagName).map((el: any) => el.text)

        beforeEach(() => {
            jest.spyOn(RC, 'getNotes').mockReturnValue([{ name: 'AAA-1 Note.md', path: 'AAA-1 Note.md' } as any])
            jest.spyOn(RC, 'getFrontMatter').mockReturnValue({
                status: 'done',
                empty: null,
                book: [{ title: 'Cheap', price: 10 }, { title: 'Expensive', price: 50 }],
            })
        })

        test('shows the values the path selects, filters included', async () => {
            const row = { cells: [] } as any
            await renderTableColumn(notesColumn('book[?(@.price<30)].title'), issue, row)
            expect(texts(row, 'a')).toEqual(['Cheap'])
        })

        test('a filter calling a function shows an error in its cell', async () => {
            const row = { cells: [] } as any
            await renderTableColumn(notesColumn('book[?(@.title.startsWith("C"))].title'), issue, row)
            expect(texts(row, 'a')).toEqual([])
            const error = row.cells[0].children.find((el: any) => el.tagName === 'span')
            expect(error.text).toEqual('Invalid path')
            expect(error.title).toContain('Unsafe expression')
        })

        test('an empty key and a note without front matter show nothing', async () => {
            const row = { cells: [] } as any
            await renderTableColumn(notesColumn('empty'), issue, row)
            expect(row.cells[0].children).toEqual([])

            jest.spyOn(RC, 'getFrontMatter').mockReturnValue(undefined)
            const rowWithout = { cells: [] } as any
            await renderTableColumn(notesColumn('status'), issue, rowWithout)
            expect(rowWithout.cells[0].children).toEqual([])
        })
    })

    describe('date format', () => {
        const originalFormat = SettingsData.dateFormat
        afterEach(() => {
            SettingsData.dateFormat = originalFormat
        })

        test('without a format, the date format of the system is used', () => {
            SettingsData.dateFormat = ''
            expect(dateToStr('2026-11-20T09:15:00.000')).toEqual(new Date(2026, 10, 20).toLocaleDateString())
        })

        test('without a format, a due date stays on its day in every time zone', () => {
            SettingsData.dateFormat = ''
            // new Date('2026-11-20') would be UTC midnight, the day before west of UTC
            expect(dateToStr('2026-11-20')).toEqual(new Date(2026, 10, 20).toLocaleDateString())
        })

        test.each([
            ['YYYY-MM-DD', '2026-11-20T09:15:00.000', '2026-11-20'],
            ['DD.MM.YYYY HH:mm', '2026-11-20T09:15:00.000', '20.11.2026 09:15'],
            // Due dates come without time
            ['DD.MM.YYYY', '2026-11-20', '20.11.2026'],
        ])('format %p turns %p into %p', (format, date, expected) => {
            SettingsData.dateFormat = format
            expect(dateToStr(date)).toEqual(expected)
        })

        test.each([undefined, null, ''])('an empty date %p stays empty', (date) => {
            SettingsData.dateFormat = 'YYYY-MM-DD'
            expect(dateToStr(date)).toEqual(date)
        })

        test.each(['YYYY-MM-DD', ''])('with format %p, an invalid date is shown as Jira returned it', (format) => {
            SettingsData.dateFormat = format
            const warn = jest.spyOn(console, 'warn').mockImplementation(() => null)
            expect(dateToStr('not a date')).toEqual('not a date')
            warn.mockRestore()
        })

        test('date columns of the table use the format, in the cell and in the compact tooltip', async () => {
            SettingsData.dateFormat = 'DD.MM.YYYY'
            const columns: ISearchColumn[] = [
                { type: ESearchColumnsTypes.CREATED, compact: false },
                { type: ESearchColumnsTypes.DUE_DATE, compact: true },
            ]
            const issue = { id: '1', key: 'AAA-1', fields: { created: '2026-11-20T09:15:00.000', duedate: '2026-12-01' }, account: TestAccountOpen } as unknown as IJiraIssue
            const row = { cells: [] } as any

            await renderTableColumn(columns, issue, row)

            expect(row.cells[0].text).toEqual('20.11.2026')
            expect(row.cells[1].title).toEqual('01.12.2026')
        })
    })
})
