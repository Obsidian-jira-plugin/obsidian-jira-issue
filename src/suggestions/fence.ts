import { Editor } from "obsidian"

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
