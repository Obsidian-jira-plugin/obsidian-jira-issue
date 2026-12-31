import colorsys from "colorsys"
import { IJiraIssueAccountSettings } from "./interfaces/settingsInterfaces"
import { SettingsData } from "./settings"

// JIRA_KEY_REGEX in lowercase too: Jira resolves /browse/abc-123
const JIRA_KEY_REGEX_ANY_CASE = '[A-Za-z][A-Za-z0-9_]*-[0-9]+'

export function getAccountByAlias(alias: string): IJiraIssueAccountSettings {
    if (alias) {
        const account = SettingsData.accounts.find(account => account.alias.toUpperCase() === alias.toUpperCase())
        if (!account) {
            throw new Error(`No accounts found with alias: ${alias}`)
        }
        return account
    } else {
        return null
    }
}

export function getAccountByHost(host: string): IJiraIssueAccountSettings {
    if (host) {
        return SettingsData.accounts.find(account => account.host === host) || null
    } else {
        return null
    }
}

// Issues written as a Jira URL are tied to that host, the others can come from any account
export function getIssueCacheKey(issueKey: string, host: string = null): string {
    return host ? `${host}/browse/${issueKey}` : issueKey
}

function escapeRegexp(str: string): string {
    return str.replace(/[|\\{}()[\]^$+*?.]/g, '\\$&').replace(/\//g, '\\/')
}

// Matches <host>/browse/<key> and, since Jira Cloud links issues that way too, <host>/jira/browse/<key>,
// with lowercase keys, one trailing slash, and a query string or fragment (e.g. ?atlOrigin=...).
// Sub pages (<key>/worklog) don't match. The query string stops before trailing punctuation and before
// Markdown delimiters (**, `, |) that directly follow the url.
// Longer hosts come first, so with the accounts https://a.org and https://a.org/jira, a link to
// https://a.org/jira/browse/<key> belongs to the second one.
// Groups: 1 = host, 2 = issue key
export function issueUrlRegexp(hosts: string[]): string {
    const hostsLongestFirst = [...hosts].sort((a, b) => b.length - a.length).map(escapeRegexp)
    return `(${hostsLongestFirst.join('|')})(?:\\/jira)?\\/browse\\/(${JIRA_KEY_REGEX_ANY_CASE})\\/?(?![A-Za-z0-9_/])(?:[?#][^\\s)\\]>*|\`]*[^\\s)\\]>*|\`.,;:!?])?`
}

function randomBetween(min: number, max: number) {
    return Math.floor(Math.random() * (max - min + 1)) + min
}

export function getRandomHexColor(): string {
    return colorsys.hslToHex(randomBetween(0, 359), randomBetween(40, 100), randomBetween(45, 75))
}

export function getRandomRGBColor(): { r: number, g: number, b: number } {
    return colorsys.hslToRgb(randomBetween(0, 359), randomBetween(40, 100), randomBetween(45, 75))
}

export function deepCopy<T>(obj: T): T {
    return JSON.parse(JSON.stringify(obj)) as T
}

// Text of any value for the UI: objects as JSON instead of "[object Object]"
export function toDisplayText(value: unknown): string {
    if (typeof value === 'string') {
        return value
    }
    if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') {
        return String(value)
    }
    try {
        // undefined for undefined, functions and symbols
        return JSON.stringify(value) ?? typeof value
    } catch {
        // A circular structure
        return Object.prototype.toString.call(value) as string
    }
}
