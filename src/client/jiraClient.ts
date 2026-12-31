import ms from 'ms'
import { Platform, requestUrl, RequestUrlParam, RequestUrlResponse } from 'obsidian'
import { AVATAR_RESOLUTION, EAuthenticationTypes, IJiraIssueAccountSettings } from '../interfaces/settingsInterfaces'
import { ESprintState, IJiraAutocompleteField, IJiraBoard, IJiraDevStatus, IJiraField, IJiraFieldSchema, IJiraIssue, IJiraSearchResults, IJiraSprint, IJiraStatus, IJiraUser, IJiraWorklog } from '../interfaces/issueInterfaces'
import { DEFAULT_ACCOUNT, DEFAULT_SETTINGS, SettingsData } from "../settings"
import { getIssueTypeIconUrl, getPriorityIconUrl } from '../rendering/jiraIcons'
import LastGoodCache, { CustomFieldName } from '../lastGoodCache'
import { deepCopy, toDisplayText } from '../utils'

interface RequestOptions {
    method: string
    path: string
    path2025?: string
    queryParameters?: URLSearchParams
    queryParameters2025?: URLSearchParams
    account?: IJiraIssueAccountSettings
    noBasePath?: boolean
    body?: string
}

function getMimeType(imageBuffer: ArrayBuffer): string {
    if (!imageBuffer) return null
    const imageBufferUint8 = new Uint8Array(imageBuffer.slice(0, 4))
    const bytes: string[] = []
    imageBufferUint8.forEach((byte) => {
        bytes.push(byte.toString(16))
    })
    const hex = bytes.join('').toUpperCase()
    switch (hex) {
        case '89504E47':
            return 'image/png'
        case '47494638':
            return 'image/gif'
        case 'FFD8FFDB':
        case 'FFD8FFE0':
        case 'FFD8FFE1':
            return 'image/jpeg'
        case '3C737667':
        case '3C3F786D':
            return 'image/svg+xml'
        default:
            SettingsData.logImagesFetch && console.error('Image mimeType not found:', hex)
            return null
    }
}

function bufferBase64Encode(b: ArrayBuffer) {
    if (!b) return ''
    const a = new Uint8Array(b)
    if (Platform.isMobileApp) {
        return btoa(String.fromCharCode(...a))
    } else {
        return Buffer.from(a).toString('base64')
    }
}

function base64Encode(s: string) {
    if (Platform.isMobileApp) {
        return btoa(s)
    } else {
        return Buffer.from(s).toString('base64')
    }
}

function buildUrl(host: string, requestOptions: RequestOptions, use2025Api: boolean): string {
    const basePath = requestOptions.noBasePath ? '' : SettingsData.apiBasePath
    // Normalize URL parts to prevent double slashes
    const normalizedHost = host.endsWith('/') ? host.slice(0, -1) : host
    const normalizedBasePath = basePath ? (basePath.startsWith('/') ? basePath : '/' + basePath) : ''
    const path = (use2025Api && requestOptions.path2025) ? requestOptions.path2025 : requestOptions.path
    const normalizedPath = path.startsWith('/') ? path : '/' + path

    const url = new URL(`${normalizedHost}${normalizedBasePath}${normalizedPath}`)
    const queryParameters = (use2025Api && requestOptions.queryParameters2025) ? requestOptions.queryParameters2025 : requestOptions.queryParameters
    if (queryParameters) {
        url.search = queryParameters.toString()
    }
    return url.toString()
}

function buildHeaders(account: IJiraIssueAccountSettings): Record<string, string> {
    const requestHeaders: Record<string, string> = {
        'User-Agent': 'obsidian-jira-issue-plugin',
        'X-Atlassian-Token': 'no-check',
        'Accept': 'application/json',
    }
    if (account.authenticationType === EAuthenticationTypes.BASIC || account.authenticationType === EAuthenticationTypes.CLOUD) {
        requestHeaders['Authorization'] = 'Basic ' + base64Encode(`${account.username}:${account.password}`)
    } else if (account.authenticationType === EAuthenticationTypes.BEARER_TOKEN) {
        requestHeaders['Authorization'] = `Bearer ${account.bareToken}`
    }
    return requestHeaders
}

function getResponseHeader(response: RequestUrlResponse, headerName: string): string | undefined {
    if (!response || !response.headers) {
        return undefined
    }
    const normalizedHeaderName = headerName.toLowerCase()
    const matchingHeader = Object.keys(response.headers).find(header => header.toLowerCase() === normalizedHeaderName)
    return matchingHeader ? response.headers[matchingHeader] : undefined
}

