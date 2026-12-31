jest.mock('../src/settings', () => ({ SettingsData: { accounts: [] as unknown[], cache: { columns: [] as unknown[] } } }))

import { ColumnsSuggest } from '../src/suggestions/columnsSuggest'
import { SettingsData } from '../src/settings'

function suggestionsFor(query: string) {
    const suggest = new ColumnsSuggest(null)
    suggest.limit = 100
    return suggest.getSuggestions({ query } as any)
}

describe('ColumnsSuggest', () => {
    beforeEach(() => {
        // As built by the custom field load: id and upper case name for each field
        SettingsData.cache.columns = ['10623', 'STORY POINTS', '10010', 'TEAM', '10653', 'STORY POINTS']
        SettingsData.accounts = [{
            cache: {
                customFieldsIdToName: { '10623': 'Story Points', '10010': 'Team', '10653': 'Story Points' },
                customFieldsDuplicateIds: { 'STORY POINTS': ['10623', '10653'] },
            },
        } as any]
    })

    test('a name several fields have is suggested once, followed by their ids', () => {
        expect(suggestionsFor('$sto')).toEqual([
            { name: 'STORY POINTS', isCompact: false, isCustomField: true, detail: undefined },
            { name: '10623', isCompact: false, isCustomField: true, detail: 'STORY POINTS' },
            { name: '10653', isCompact: false, isCustomField: true, detail: 'STORY POINTS' },
        ])
    })

    test('an id of such a field shows the name it shares', () => {
        expect(suggestionsFor('$106')).toEqual([
            { name: '10623', isCompact: false, isCustomField: true, detail: 'STORY POINTS' },
            { name: '10653', isCompact: false, isCustomField: true, detail: 'STORY POINTS' },
        ])
    })

    test('an id that is another field in another account shows both names', () => {
        SettingsData.accounts.push({ cache: { customFieldsIdToName: { '10623': 'Team' }, customFieldsDuplicateIds: {} } } as any)
        expect(suggestionsFor('$10623')).toEqual([
            { name: '10623', isCompact: false, isCustomField: true, detail: 'STORY POINTS / TEAM' },
        ])
    })

    test('an id that no name is shared for shows its names when the accounts differ', () => {
        SettingsData.accounts.push({ cache: { customFieldsIdToName: { '10010': 'Sprint Goal' }, customFieldsDuplicateIds: {} } } as any)
        expect(suggestionsFor('$10010')).toEqual([
            { name: '10010', isCompact: false, isCustomField: true, detail: 'TEAM / SPRINT GOAL' },
        ])
    })

    test('a name only one field has gets no ids', () => {
        expect(suggestionsFor('-$te')).toEqual([
            { name: 'TEAM', isCompact: true, isCustomField: true, detail: undefined },
        ])
    })
})

describe('ColumnsSuggest.onTrigger', () => {
    // Triggers on the last line, with the cursor at its end
    function triggerAtEnd(lines: string[]) {
        const editor = { getLine: (i: number) => lines[i] } as any
        const line = lines.length - 1
        return new ColumnsSuggest(null).onTrigger({ line, ch: lines[line].length }, editor, null)
    }

    test('inside an open jira-search block', () => {
        expect(triggerAtEnd(['```jira-search', 'query: key = A-1', 'columns: KEY, SUM'])).toEqual({
            start: { line: 2, ch: 13 },
            end: { line: 2, ch: 17 },
            query: ' SUM',
        })
    })

    test('indented fence', () => {
        expect(triggerAtEnd(['  ```jira-search', '  columns: KEY'])).not.toBeNull()
    })

    test('after a closed jira-search block', () => {
        expect(triggerAtEnd(['```jira-search', 'query: key = A-1', 'columns: KEY, SUMMARY', '```', '', 'columns:'])).toBeNull()
    })

    test('inside a jira-search block that follows a closed one', () => {
        expect(triggerAtEnd(['```jira-search', 'columns: KEY', '```', '```jira-search', 'columns: KEY'])).not.toBeNull()
    })

    test('inside another block after a closed jira-search block', () => {
        expect(triggerAtEnd(['```jira-search', 'columns: KEY', '```', '```jira-count', 'columns: KEY'])).toBeNull()
        expect(triggerAtEnd(['```jira-search', 'columns: KEY', '```', '```', 'columns: KEY'])).toBeNull()
    })

    test('without any block', () => {
        expect(triggerAtEnd(['columns: KEY'])).toBeNull()
    })
})
