import { QuerySuggest } from '../src/suggestions/querySuggest'

// Triggers on the last line, with the cursor at its end
function triggerAtEnd(lines: string[]) {
    const editor = { getLine: (i: number) => lines[i] } as any
    const line = lines.length - 1
    return new QuerySuggest(null).onTrigger({ line, ch: lines[line].length }, editor, null)
}

describe('QuerySuggest.onTrigger', () => {
    test('inside an open jira-search block', () => {
        expect(triggerAtEnd(['```jira-search', 'query: key = A-1'])).not.toBeNull()
    })

    test('after a closed jira-search block', () => {
        expect(triggerAtEnd(['```jira-search', 'query: key = A-1', '```', '', 'query: key = A-1'])).toBeNull()
    })
})