function hasJsonBody(response: RequestUrlResponse): boolean {
    if (!response) {
        return false
    }
    try {
        // response.json is a lazy getter that parses the body on first access and throws
        // (e.g. SyntaxError) if it isn't valid JSON, regardless of what content-type says.
        if (response.json !== undefined && response.json !== null) {
            return true
        }
    } catch {
        // Fall through to parsing response.text instead.
    }
    if (typeof response.text === 'string' && response.text.trim()) {
        try {
            response.json = JSON.parse(response.text) as unknown
            return true
        } catch {
            return false
        }
    }
    return false
}

function isTextResponse(response: RequestUrlResponse): boolean {
    if (!response || response.text === undefined) {
        return false
    }
    const contentType = getResponseHeader(response, 'content-type')
    const normalizedContentType = contentType && contentType.toLowerCase()
    return !normalizedContentType || normalizedContentType.includes('text') || normalizedContentType.includes('html')
}

// The answer of Jira, with the account that answered
async function sendRequest<T = unknown>(requestOptions: RequestOptions): Promise<T> {
    let response: RequestUrlResponse
    if (requestOptions.account) {
        response = await sendRequestWithAccount(requestOptions.account, requestOptions)

        if (response.status === 200 && hasJsonBody(response)) {
            return { ...response.json, account: requestOptions.account } as T
        }
    } else {
        for (let i = 0; i < SettingsData.accounts.length; i++) {
            const account = SettingsData.accounts[i]
            response = await sendRequestWithAccount(account, requestOptions)

            if (response.status === 200 && hasJsonBody(response)) {
                return { ...response.json, account: account } as T
            } else if (Math.floor(response.status / 100) !== 4) {
                break
            }
        }
    }

    const json = hasJsonBody(response) ? response.json as { errorMessages?: string[], message?: string } : null
    if (json?.errorMessages) {
        throw new Error(json.errorMessages.join('\n'))
    } else if (response && response.status) {
        let errorMsg
        switch (response.status) {
            case 400:
                throw new Error(`Bad Request: The query is not valid`)
            case 401:
                throw new Error(`Unauthorized: Please check your authentication credentials`)
            case 403:
                throw new Error(`Forbidden: You don't have permission to access this resource. Check your API token permissions and Jira project access.`)
            case 404:
                throw new Error(`Not Found: Issue does not exist`)
            case 410:
                throw new Error(`Missing API: Activate the 2025 search api in the Jira Issue account settings`)
            default:
                if (json?.message) {
                    errorMsg = json.message
                } else if (isTextResponse(response) && response.text.includes('<title>Log in')) {
                    errorMsg = 'Login required'
                } else {
                    errorMsg = `HTTP ${response.status}`
                }
                throw new Error(`Jira API ${response.status} Error: ${errorMsg}`)
        }
    } else {
        // No account to ask, or the request failed without an answer (e.g. no network)
        throw response instanceof Error ? response : new Error(response === undefined ? '' : toDisplayText(response))
    }
}

class RequestTimeoutError extends Error { }

const MIN_REQUEST_TIMEOUT_MS = 1000
// setTimeout fires right away for longer delays (about 24.8 days)
const MAX_REQUEST_TIMEOUT_MS = 2 ** 31 - 1

function getRequestTimeoutMs(): number {
    const value = (SettingsData.requestTimeout || '').trim() || DEFAULT_SETTINGS.requestTimeout
    // ms() reads a plain number as milliseconds, but "30" here means 30 seconds
    const timeout = /^\d+(\.\d+)?$/.test(value) ? Number(value) * 1000 : ms(value)
    if (!(timeout > 0)) {
        return ms(DEFAULT_SETTINGS.requestTimeout)
    }
    return Math.min(Math.max(timeout, MIN_REQUEST_TIMEOUT_MS), MAX_REQUEST_TIMEOUT_MS)
}

// requestUrl has no timeout: a request sent on a connection that stopped working (e.g. right
// after switching VPN) never settles, and the issue would stay on "Loading ..." forever
function requestUrlWithTimeout(requestUrlParam: RequestUrlParam): Promise<RequestUrlResponse> {
    const timeoutMs = getRequestTimeoutMs()
    return new Promise((resolve, reject) => {
        const timer = window.setTimeout(() => {
            reject(new RequestTimeoutError(`Timeout: Jira did not answer within ${ms(timeoutMs, { long: true })}`))
        }, timeoutMs)
        Promise.resolve(requestUrl(requestUrlParam)).then(response => {
            window.clearTimeout(timer)
            resolve(response)
        }, (error: Error) => {
            // requestUrl rejects with an Error that carries the HTTP status
            window.clearTimeout(timer)
            reject(error)
        })
    })
}

