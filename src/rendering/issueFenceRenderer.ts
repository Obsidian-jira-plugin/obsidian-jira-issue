import { MarkdownPostProcessorContext } from "obsidian"
import { IJiraIssue } from "../interfaces/issueInterfaces"
import JiraClient from "../client/jiraClient"
import LastGoodCache from "../lastGoodCache"
import ObjectsCache from "../objectsCache"
import RC from "./renderingCommon"
import { COMMENT_REGEX, JIRA_KEY_REGEX } from "../interfaces/settingsInterfaces"

const ISSUE_REGEX = new RegExp(`^\\s*(${JIRA_KEY_REGEX})\\s*$`, 'i')
// The issue url may end with a query string or fragment, e.g. ?atlOrigin=... from Jira Cloud
const ISSUE_LINK_REGEX = new RegExp(`\\/(${JIRA_KEY_REGEX})(?:[?#]\\S*)?\\s*$`, 'i')

export function getIssueKey(line: string): string | null {
    if (COMMENT_REGEX.test(line)) {
        return null
    }
    const matches = line.match(ISSUE_REGEX)
    if (matches) {
        return matches[1]
    }
    const matchesLink = line.match(ISSUE_LINK_REGEX)
    if (matchesLink) {
        return matchesLink[1]
    }
    return null
}

function updateRenderedIssues(el: HTMLElement, renderedItems: Record<string, HTMLElement>): void {
    if (!Object.isEmpty(renderedItems)) {
        el.replaceChildren(RC.renderContainer(Object.values(renderedItems)))
    } else {
        el.replaceChildren(RC.renderContainer([renderNoItems()]))
    }
}

function renderNoItems(): HTMLElement {
    const tagsRow = createDiv('ji-tags has-addons')
    createSpan({ cls: 'ji-tag is-danger is-light', text: 'JiraIssue', parent: tagsRow })
    createSpan({ cls: 'ji-tag is-danger', text: 'No valid issues found', parent: tagsRow })
    return tagsRow
}

export const IssueFenceRenderer = async (source: string, el: HTMLElement, ctx: MarkdownPostProcessorContext): Promise<void> => {
    const renderedItems: Record<string, HTMLElement> = {}
    for (const line of source.split('\n')) {
        const issueKey = getIssueKey(line)
        if (issueKey) {
            // console.log(`Issue found: ${issueKey}`)
            const cachedIssue = ObjectsCache.get(issueKey)
            if (cachedIssue) {
                if (cachedIssue.isError) {
                    renderedItems[issueKey] = RC.renderIssueFailure(issueKey, cachedIssue.data)
                } else {
                    renderedItems[issueKey] = RC.renderIssueOrError(issueKey, cachedIssue.data as IJiraIssue)
                }
            } else {
                // console.log(`Issue not available in the cache`)
                renderedItems[issueKey] = RC.renderLoadingItem(issueKey)
                const generation = LastGoodCache.generation()
                JiraClient.getIssue(issueKey).then(newIssue => {
                    const issue = ObjectsCache.add(issueKey, newIssue).data as IJiraIssue
                    renderedItems[issueKey] = RC.renderIssueOrError(issueKey, issue, false, () => LastGoodCache.rememberIssue(issueKey, issue, generation))
                    updateRenderedIssues(el, renderedItems)
                }, err => {
                    ObjectsCache.add(issueKey, err, true)
                    renderedItems[issueKey] = RC.renderIssueFailure(issueKey, err)
                    updateRenderedIssues(el, renderedItems)
                })
            }
        }
    }
    updateRenderedIssues(el, renderedItems)
}
