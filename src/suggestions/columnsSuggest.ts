import { App, Editor, EditorPosition, EditorSuggest, EditorSuggestContext, EditorSuggestTriggerInfo, TFile } from "obsidian"
import { COMPACT_SYMBOL, ESearchColumnsTypes } from "../interfaces/settingsInterfaces"
import { SettingsData } from "../settings"

interface SuggestionEntry {
    name: string
    isCompact: boolean
    isCustomField: boolean
    // Shown after the name, not inserted
    detail?: string
}

// Ids of the custom fields that share a name, from all accounts, by upper case name
function getDuplicateFieldIds(): Map<string, string[]> {
    const idsByName = new Map<string, string[]>()
    for (const account of SettingsData.accounts || []) {
        // Keyed by the upper case name already
        for (const [name, ids] of Object.entries(account.cache?.customFieldsDuplicateIds || {})) {
            idsByName.set(name, [...new Set([...(idsByName.get(name) || []), ...ids])])
        }
    }
    return idsByName
}

// The names of a field id in all accounts: an id can be another field in another account
function getFieldNames(id: string): string[] {
    const names = new Set<string>()
    for (const account of SettingsData.accounts || []) {
        const name = account.cache?.customFieldsIdToName?.[id]
        if (name) {
            names.add(name.toUpperCase())
        }
    }
    return [...names]
}

// The nearest fence line above decides: a closing fence or another block means outside
export function isInsideJiraSearchFence(editor: Editor, line: number): boolean {
    for (let i = line - 1; i >= 0; i--) {
        const fence = editor.getLine(i).match(/^\s*```\s*(\S*)/)
        if (fence) {
            return fence[1] === 'jira-search'
        }
    }
    return false
}

export class ColumnsSuggest extends EditorSuggest<SuggestionEntry> {

    constructor(app: App) {
        super(app)
    }

    onTrigger(cursor: EditorPosition, editor: Editor, file: TFile): EditorSuggestTriggerInfo | null {
        // console.log('onTrigger', { cursor, editor, file })
        const cursorLine = editor.getLine(cursor.line)
        // check line contains prefix "columns:"
        if (!cursorLine.match(/^\s*columns\s*:/)) {
            // console.log('!check line contains prefix "columns:"')
            return null
        }
        // check cursor is after "columns:"
        if (!cursorLine.substring(0, cursor.ch).match(/^\s*columns\s*:/)) {
            // console.log('!check cursor is after "columns:"')
            return null
        }
        // check cursor inside jira-search fence
        if (!isInsideJiraSearchFence(editor, cursor.line)) {
            // console.log('!check cursor inside jira-search fence')
            return null
        }

        const strBeforeCursor = cursorLine.substring(0, cursor.ch)
        const strAfterColumnsKey = strBeforeCursor.split(':').slice(1).join(':')
        const lastColumn = strAfterColumnsKey.split(',').pop()

        return {
            start: { line: cursor.line, ch: cursor.ch - lastColumn.length },
            end: cursor,
            query: lastColumn,
        }
    }

    getSuggestions(context: EditorSuggestContext): SuggestionEntry[] | Promise<SuggestionEntry[]> {
        const suggestions: SuggestionEntry[] = []
        let query = context.query.trim().toUpperCase()
        const isCompact = query.startsWith(COMPACT_SYMBOL)
        query = query.replace(new RegExp(`^${COMPACT_SYMBOL}`), '')

        // Standard fields
        if (!query.startsWith('$')) {
            for (const column of Object.values(ESearchColumnsTypes)) {
                if (suggestions.length >= this.limit) break
                if (column.startsWith(query) && column !== ESearchColumnsTypes.CUSTOM_FIELD) {
                    suggestions.push({
                        name: column,
                        isCompact: isCompact,
                        isCustomField: false,
                    })
                }
            }
        }
        // Custom fields. A name several fields have is in the list once per field, it is suggested once,
        // followed by the ids of these fields
        query = query.replace(/^\$/, '')
        const duplicateIds = getDuplicateFieldIds()
        const sharedIds = new Set([...duplicateIds.values()].flat())
        const suggested = new Set<string>()
        const suggest = (name: string, detail?: string) => {
            if (suggestions.length < this.limit && !suggested.has(name)) {
                suggested.add(name)
                suggestions.push({ name, isCompact, isCustomField: true, detail })
            }
        }
        for (const column of SettingsData.cache.columns) {
            if (suggestions.length >= this.limit) break
            if (column.toUpperCase().startsWith(query)) {
                // An id gets its name when the name alone doesn't tell the field
                const names = getFieldNames(column)
                suggest(column, sharedIds.has(column) || names.length > 1 ? names.join(' / ') : undefined)
                for (const id of duplicateIds.get(column.toUpperCase()) || []) {
                    suggest(id, getFieldNames(id).join(' / '))
                }
            }
        }

        return suggestions
    }

    renderSuggestion(value: SuggestionEntry, el: HTMLElement): void {
        // console.log('renderSuggestion', { value, el })
        if (value.isCompact) {
            el.createSpan({ text: COMPACT_SYMBOL, cls: 'jira-issue-suggestion is-compact' })
        }
        if (value.isCustomField) {
            el.createSpan({ text: '$', cls: 'jira-issue-suggestion is-custom-field' })
        }
        el.createSpan({ text: value.name, cls: 'jira-issue-suggestion' })
        if (value.detail) {
            el.createSpan({ text: value.detail, cls: 'jira-issue-suggestion is-detail' })
        }
    }

    selectSuggestion(value: SuggestionEntry, evt: MouseEvent | KeyboardEvent): void {
        // console.log('selectSuggestion', { value, evt }, this.context)
        if (!this.context) return

        const selectedColumn = ' ' + (value.isCompact ? COMPACT_SYMBOL : '') + (value.isCustomField ? '$' : '') + value.name + ', '
        this.context.editor.replaceRange(selectedColumn, this.context.start, this.context.end, 'jira-issue')
    }
}