async function sendRequestWithAccount(account: IJiraIssueAccountSettings, requestOptions: RequestOptions): Promise<RequestUrlResponse> {
    let response: RequestUrlResponse
    const requestUrlParam: RequestUrlParam = {
        method: requestOptions.method,
        url: buildUrl(account.host, requestOptions, account.use2025Api),
        headers: buildHeaders(account),
        contentType: 'application/json',
        body: requestOptions.body,
    }
    try {
        response = await requestUrlWithTimeout(requestUrlParam)
        SettingsData.logRequestsResponses && console.debug('JiraIssue:Fetch:', { request: requestUrlParam, response })
    } catch (errorResponse: unknown) {
        SettingsData.logRequestsResponses && console.warn('JiraIssue:Fetch:', { request: requestUrlParam, response: errorResponse })
        if (errorResponse instanceof RequestTimeoutError) {
            throw errorResponse
        }
        response = errorResponse as RequestUrlResponse
    }
    return response
}

async function preFetchImage(account: IJiraIssueAccountSettings, url: string): Promise<string> {
    if (!url || typeof url !== 'string') {
        return url || ''
    }
    // Pre fetch only images hosted on the Jira server
    if (!account || !account.host || !url.startsWith(account.host)) {
        return url
    }

    const options = {
        url: url,
        method: 'GET',
        headers: buildHeaders(account),
    }
    let response: RequestUrlResponse
    try {
        response = await requestUrlWithTimeout(options)
        SettingsData.logImagesFetch && console.debug('JiraIssue:FetchImage:', { request: options, response })
    } catch (errorResponse: unknown) {
        SettingsData.logImagesFetch && console.warn('JiraIssue:FetchImage:', { request: options, response: errorResponse })
        response = errorResponse as RequestUrlResponse
    }

    if (response.status === 200) {
        const mimeType = getMimeType(response.arrayBuffer)
        if (mimeType) {
            return `data:${mimeType};base64,` + bufferBase64Encode(response.arrayBuffer)
        }
    }
    return null
}

async function fetchIssueImages(issue: IJiraIssue) {
    const disableImages = issue.account?.disableImageFetch
    if (issue.fields) {
        if (issue.fields.issuetype && issue.fields.issuetype.iconUrl) {
            if (disableImages) {
                issue.fields.issuetype.iconUrl = getIssueTypeIconUrl(issue.fields.issuetype.name)
            } else {
                issue.fields.issuetype.iconUrl = await preFetchImage(issue.account, issue.fields.issuetype.iconUrl)
            }
        }
        if (issue.fields.reporter) {
            if (disableImages) {
                if (issue.fields.reporter.avatarUrls) {
                    issue.fields.reporter.avatarUrls[AVATAR_RESOLUTION] = ""
                }
            } else if (issue.fields.reporter.avatarUrls && issue.fields.reporter.avatarUrls[AVATAR_RESOLUTION]) {
                issue.fields.reporter.avatarUrls[AVATAR_RESOLUTION] = await preFetchImage(issue.account, issue.fields.reporter.avatarUrls[AVATAR_RESOLUTION])
            }
        }
        if (issue.fields.assignee && issue.fields.assignee.avatarUrls) {
            if (disableImages) {
                issue.fields.assignee.avatarUrls[AVATAR_RESOLUTION] = ""
            } else if (issue.fields.assignee.avatarUrls[AVATAR_RESOLUTION]) {
                issue.fields.assignee.avatarUrls[AVATAR_RESOLUTION] = await preFetchImage(issue.account, issue.fields.assignee.avatarUrls[AVATAR_RESOLUTION])
            }
        }
        if (issue.fields.priority && issue.fields.priority.iconUrl) {
            if (disableImages) {
                issue.fields.priority.iconUrl = getPriorityIconUrl(issue.fields.priority.name)
            } else {
                issue.fields.priority.iconUrl = await preFetchImage(issue.account, issue.fields.priority.iconUrl)
            }
        }
    }
}

// A failed load of the custom field names is tried again at most this often per account,
// so an account whose /field keeps failing doesn't send a request on every render
const CUSTOM_FIELDS_RETRY_INTERVAL_MS = 60 * 1000

interface ICustomFieldsState {
    // The names of the account are known, from this load or an earlier one
    loaded: boolean
    loading: Promise<boolean> | null
    lastAttempt: number
    // Names loaded for another host don't count, e.g. after the host of the account was changed
    host: string
}

// One entry per account, replaced as a whole when a full update starts. Loads started for an
// older set don't change names or column suggestions anymore once they finish
let customFieldsStates = new Map<IJiraIssueAccountSettings, ICustomFieldsState>()
// The set of the last full update that has finished, null while one is running
let customFieldsSettled: Map<IJiraIssueAccountSettings, ICustomFieldsState> = null

// Accounts whose names were saved at an earlier start, not loaded from Jira. They are used to show
// saved results when /field can't be loaded (e.g. offline start), but a name that isn't among them
// may still exist, so they don't count as loaded
const accountsWithSavedNames = new WeakSet<IJiraIssueAccountSettings>()

function hasCustomFieldNames(account: IJiraIssueAccountSettings): boolean {
    return !accountsWithSavedNames.has(account) && Object.keys(account.cache?.customFieldsNameToId || {}).length > 0
}

// Builds the new maps first, so a response that can't be read leaves the names of an earlier load untouched.
// Returns the custom fields, in the order of the answer, to save them
function applyAccountCustomFields(account: IJiraIssueAccountSettings, response: IJiraField[]): CustomFieldName[] {
    // A 200 answer that isn't a field list (e.g. from a proxy or login page) must not replace earlier names
    // (sendRequest adds the account to every answer, which isn't part of the list)
    const isField = ([key, field]: [string, unknown]) => key !== 'account' && !!field && typeof field === 'object' && 'id' in field
    if (!Object.entries(response).some(isField)) {
        throw new Error('The answer of /field contains no fields')
    }
    const fields: CustomFieldName[] = []
    const types: Record<string, IJiraFieldSchema> = {}
    // An object with the indexes as keys, see sendRequest
    for (const field of Object.values(response)) {
        if (field.custom && field.schema && field.schema.customId && typeof field.name === 'string') {
            fields.push([field.schema.customId.toString(), field.name])
            types[field.schema.customId] = field.schema
        }
    }
    setAccountCustomFields(account, fields, types)
    accountsWithSavedNames.delete(account)
    return fields
}

function setAccountCustomFields(account: IJiraIssueAccountSettings, fields: CustomFieldName[], types: Record<string, IJiraFieldSchema>): void {
    const idToName: Record<string, string> = {}
    const nameToId: Record<string, string> = {}
    const idsByName: Record<string, string[]> = {}
    for (const [id, name] of fields) {
        idToName[id] = name
        nameToId[name] = id
        // A field listed twice (e.g. by a proxy) doesn't make its name ambiguous. Columns find names
        // in any case, so "Story Points" and "Story points" are the same name
        const ids = idsByName[name.toUpperCase()] ||= []
        if (!ids.includes(id)) {
            ids.push(id)
        }
    }
    // Jira allows several fields with the same name (e.g. one "Story Points" per project type).
    // The name keeps reading the last one, as before, and the table header tells about the others.
    // Keyed by the upper case name
    const duplicateIds = Object.fromEntries(Object.entries(idsByName).filter(([, ids]) => ids.length > 1))
    // Virtual field mapping for deprecated Epic fields and Parent fields (only if not provided by Jira server)
    if (!nameToId['EPIC NAME']) nameToId['EPIC NAME'] = 'VIRTUAL_EPIC_NAME'
    if (!nameToId['Epic Name']) nameToId['Epic Name'] = 'VIRTUAL_EPIC_NAME'
    if (!nameToId['EPIC LINK']) nameToId['EPIC LINK'] = 'VIRTUAL_EPIC_NAME'
    if (!nameToId['Epic Link']) nameToId['Epic Link'] = 'VIRTUAL_EPIC_NAME'
    idToName['VIRTUAL_EPIC_NAME'] = 'EPIC NAME'

    if (!nameToId['PARENT']) nameToId['PARENT'] = 'VIRTUAL_PARENT'
    if (!nameToId['Parent']) nameToId['Parent'] = 'VIRTUAL_PARENT'
    if (!nameToId['PARENT LINK']) nameToId['PARENT LINK'] = 'VIRTUAL_PARENT'
    if (!nameToId['Parent Link']) nameToId['Parent Link'] = 'VIRTUAL_PARENT'
    idToName['VIRTUAL_PARENT'] = 'PARENT'

    if (!account.cache) {
        account.cache = deepCopy(DEFAULT_ACCOUNT.cache)
    }
    account.cache.customFieldsIdToName = idToName
    account.cache.customFieldsNameToId = nameToId
    account.cache.customFieldsType = types
    account.cache.customFieldsDuplicateIds = duplicateIds
}

// For an account without names loaded from Jira: the names saved for its host, if there are any.
// Names saved for another host (e.g. after the host was changed) are dropped
function restoreSavedCustomFields(account: IJiraIssueAccountSettings): void {
    if (hasCustomFieldNames(account)) {
        return
    }
    const saved = LastGoodCache.getCustomFieldNames(account)
    if (saved) {
        setAccountCustomFields(account, saved, {})
        accountsWithSavedNames.add(account)
    } else if (accountsWithSavedNames.has(account)) {
        account.cache.customFieldsIdToName = {}
        account.cache.customFieldsNameToId = {}
        account.cache.customFieldsType = {}
        account.cache.customFieldsDuplicateIds = {}
        accountsWithSavedNames.delete(account)
    }
}

// Loaded from Jira, or saved at an earlier start
function hasAnyCustomFieldNames(account: IJiraIssueAccountSettings, state: ICustomFieldsState): boolean {
    return state.loaded || accountsWithSavedNames.has(account)
}

// Also used for names of an earlier load, as a full update starts with empty suggestions
function addColumnSuggestions(account: IJiraIssueAccountSettings): void {
    for (const [id, name] of Object.entries(account.cache?.customFieldsIdToName || {})) {
        if (!id.startsWith('VIRTUAL_')) {
            SettingsData.cache.columns.push(id, String(name).toUpperCase())
        }
    }
}

function isCurrent(states: Map<IJiraIssueAccountSettings, ICustomFieldsState>, account: IJiraIssueAccountSettings, state: ICustomFieldsState): boolean {
    return states === customFieldsStates && account.host === state.host
}

// true when the names of this account are known afterwards, from this load or an earlier one
function loadAccountCustomFields(account: IJiraIssueAccountSettings, states: Map<IJiraIssueAccountSettings, ICustomFieldsState>): Promise<boolean> {
    const state = states.get(account)
    if (state.loading !== null) {
        return state.loading
    }
    state.loading = (async () => {
        // Names loaded before a "Clear cache" are not saved
        const generation = LastGoodCache.generation()
        let response: IJiraField[] = null
        try {
            response = await sendRequest<IJiraField[]>(
                {
                    method: 'GET',
                    path: `/field`,
                    account: account,
                }
            )
        } catch (e) {
            console.error('Error while retrieving custom fields list of account:', account.alias, e)
        }
        // Counted from the end, so a request that times out doesn't shorten the wait before the next one
        state.lastAttempt = Date.now()
        state.loading = null
        if (!isCurrent(states, account, state)) {
            // A newer full update or another host owns the names and suggestions now
            return false
        }
        try {
            if (response) {
                const fields = applyAccountCustomFields(account, response)
                state.loaded = true
                LastGoodCache.rememberCustomFieldNames(account, fields, generation)
            }
            if (states === customFieldsSettled) {
                // A retry after the full update: the list is built again, so names a successful load
                // replaced are dropped and those of a failed one aren't added twice
                buildColumnSuggestions(states)
            } else if (hasAnyCustomFieldNames(account, state)) {
                // The name maps are only replaced after a successful load, so earlier names are still valid
                addColumnSuggestions(account)
            }
        } catch (e) {
            console.error('Error while reading custom fields list of account:', account.alias, e)
        }
        return state.loaded
    })()
    return state.loading
}

async function updateAllCustomFields(states: Map<IJiraIssueAccountSettings, ICustomFieldsState>): Promise<void> {
    SettingsData.cache.columns = []
    for (const account of SettingsData.accounts) {
        // Before the loads, so saved results can be shown with their custom field columns right away
        restoreSavedCustomFields(account)
        states.set(account, { loaded: hasCustomFieldNames(account), loading: null, lastAttempt: 0, host: account.host })
    }
    // In parallel, so an account that is slow or unreachable (until the request timeout) doesn't hold up the others
    await Promise.all(SettingsData.accounts.map(account => loadAccountCustomFields(account, states)))
    if (states !== customFieldsStates) {
        return
    }
    customFieldsSettled = states
    // The loads add their suggestions as they finish. In account order, they stay the same from one start to the next
    buildColumnSuggestions(states)
}

function buildColumnSuggestions(states: Map<IJiraIssueAccountSettings, ICustomFieldsState>): void {
    SettingsData.cache.columns = []
    for (const account of SettingsData.accounts) {
        const state = states.get(account)
        if (state && hasAnyCustomFieldNames(account, state)) {
            addColumnSuggestions(account)
        }
    }
    for (const column of ['EPIC NAME', 'EPIC LINK', 'PARENT', 'PARENT LINK']) {
        if (SettingsData.cache.columns.indexOf(column) === -1) {
            SettingsData.cache.columns.push(column)
        }
    }
}

// Resolves once the custom field names being loaded are known, right away when none are loading.
// false when the names of this account could not be loaded (e.g. timeout or 403 on /field).
// Callers have just had an answer from Jira, so names that failed before are loaded again,
// at most once per CUSTOM_FIELDS_RETRY_INTERVAL_MS
async function customFieldsLoaded(account: IJiraIssueAccountSettings): Promise<boolean> {
    if (!account) {
        return true
    }
    // Only the load of this account is waited for, not those of the other accounts.
    // A full update started while waiting replaces the result of the load waited for
    let states: Map<IJiraIssueAccountSettings, ICustomFieldsState>
    let state: ICustomFieldsState
    for (;;) {
        states = customFieldsStates
        state = states.get(account)
        if (!state || state.loading === null) {
            break
        }
        await state.loading
        if (states === customFieldsStates) {
            break
        }
    }

    if (!state) {
        return true
    }
    if (account.host !== state.host) {
        // The host changed and the full update for the new one hasn't started yet
        return false
    }
    if (state.loaded) {
        return true
    }
    if (state.loading === null && Date.now() - state.lastAttempt < CUSTOM_FIELDS_RETRY_INTERVAL_MS) {
        return false
    }
    const loaded = await loadAccountCustomFields(account, states)
    if (states !== customFieldsStates) {
        // A full update started during the retry, its result counts
        return customFieldsLoaded(account)
    }
    return loaded
}

// The 2025 search API (/search/jql) does not return a total, unlike the deprecated /search.
// Jira Cloud's approximate-count endpoint is the replacement for getting a count on its own
async function fetchApproximateCount(query: string, account: IJiraIssueAccountSettings): Promise<number> {
    const result = await sendRequest<{ count?: number }>(
        {
            method: 'POST',
            path: '/search/approximate-count',
            account: account,
            body: JSON.stringify({ jql: query }),
        }
    )
    if (typeof result.count !== 'number') {
        throw new Error('Jira did not return the number of issues')
    }
    return result.count
}

// A page of the 2025 search API (/search/jql). It has no startAt: the next page is asked for with
// nextPageToken, an opaque string Jira returns with the page
interface IJiraSearchPage2025 extends IJiraSearchResults {
    nextPageToken?: string
}

// With only the key requested, /search/jql returns up to this many issues per page
const MAX_SKIPPED_ISSUES_PER_PAGE_2025 = 5000
// Jira can return an empty page with a token (e.g. issues the user may not see are left out), but not forever
const MAX_EMPTY_PAGES_2025 = 10

function searchParameters2025(query: string, fields: string, maxResults: string, nextPageToken: string = null): URLSearchParams {
    const queryParameters = new URLSearchParams({ jql: query, fields, maxResults })
    if (nextPageToken) {
        queryParameters.set('nextPageToken', nextPageToken)
    }
    return queryParameters
}

// Asks for at most the issues still to skip, so a page never goes past the offset
function skipParameters2025(query: string, toSkip: number, nextPageToken: string = null): URLSearchParams {
    return searchParameters2025(query, 'key', Math.min(toSkip, MAX_SKIPPED_ISSUES_PER_PAGE_2025).toString(), nextPageToken)
}

export default {

    async getIssue(this: void, issueKey: string, options: { fields?: string[], account?: IJiraIssueAccountSettings } = {}): Promise<IJiraIssue> {
        const opt = {
            fields: (options.fields && options.fields.length > 0) ? options.fields : ['*all'],
            account: options.account || null,
        }
        const queryParameters = new URLSearchParams({
            fields: opt.fields.join(','),
        })
        const issue = await sendRequest<IJiraIssue>(
            {
                method: 'GET',
                path: `/issue/${issueKey}`,
                account: opt.account,
                queryParameters: queryParameters,
            }
        )
        await fetchIssueImages(issue)
        return issue
    },

    async getSearchResults(this: void, query: string, options: { limit?: number, offset?: number, fields?: string[], account?: IJiraIssueAccountSettings } = {}): Promise<IJiraSearchResults> {
        const opt = {
            fields: options.fields || ['*all'],
            // Jira only takes whole numbers, for startAt as for the number of issues to skip
            offset: Math.max(Math.floor(Number(options.offset) || 0), 0),
            limit: options.limit || 50,
            account: options.account || null,
        }
        // Infinity or a huge number would be sent as startAt, or skip every matching issue with the 2025 API
        if (!Number.isSafeInteger(opt.offset)) {
            throw new Error('The offset must be a finite number')
        }
        const fields = opt.fields.join(',')
        const maxResults = opt.limit > 0 ? opt.limit.toString() : ''
        const queryParameters = new URLSearchParams({
            jql: query,
            fields,
            startAt: opt.offset > 0 ? opt.offset.toString() : '',
            maxResults,
        })
        const search = (queryParameters2025: URLSearchParams, account: IJiraIssueAccountSettings) => sendRequest<IJiraSearchPage2025>(
            {
                method: 'GET',
                path: '/search',
                path2025: '/search/jql',
                queryParameters: queryParameters,
                queryParameters2025: queryParameters2025,
                account: account,
            }
        )
        // A failed request is told apart from a failed search, as skipping takes several requests
        const skip = async (toSkip: number, nextPageToken: string, account: IJiraIssueAccountSettings) => {
            try {
                return await search(skipParameters2025(query, toSkip, nextPageToken), account)
            } catch (err) {
                throw new Error(`Failed while skipping to offset ${opt.offset}: ${err instanceof Error ? err.message : String(err)}`)
            }
        }
        // The 2025 search API has no startAt, so the offset is reached by skipping that many issues,
        // in pages with only the key. Without an account given, the first request is already the
        // first of these pages for an account with the 2025 API, and startAt for the others
        let searchResults = await (opt.offset > 0 && opt.account?.use2025Api
            ? skip(opt.offset, null, opt.account)
            : search(opt.offset > 0 ? skipParameters2025(query, opt.offset) : searchParameters2025(query, fields, maxResults), opt.account))
        const account = searchResults.account
        if (opt.offset > 0 && account?.use2025Api) {
            let skipped = 0
            let emptyPages = 0
            for (;;) {
                const pageSize = searchResults.issues?.length || 0
                skipped += pageSize
                // Pages ask for at most the issues still to skip. Issues past the offset would only have their
                // key, and leaving them out would lose them, so a page with more is an error
                if (skipped > opt.offset) {
                    throw new Error(`Jira returned more issues than asked for while skipping to offset ${opt.offset}`)
                }
                if (searchResults.isLast || !searchResults.nextPageToken) {
                    // No issues after the offset
                    return { issues: [], startAt: opt.offset, isLast: true, account }
                }
                if (skipped >= opt.offset) {
                    break
                }
                emptyPages = pageSize === 0 ? emptyPages + 1 : 0
                if (emptyPages >= MAX_EMPTY_PAGES_2025) {
                    throw new Error(`Jira returned ${emptyPages} empty pages in a row while skipping to offset ${opt.offset}`)
                }
                searchResults = await skip(opt.offset - skipped, searchResults.nextPageToken, account)
            }
            searchResults = await search(searchParameters2025(query, fields, maxResults, searchResults.nextPageToken), account)
            searchResults.startAt = opt.offset
        }
        // With the 2025 API, a page can be empty and still have a token. Ending there would lose
        // the issues after it, so the token is followed, as while skipping
        let emptyResultPages = 0
        while (!searchResults.issues?.length && !searchResults.isLast && searchResults.nextPageToken) {
            emptyResultPages++
            if (emptyResultPages >= MAX_EMPTY_PAGES_2025) {
                throw new Error(`Jira returned ${emptyResultPages} empty pages in a row`)
            }
            searchResults = { ...await search(searchParameters2025(query, fields, maxResults, searchResults.nextPageToken), account), startAt: searchResults.startAt }
        }
        // A last page can come without issues
        searchResults.issues = searchResults.issues || []
        for (const issue of searchResults.issues) {
            issue.account = searchResults.account
            await fetchIssueImages(issue)
        }
        return searchResults
    },

    // Number of issues matching the query, as search results without issues (total and account).
    // A known account with the 2025 API is asked for the count directly. Otherwise a search for
    // one key finds the account that answers, and with the 2025 API the count is asked after it
    async getSearchCount(this: void, query: string, options: { account?: IJiraIssueAccountSettings } = {}): Promise<IJiraSearchResults> {
        const account = options.account || (SettingsData.accounts.length === 1 ? SettingsData.accounts[0] : null)
        if (account?.use2025Api) {
            return { issues: [], total: await fetchApproximateCount(query, account), account }
        }
        const searchResults = await sendRequest<IJiraSearchResults>(
            {
                method: 'GET',
                path: '/search',
                path2025: '/search/jql',
                queryParameters: new URLSearchParams({ jql: query, fields: 'key', maxResults: '1' }),
                account: account,
            }
        )
        let total = searchResults.total
        if (total === undefined && searchResults.account?.use2025Api) {
            total = await fetchApproximateCount(query, searchResults.account)
        }
        if (typeof total !== 'number') {
            throw new Error('Jira did not return the number of issues')
        }
        return { issues: [], total, account: searchResults.account }
    },

    async updateStatusColorCache(this: void, status: string, account: IJiraIssueAccountSettings): Promise<void> {
        if (status in account.cache.statusColor) {
            return
        }
        const response = await sendRequest<IJiraStatus>(
            {
                method: 'GET',
                path: `/status/${status}`,
            }
        )
        account.cache.statusColor[status] = response.statusCategory.colorName
    },

    async updateCustomFieldsCache(this: void): Promise<void> {
        const states = new Map<IJiraIssueAccountSettings, ICustomFieldsState>()
        customFieldsStates = states
        customFieldsSettled = null
        await updateAllCustomFields(states)
    },

    customFieldsLoaded,

    // true when the custom field names of every account are known, so a name that isn't among them
    // really doesn't exist. While they are loading, or after a failed load (e.g. offline), an unknown
    // name may still be valid
    customFieldNamesKnown(this: void): boolean {
        const states = customFieldsSettled
        return states === customFieldsStates && SettingsData.accounts.every(account => {
            const state = states.get(account)
            return !!state && state.loaded && state.host === account.host
        })
    },

    // async updateJQLAutoCompleteCache(): Promise<void> {
    // const response = await sendRequest(
    //     {
    //         method: 'GET',
    //         path: `/jql/autocompletedata`,
    //     }
    // ) as IJiraAutocompleteData
    // settingData.cache.jqlAutocomplete = { fields: [], functions: {} }
    // for (const functionData of response.visibleFunctionNames) {
    //     for (const functionType of functionData.types) {
    //         if (functionType in settingData.cache.jqlAutocomplete.functions) {
    //             settingData.cache.jqlAutocomplete.functions[functionType].push(functionData.value)
    //         } else {
    //             settingData.cache.jqlAutocomplete.functions[functionType] = [functionData.value]
    //         }
    //     }
    // }
    // settingData.cache.jqlAutocomplete.fields = response.visibleFieldNames
    // },

    async getJQLAutoCompleteField(this: void, fieldName: string, fieldValue: string): Promise<IJiraAutocompleteField> {
        const queryParameters = new URLSearchParams({
            fieldName: fieldName,
            fieldValue: fieldValue,
        })
        return await sendRequest<IJiraAutocompleteField>(
            {
                method: 'GET',
                path: `/jql/autocompletedata/suggestions`,
                queryParameters: queryParameters,
            }
        )
    },

    async testConnection(this: void, account: IJiraIssueAccountSettings): Promise<boolean> {
        await sendRequest(
            {
                method: 'GET',
                path: `/project`,
                account: account,
            }
        )
        return true
    },

    async getLoggedUser(this: void, account: IJiraIssueAccountSettings = null): Promise<IJiraUser> {
        return await sendRequest<IJiraUser>(
            {
                method: 'GET',
                path: `/myself`,
                account: account,
            }
        )
    },

    async getDevStatus(this: void, issueId: string, options: { account?: IJiraIssueAccountSettings } = {}): Promise<IJiraDevStatus> {
        const opt = {
            account: options.account || null,
        }
        const queryParameters = new URLSearchParams({
            issueId: issueId,
        })
        return await sendRequest<IJiraDevStatus>(
            {
                method: 'GET',
                path: `/rest/dev-status/latest/issue/summary`,
                queryParameters: queryParameters,
                noBasePath: true,
                account: opt.account,
            }
        )
    },

    async getBoards(this: void, projectKeyOrId: string, options: { limit?: number, offset?: number, account?: IJiraIssueAccountSettings } = {}): Promise<IJiraBoard[]> {
        const opt = {
            offset: options.offset || 0,
            limit: options.limit || 50,
            account: options.account || null,
        }
        const queryParameters = new URLSearchParams({
            projectKeyOrId: projectKeyOrId,
            startAt: opt.offset > 0 ? opt.offset.toString() : '',
            maxResults: opt.limit > 0 ? opt.limit.toString() : '',
        })
        const boards = await sendRequest<{ values?: IJiraBoard[] }>(
            {
                method: 'GET',
                path: `/rest/agile/1.0/board`,
                queryParameters: queryParameters,
                noBasePath: true,
                account: opt.account,
            }
        )
        if (boards.values && boards.values.length) {
            return boards.values
        }
        return []
    },

    async getSprints(this: void, boardId: number, options: { limit?: number, offset?: number, state?: ESprintState[], account?: IJiraIssueAccountSettings } = {}): Promise<IJiraSprint[]> {
        const opt = {
            state: options.state || [],
            offset: options.offset || 0,
            limit: options.limit || 50,
            account: options.account || null,
        }
        const queryParameters = new URLSearchParams({
            state: opt.state.join(','),
            startAt: opt.offset > 0 ? opt.offset.toString() : '',
            maxResults: opt.limit > 0 ? opt.limit.toString() : '',
        })
        const sprints = await sendRequest<{ values?: IJiraSprint[] }>(
            {
                method: 'GET',
                path: `/rest/agile/1.0/board/${boardId}/sprint`,
                queryParameters: queryParameters,
                noBasePath: true,
                account: opt.account,
            }
        )
        if (sprints.values && sprints.values.length) {
            return sprints.values
        }
        return []
    },

    // All worklogs of an issue, page by page
    async getIssueWorklogs(this: void, issueKey: string, options: { account?: IJiraIssueAccountSettings } = {}): Promise<IJiraWorklog[]> {
        const worklogs: IJiraWorklog[] = []
        for (;;) {
            const page = await sendRequest<{ worklogs?: IJiraWorklog[], total?: number }>(
                {
                    method: 'GET',
                    path: `/issue/${issueKey}/worklog`,
                    account: options.account || null,
                    queryParameters: new URLSearchParams({ startAt: worklogs.length.toString() }),
                }
            )
            const pageWorklogs = page.worklogs || []
            worklogs.push(...pageWorklogs)
            if (pageWorklogs.length === 0 || worklogs.length >= (page.total ?? 0)) {
                return worklogs
            }
        }
    },

    async getSprint(this: void, sprintId: number, options: { account?: IJiraIssueAccountSettings } = {}): Promise<IJiraSprint> {
        const opt = {
            account: options.account || null
        }
        return await sendRequest(
            {
                method: 'GET',
                path: `/rest/agile/1.0/sprint/${sprintId}`,
                noBasePath: true,
                account: opt.account,
            }
        )
    },
}
