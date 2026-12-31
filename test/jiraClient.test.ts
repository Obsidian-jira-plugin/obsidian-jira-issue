import * as obsidian from 'obsidian'
import JiraClient from '../src/client/jiraClient'
import { TestAccountOpen } from './testData'
import { DEFAULT_SETTINGS, SettingsData } from '../src/settings'
import LastGoodCache from '../src/lastGoodCache'

const kIssueKey = 'AAA-123'
const requestUrlMock = jest.spyOn(obsidian, 'requestUrl')
const defaultHeaders = { 'content-type': 'application/json' }

describe('JiraClient', () => {
    describe('Positive tests', () => {
        // test('getIssue minimal', async () => {
        //     requestUrlMock.mockReturnValue({ status: 200, json: {} } as any)
        //     expect(await JiraClient.getIssue(kIssueKey)).toEqual(true)
        //     expect(requestUrlMock.mock.calls[0][0]).toEqual({
        //         contentType: 'application/json',
        //         headers: {},
        //         method: 'GET',
        //         url: 'https://test-company.atlassian.net/rest/api/latest/project',
        //     })
        // })

        test('testConnection', async () => {
            requestUrlMock.mockReturnValue({ status: 200, headers: defaultHeaders, json: { issues: [] } } as any)
            expect(await JiraClient.testConnection(TestAccountOpen)).toEqual(true)
            expect(requestUrlMock.mock.calls[0][0]).toEqual({
                contentType: 'application/json',
                headers: {
                    "Accept": "application/json",
                    "User-Agent": "obsidian-jira-issue-plugin",
                    "X-Atlassian-Token": "no-check",
                },
                method: 'GET',
                url: 'https://test-company.atlassian.net/rest/api/latest/project',
            })
        })

        test('testConnection accepts a JSON response without headers', async () => {
            requestUrlMock.mockReturnValue({ status: 200, json: { issues: [] } } as any)

            expect(await JiraClient.testConnection(TestAccountOpen)).toEqual(true)
        })

        test('testConnection accepts mixed-case content-type headers', async () => {
            requestUrlMock.mockReturnValue({ status: 200, headers: { 'Content-Type': 'application/json' }, json: { issues: [] } } as any)

            expect(await JiraClient.testConnection(TestAccountOpen)).toEqual(true)
        })

        test('testConnection falls back to parsing JSON text if response.json is undefined', async () => {
            requestUrlMock.mockReturnValue({ status: 200, headers: { 'Content-Type': 'application/json' }, text: JSON.stringify({ issues: [] }) } as any)

            expect(await JiraClient.testConnection(TestAccountOpen)).toEqual(true)
        })

        test('getIssue with disableImageFetch uses upstream Atlassian SVG icons without fetching images', async () => {
            const accountWithDisabledImages = {
                ...TestAccountOpen,
                disableImageFetch: true,
            }
            const rawIssueResponse = {
                key: 'TEST-100',
                fields: {
                    summary: 'Test summary',
                    issuetype: { name: 'Bug', iconUrl: 'https://jira.server.com/secure/viewavatar?size=xsmall&avatarId=10303' },
                    priority: { name: 'High', iconUrl: 'https://jira.server.com/images/icons/priorities/high.svg' },
                    reporter: {
                        displayName: 'Alice',
                        avatarUrls: { '16x16': 'https://jira.server.com/secure/useravatar?ownerId=alice' }
                    },
                    assignee: {
                        displayName: 'Bob',
                        avatarUrls: { '16x16': 'https://jira.server.com/secure/useravatar?ownerId=bob' }
                    },
                    status: { name: 'In Progress', statusCategory: { colorName: 'blue-gray' } },
                }
            }

            requestUrlMock.mockResolvedValueOnce({
                status: 200,
                headers: defaultHeaders,
                json: rawIssueResponse,
            } as any)

            const issue = await JiraClient.getIssue('TEST-100', { account: accountWithDisabledImages })

            expect(requestUrlMock).toHaveBeenCalledTimes(1)
            expect(issue.fields.issuetype.iconUrl).toContain('icon-object/svgs_raw/bug/16.svg')
            expect(issue.fields.priority.iconUrl).toContain('icon/icons_raw/core/priority-high.svg')
            expect(issue.fields.reporter.avatarUrls['16x16']).toEqual('')
            expect(issue.fields.assignee.avatarUrls['16x16']).toEqual('')
        })

        test('getIssue with disableImageFetch handles sub-tasks and unknown types/priorities', async () => {
            const accountWithDisabledImages = {
                ...TestAccountOpen,
                disableImageFetch: true,
            }
            const rawIssueResponse = {
                key: 'TEST-101',
                fields: {
                    summary: 'Sub-task summary',
                    issuetype: { name: 'Sub-task', iconUrl: 'https://jira.server.com/subtask.png' },
                    priority: { name: 'NonExistentPriority', iconUrl: 'https://jira.server.com/priority.png' },
                    status: { name: 'Open', statusCategory: { colorName: 'blue-gray' } },
                }
            }

            requestUrlMock.mockResolvedValueOnce({
                status: 200,
                headers: defaultHeaders,
                json: rawIssueResponse,
            } as any)

            const issue = await JiraClient.getIssue('TEST-101', { account: accountWithDisabledImages })

            expect(requestUrlMock).toHaveBeenCalledTimes(1)
            expect(issue.fields.issuetype.iconUrl).toContain('icon-object/svgs_raw/subtask/16.svg')
            expect(issue.fields.priority.iconUrl).toContain('icon/icons_raw/core/question-circle.svg')
        })

        test('getSearchResults with disableImageFetch maps icons without fetching images', async () => {
            const accountWithDisabledImages = {
                ...TestAccountOpen,
                disableImageFetch: true,
            }
            const rawSearchResponse = {
                issues: [
                    {
                        key: 'TEST-102',
                        fields: {
                            summary: 'Search issue summary',
                            issuetype: { name: 'Story', iconUrl: 'https://jira.server.com/story.png' },
                            priority: { name: 'Medium', iconUrl: 'https://jira.server.com/medium.png' },
                            status: { name: 'Done', statusCategory: { colorName: 'green' } },
                        }
                    }
                ]
            }

            requestUrlMock.mockResolvedValueOnce({
                status: 200,
                headers: defaultHeaders,
                json: rawSearchResponse,
            } as any)

            const results = await JiraClient.getSearchResults('project = TEST', { account: accountWithDisabledImages })

            expect(requestUrlMock).toHaveBeenCalledTimes(1)
            expect(results.issues[0].fields.issuetype.iconUrl).toContain('icon-object/svgs_raw/story/16.svg')
            expect(results.issues[0].fields.priority.iconUrl).toContain('icon/icons_raw/core/priority-medium.svg')
        })
        test('getIssue handles avatarUrls missing 16x16 resolution without crashing', async () => {
            const rawIssueResponse = {
                key: 'TEST-103',
                fields: {
                    summary: 'Test summary without 16x16 avatars',
                    issuetype: { name: 'Bug', iconUrl: 'https://test-company.atlassian.net/secure/viewavatar?size=xsmall&avatarId=10303' },
                    reporter: {
                        displayName: 'Alice',
                        avatarUrls: { '48x48': 'https://test-company.atlassian.net/secure/useravatar?size=large' }
                    },
                    assignee: {
                        displayName: 'Bob',
                        avatarUrls: { '48x48': 'https://test-company.atlassian.net/secure/useravatar?size=large' }
                    },
                    status: { name: 'In Progress', statusCategory: { colorName: 'blue-gray' } },
                }
            }

            requestUrlMock.mockResolvedValueOnce({
                status: 200,
                headers: defaultHeaders,
                json: rawIssueResponse,
            } as any)

            const issue = await JiraClient.getIssue('TEST-103', { account: TestAccountOpen })

            expect(issue.key).toEqual('TEST-103')
            expect(issue.fields.reporter.avatarUrls['16x16']).toBeUndefined()
            expect(issue.fields.assignee.avatarUrls['16x16']).toBeUndefined()
        })
        test('getBoards includes query parameters when use2025Api is enabled', async () => {
            requestUrlMock.mockReturnValue({ status: 200, headers: defaultHeaders, json: { values: [] } } as any)
            
            const projectKey = "PRO";
            const resultLimit = 10;
            const account2025 = { ...TestAccountOpen, use2025Api: true }

            await JiraClient.getBoards(projectKey, { limit: resultLimit, account: account2025 })

            const calledUrl = (requestUrlMock.mock.calls[0][0] as obsidian.RequestUrlParam).url
            expect(calledUrl).toContain(`projectKeyOrId=${projectKey}`)
            expect(calledUrl).toContain(`maxResults=${resultLimit}`)
        })
        test('getBoards includes query parameters when use2025Api is disabled', async () => {
            requestUrlMock.mockReturnValue({ status: 200, headers: defaultHeaders, json: { values: [] } } as any)

            const projectKey = "PRO";
            const resultLimit = 10;

            await JiraClient.getBoards(projectKey, { limit: resultLimit, account: TestAccountOpen })

            const calledUrl = (requestUrlMock.mock.calls[0][0] as obsidian.RequestUrlParam).url
            expect(calledUrl).toContain(`projectKeyOrId=${projectKey}`)
            expect(calledUrl).toContain(`maxResults=${resultLimit}`)
        })

        describe('getSearchResults with an offset and the 2025 API', () => {
            const ok = (json: unknown) => ({ status: 200, headers: defaultHeaders, json } as any)
            const keys = (prefix: string, count: number) => Array.from({ length: count }, (_, i) => `${prefix}-${i + 1}`)
            const page = (issueKeys: string[], nextPageToken?: string) =>
                ok({ issues: issueKeys.map(key => ({ key, fields: {} })), nextPageToken, isLast: !nextPageToken })
            const calledParams = (i: number) => new URL((requestUrlMock.mock.calls[i][0] as obsidian.RequestUrlParam).url).searchParams
            const account2025 = { ...TestAccountOpen, alias: 'Cloud', use2025Api: true }
            const originalAccounts = SettingsData.accounts

            afterEach(() => {
                SettingsData.accounts = originalAccounts
            })

            test('skips the offset in a page with only the key, then fetches the page after it', async () => {
                requestUrlMock
                    .mockReturnValueOnce(page(keys('SKIP', 20), 'token-1'))
                    .mockReturnValueOnce(page(keys('PAGE', 5), 'token-2'))

                const results = await JiraClient.getSearchResults('project = TEST', { offset: 20, limit: 5, fields: ['summary'], account: account2025 })

                expect(results.issues.map(issue => issue.key)).toEqual(keys('PAGE', 5))
                expect(results.startAt).toEqual(20)
                expect(results.account).toBe(account2025)
                expect(requestUrlMock).toHaveBeenCalledTimes(2)
                expect(calledParams(0).get('fields')).toEqual('key')
                expect(calledParams(0).get('maxResults')).toEqual('20')
                expect(calledParams(0).has('nextPageToken')).toEqual(false)
                expect(calledParams(1).get('fields')).toEqual('summary')
                expect(calledParams(1).get('maxResults')).toEqual('5')
                expect(calledParams(1).get('nextPageToken')).toEqual('token-1')
            })

            test('skips over several pages when Jira returns fewer issues than asked for', async () => {
                requestUrlMock
                    .mockReturnValueOnce(page(keys('SKIP', 100), 'token-1'))
                    .mockReturnValueOnce(page(keys('SKIP', 20), 'token-2'))
                    .mockReturnValueOnce(page(keys('PAGE', 3)))

                const results = await JiraClient.getSearchResults('project = TEST', { offset: 120, limit: 10, account: account2025 })

                expect(results.issues.map(issue => issue.key)).toEqual(keys('PAGE', 3))
                expect(results.isLast).toEqual(true)
                expect(calledParams(0).get('maxResults')).toEqual('120')
                // Only the issues still to skip
                expect(calledParams(1).get('maxResults')).toEqual('20')
                expect(calledParams(1).get('nextPageToken')).toEqual('token-1')
                expect(calledParams(2).get('nextPageToken')).toEqual('token-2')
            })

            test('a page with more issues than asked for while skipping is an error, not lost issues', async () => {
                requestUrlMock.mockReturnValueOnce(page(keys('SKIP', 50), 'token-1'))

                await expect(JiraClient.getSearchResults('project = TEST', { offset: 20, limit: 5, account: account2025 }))
                    .rejects.toThrow('Jira returned more issues than asked for while skipping to offset 20')
            })

            test('a failed request while skipping tells so', async () => {
                requestUrlMock
                    .mockReturnValueOnce(page(keys('SKIP', 100), 'token-1'))
                    .mockReturnValueOnce({ status: 429, headers: defaultHeaders, json: { errorMessages: ['Rate limit exceeded'] } } as any)

                await expect(JiraClient.getSearchResults('project = TEST', { offset: 120, limit: 5, account: account2025 }))
                    .rejects.toThrow(/^Failed while skipping to offset 120: .*Rate limit exceeded/)
            })

            test.each([Infinity, 'Infinity', 1e21])('an offset of %p is refused before any request', async (offset) => {
                await expect(JiraClient.getSearchResults('project = TEST', { offset: offset as number, account: account2025 }))
                    .rejects.toThrow('The offset must be a finite number')
                expect(requestUrlMock).not.toHaveBeenCalled()
            })

            test('a failed first skip request tells so too', async () => {
                requestUrlMock.mockReturnValueOnce({ status: 429, headers: defaultHeaders, json: { errorMessages: ['Rate limit exceeded'] } } as any)

                await expect(JiraClient.getSearchResults('project = TEST', { offset: 120, limit: 5, account: account2025 }))
                    .rejects.toThrow(/^Failed while skipping to offset 120: .*Rate limit exceeded/)
            })

            test('a last page without issues gives no issues', async () => {
                requestUrlMock
                    .mockReturnValueOnce(page(keys('SKIP', 20), 'token-1'))
                    .mockReturnValueOnce(ok({ isLast: true }))

                const results = await JiraClient.getSearchResults('project = TEST', { offset: 20, limit: 5, account: account2025 })

                expect(results.issues).toEqual([])
            })

            test('asks for at most 5000 issues per skipped page', async () => {
                requestUrlMock
                    .mockReturnValueOnce(page(keys('SKIP', 5000), 'token-1'))
                    .mockReturnValueOnce(page(keys('SKIP', 2000), 'token-2'))
                    .mockReturnValueOnce(page(keys('PAGE', 1)))

                await JiraClient.getSearchResults('project = TEST', { offset: 7000, limit: 1, account: account2025 })

                expect(calledParams(0).get('maxResults')).toEqual('5000')
                expect(calledParams(1).get('maxResults')).toEqual('2000')
            })

            test('follows the token after an empty page', async () => {
                requestUrlMock
                    .mockReturnValueOnce(page([], 'token-1'))
                    .mockReturnValueOnce(page(keys('SKIP', 20), 'token-2'))
                    .mockReturnValueOnce(page(keys('PAGE', 1)))

                const results = await JiraClient.getSearchResults('project = TEST', { offset: 20, account: account2025 })

                expect(results.issues.map(issue => issue.key)).toEqual(keys('PAGE', 1))
                expect(calledParams(1).get('nextPageToken')).toEqual('token-1')
                expect(calledParams(1).get('maxResults')).toEqual('20')
            })

            test('stops with an error after 10 empty pages in a row', async () => {
                for (let i = 0; i < 10; i++) {
                    requestUrlMock.mockReturnValueOnce(page([], `token-${i}`))
                }

                await expect(JiraClient.getSearchResults('project = TEST', { offset: 20, account: account2025 }))
                    .rejects.toThrow('Jira returned 10 empty pages in a row while skipping to offset 20')
                expect(requestUrlMock).toHaveBeenCalledTimes(10)
            })

            test('follows the token after an empty page of results, as issues can come after it', async () => {
                requestUrlMock
                    .mockReturnValueOnce(page(keys('SKIP', 20), 'token-1'))
                    .mockReturnValueOnce(page([], 'token-2'))
                    .mockReturnValueOnce(page(keys('PAGE', 2)))

                const results = await JiraClient.getSearchResults('project = TEST', { offset: 20, limit: 5, fields: ['summary'], account: account2025 })

                expect(results.issues.map(issue => issue.key)).toEqual(keys('PAGE', 2))
                expect(results.startAt).toEqual(20)
                expect(calledParams(2).get('nextPageToken')).toEqual('token-2')
                expect(calledParams(2).get('fields')).toEqual('summary')
                expect(calledParams(2).get('maxResults')).toEqual('5')
            })

            test('follows the token after an empty first page too', async () => {
                requestUrlMock
                    .mockReturnValueOnce(page([], 'token-1'))
                    .mockReturnValueOnce(page(keys('PAGE', 2)))

                const results = await JiraClient.getSearchResults('project = TEST', { limit: 5, account: account2025 })

                expect(results.issues.map(issue => issue.key)).toEqual(keys('PAGE', 2))
                expect(calledParams(1).get('nextPageToken')).toEqual('token-1')
            })

            test('stops with an error after 10 empty pages of results in a row', async () => {
                for (let i = 0; i < 10; i++) {
                    requestUrlMock.mockReturnValueOnce(page([], `token-${i}`))
                }

                await expect(JiraClient.getSearchResults('project = TEST', { limit: 5, account: account2025 }))
                    .rejects.toThrow('Jira returned 10 empty pages in a row')
                expect(requestUrlMock).toHaveBeenCalledTimes(10)
            })

            test('rounds an offset down to a whole number', async () => {
                requestUrlMock
                    .mockReturnValueOnce(page(keys('SKIP', 2), 'token-1'))
                    .mockReturnValueOnce(page(keys('PAGE', 1)))

                await JiraClient.getSearchResults('project = TEST', { offset: 2.5, account: account2025 })

                expect(calledParams(0).get('maxResults')).toEqual('2')
            })

            test.each([
                ['ends before the offset', page(keys('SKIP', 15))],
                ['ends right at the offset', page(keys('SKIP', 20))],
                ['has no issues at all', ok({ isLast: true })],
            ])('gives empty results when the search %s', async (_case, lastPage) => {
                requestUrlMock.mockReturnValueOnce(lastPage)

                const results = await JiraClient.getSearchResults('project = TEST', { offset: 20, account: account2025 })

                expect(results).toEqual({ issues: [], startAt: 20, isLast: true, account: account2025 })
                expect(requestUrlMock).toHaveBeenCalledTimes(1)
            })

            test('without an account given, the first request already skips for a 2025 account that answers', async () => {
                SettingsData.accounts = [account2025]
                requestUrlMock
                    .mockReturnValueOnce(page(keys('SKIP', 20), 'token-1'))
                    .mockReturnValueOnce(page(keys('PAGE', 5)))

                const results = await JiraClient.getSearchResults('project = TEST', { offset: 20, limit: 5 })

                expect(results.issues.map(issue => issue.key)).toEqual(keys('PAGE', 5))
                expect(results.account).toBe(account2025)
                expect(requestUrlMock).toHaveBeenCalledTimes(2)
                expect(calledParams(0).get('fields')).toEqual('key')
                expect(calledParams(1).get('nextPageToken')).toEqual('token-1')
            })

            test('the legacy API still uses startAt, in one request', async () => {
                requestUrlMock.mockReturnValueOnce(ok({ issues: [], startAt: 20, total: 20 }))

                await JiraClient.getSearchResults('project = TEST', { offset: 20, limit: 5, account: TestAccountOpen })

                expect(requestUrlMock).toHaveBeenCalledTimes(1)
                expect(calledParams(0).get('startAt')).toEqual('20')
                expect(calledParams(0).get('maxResults')).toEqual('5')
            })

            test('without an offset, the 2025 API is asked for the page right away', async () => {
                requestUrlMock.mockReturnValueOnce(page(keys('PAGE', 2), 'token-1'))

                const results = await JiraClient.getSearchResults('project = TEST', { limit: 2, fields: ['summary'], account: account2025 })

                expect(results.issues.map(issue => issue.key)).toEqual(keys('PAGE', 2))
                expect(requestUrlMock).toHaveBeenCalledTimes(1)
                expect(calledParams(0).get('fields')).toEqual('summary')
                expect(calledParams(0).has('nextPageToken')).toEqual(false)
            })
        })
    })

    describe('getSearchCount', () => {
        const ok = (json: unknown) => ({ status: 200, headers: defaultHeaders, json } as any)
        const calledUrl = (i: number) => (requestUrlMock.mock.calls[i][0] as obsidian.RequestUrlParam).url
        const calledMethod = (i: number) => (requestUrlMock.mock.calls[i][0] as obsidian.RequestUrlParam).method
        const originalAccounts = SettingsData.accounts
        const account2025 = { ...TestAccountOpen, alias: 'Cloud', use2025Api: true }
        const accountLegacy = { ...TestAccountOpen, alias: 'Server', use2025Api: false }

        afterEach(() => {
            SettingsData.accounts = originalAccounts
            requestUrlMock.mockClear()
        })

        test('asks a known 2025 account for the count directly, without a search', async () => {
            SettingsData.accounts = [accountLegacy, account2025]
            requestUrlMock.mockReturnValueOnce(ok({ count: 42 }))

            const result = await JiraClient.getSearchCount('project = TEST', { account: account2025 })

            expect(result).toEqual({ issues: [], total: 42, account: account2025 })
            expect(requestUrlMock).toHaveBeenCalledTimes(1)
            expect(calledMethod(0)).toEqual('POST')
            expect(calledUrl(0)).toContain('/search/approximate-count')
            expect((requestUrlMock.mock.calls[0][0] as obsidian.RequestUrlParam).body).toEqual(JSON.stringify({ jql: 'project = TEST' }))
        })

        test('uses the only account without an account in the options', async () => {
            SettingsData.accounts = [account2025]
            requestUrlMock.mockReturnValueOnce(ok({ count: 7 }))

            expect((await JiraClient.getSearchCount('project = TEST')).total).toEqual(7)
            expect(requestUrlMock).toHaveBeenCalledTimes(1)
            expect(calledUrl(0)).toContain('/search/approximate-count')
        })

        test('takes the total of a search that asks only for one key', async () => {
            SettingsData.accounts = [accountLegacy, account2025]
            requestUrlMock.mockReturnValueOnce(ok({ total: 13, issues: [{ key: 'AAA-1' }] }))

            const result = await JiraClient.getSearchCount('project = TEST')

            expect(result).toEqual({ issues: [], total: 13, account: accountLegacy })
            expect(requestUrlMock).toHaveBeenCalledTimes(1)
            const url = new URL(calledUrl(0))
            expect(url.pathname).toMatch(/\/search$/)
            expect(url.searchParams.get('fields')).toEqual('key')
            expect(url.searchParams.get('maxResults')).toEqual('1')
        })

        test('asks the 2025 account that answered the search for the count', async () => {
            SettingsData.accounts = [account2025, accountLegacy]
            requestUrlMock
                .mockReturnValueOnce(ok({ issues: [{ key: 'AAA-1' }], isLast: false }))
                .mockReturnValueOnce(ok({ count: 99 }))

            const result = await JiraClient.getSearchCount('project = TEST')

            expect(result).toEqual({ issues: [], total: 99, account: account2025 })
            expect(calledUrl(0)).toContain('/search/jql')
            expect(calledUrl(1)).toContain('/search/approximate-count')
        })

        test('fails with a readable error when Jira returns no count', async () => {
            SettingsData.accounts = [account2025]
            requestUrlMock.mockReturnValueOnce(ok({}))

            await expect(JiraClient.getSearchCount('project = TEST')).rejects.toThrow('Jira did not return the number of issues')
        })

        test('fails with a readable error when a search returns no total', async () => {
            SettingsData.accounts = [accountLegacy, account2025]
            requestUrlMock.mockReturnValueOnce(ok({ issues: [] }))

            await expect(JiraClient.getSearchCount('project = TEST')).rejects.toThrow('Jira did not return the number of issues')
        })
    })

    describe('Negative tests', () => {
        test('testConnection', async () => {
            expect.assertions(2)
            requestUrlMock.mockReturnValue({ status: 401, headers: defaultHeaders } as any)
            try {
                await JiraClient.testConnection(TestAccountOpen)
            } catch (e) {
                expect(e).toEqual(new Error(`Unauthorized: Please check your authentication credentials`))
                expect(requestUrlMock.mock.calls[0][0]).toEqual({
                    contentType: 'application/json',
                    headers: {
                        "Accept": "application/json",
                        "User-Agent": "obsidian-jira-issue-plugin",
                        "X-Atlassian-Token": "no-check",
                    },
                    method: 'GET',
                    url: 'https://test-company.atlassian.net/rest/api/latest/project',
                })
            }
        })

        test('testConnection rejects a non-JSON HTTP 200 response', async () => {
            requestUrlMock.mockReturnValue({ status: 200, headers: { 'Content-Type': 'text/plain' }, text: 'OK' } as any)

            await expect(JiraClient.testConnection(TestAccountOpen))
                .rejects.toEqual(new Error('Jira API 200 Error: HTTP 200'))
        })

        test('testConnection uses a JSON error message without content-type headers', async () => {
            requestUrlMock.mockReturnValue({ status: 500, json: { message: 'Jira is unavailable' } } as any)

            await expect(JiraClient.testConnection(TestAccountOpen))
                .rejects.toEqual(new Error('Jira API 500 Error: Jira is unavailable'))
        })

        test('testConnection normalizes content-type headers when reading text errors', async () => {
            requestUrlMock.mockReturnValue({ status: 500, headers: { 'Content-Type': 'TEXT/HTML' }, text: '<title>Log in</title>' } as any)

            await expect(JiraClient.testConnection(TestAccountOpen))
                .rejects.toEqual(new Error('Jira API 500 Error: Login required'))
        })

        test('testConnection handles a response.json getter that throws on a non-JSON body', async () => {
            // Obsidian's real requestUrl().json is a lazy getter that parses the body on
            // first access and throws (e.g. SyntaxError) for a non-JSON response, regardless
            // of what content-type says. Reproduce that exact behavior instead of a plain property.
            const throwingResponse: any = { status: 200, headers: { 'Content-Type': 'TEXT/HTML' }, text: '<title>Log in</title>' }
            Object.defineProperty(throwingResponse, 'json', {
                get() { throw new SyntaxError('Unexpected token < in JSON') },
            })
            requestUrlMock.mockReturnValue(throwingResponse)

            await expect(JiraClient.testConnection(TestAccountOpen))
                .rejects.toEqual(new Error('Jira API 200 Error: Login required'))
        })

        describe('request timeout', () => {
            beforeEach(() => {
                jest.useFakeTimers()
                requestUrlMock.mockReturnValueOnce(new Promise(() => { }) as any)
            })

            afterEach(() => {
                SettingsData.requestTimeout = DEFAULT_SETTINGS.requestTimeout
                jest.useRealTimers()
            })

            test('getIssue fails when Jira does not answer in time', async () => {
                SettingsData.requestTimeout = '5s'
                const issue = JiraClient.getIssue(kIssueKey, { account: TestAccountOpen })
                const assertion = expect(issue).rejects.toThrow('Timeout: Jira did not answer within 5 seconds')

                await jest.advanceTimersByTimeAsync(5000)

                await assertion
            })

            test('a number without unit means seconds', async () => {
                SettingsData.requestTimeout = '30'
                const issue = JiraClient.getIssue(kIssueKey, { account: TestAccountOpen })
                const assertion = expect(issue).rejects.toThrow('Timeout: Jira did not answer within 30 seconds')

                await jest.advanceTimersByTimeAsync(30000)

                await assertion
            })

            test('a timeout under 1 second is raised to 1 second', async () => {
                SettingsData.requestTimeout = '10ms'
                const issue = JiraClient.getIssue(kIssueKey, { account: TestAccountOpen })
                const assertion = expect(issue).rejects.toThrow('Timeout: Jira did not answer within 1 second')

                await jest.advanceTimersByTimeAsync(1000)

                await assertion
            })

            test('a timeout over the longest timer delay is lowered to it', async () => {
                SettingsData.requestTimeout = '30d'
                const settled = jest.fn()
                const issue = JiraClient.getIssue(kIssueKey, { account: TestAccountOpen })
                issue.then(settled, settled)
                const assertion = expect(issue).rejects.toThrow('Timeout: Jira did not answer within 25 days')

                await jest.advanceTimersByTimeAsync(1000)
                expect(settled).not.toHaveBeenCalled()
                await jest.advanceTimersByTimeAsync(2 ** 31 - 1 - 1000)

                await assertion
            })

            test('an invalid timeout falls back to the default', async () => {
                SettingsData.requestTimeout = 'soon'
                const issue = JiraClient.getIssue(kIssueKey, { account: TestAccountOpen })
                const assertion = expect(issue).rejects.toThrow('Timeout: Jira did not answer within 20 seconds')

                await jest.advanceTimersByTimeAsync(20000)

                await assertion
            })
        })
    })

    test.todo('getIssue')
    test.todo('getSearchResults')
    test.todo('updateStatusColorCache')
        test('customFieldsLoaded waits for the custom fields being loaded', async () => {
            SettingsData.accounts = [TestAccountOpen]
            let answer: (response: unknown) => void
            requestUrlMock.mockReturnValueOnce(new Promise(resolve => { answer = resolve }) as any)
            const loaded = jest.fn()

            void JiraClient.updateCustomFieldsCache()
            void JiraClient.customFieldsLoaded(TestAccountOpen).then(loaded)
            await Promise.resolve()
            expect(loaded).not.toHaveBeenCalled()

            answer({ status: 200, headers: defaultHeaders, json: [{ id: 'summary', name: 'Summary', custom: false }] })
            expect(await JiraClient.customFieldsLoaded(TestAccountOpen)).toEqual(true)
            expect(loaded).toHaveBeenCalledWith(true)
        })

        describe('when the custom field names fail to load', () => {
            const accountWithoutNames = (id: string) => ({
                ...TestAccountOpen,
                id,
                cache: { ...TestAccountOpen.cache, customFieldsIdToName: {} as Record<string, string>, customFieldsNameToId: {} as Record<string, string>, customFieldsType: {} },
            })
            const forbidden = { status: 403, headers: defaultHeaders, json: {} } as any
            const fields = { status: 200, headers: defaultHeaders, json: [{ id: 'customfield_10010', custom: true, name: 'Team', schema: { customId: 10010 } }] } as any
            const retryInterval = 60 * 1000
            const originalAccounts = SettingsData.accounts
            let now: number

            beforeEach(() => {
                jest.spyOn(console, 'error').mockImplementation(() => null)
                now = 1000000
                jest.spyOn(Date, 'now').mockImplementation(() => now)
            })

            afterEach(async () => {
                // Leave no accounts or load results behind for other tests
                SettingsData.accounts = []
                await JiraClient.updateCustomFieldsCache()
                SettingsData.accounts = originalAccounts
                jest.restoreAllMocks()
            })

            test('customFieldsLoaded tells which accounts have no names', async () => {
                const failingAccount = accountWithoutNames('failing')
                const workingAccount = accountWithoutNames('working')
                SettingsData.accounts = [failingAccount, workingAccount]
                requestUrlMock
                    .mockReturnValueOnce(forbidden)
                    .mockReturnValueOnce(fields)

                await JiraClient.updateCustomFieldsCache()

                expect(await JiraClient.customFieldsLoaded(failingAccount)).toEqual(false)
                expect(await JiraClient.customFieldsLoaded(workingAccount)).toEqual(true)
            })

            test('customFieldsLoaded waits before loading the names again', async () => {
                const account = accountWithoutNames('backoff')
                SettingsData.accounts = [account]
                requestUrlMock.mockReturnValueOnce(forbidden)
                await JiraClient.updateCustomFieldsCache()

                now += retryInterval - 1
                expect(await JiraClient.customFieldsLoaded(account)).toEqual(false)
                expect(requestUrlMock).toHaveBeenCalledTimes(1)

                requestUrlMock.mockReturnValueOnce(forbidden)
                now += 1
                expect(await JiraClient.customFieldsLoaded(account)).toEqual(false)
                expect(requestUrlMock).toHaveBeenCalledTimes(2)

                // The failed retry starts the waiting time again
                now += retryInterval - 1
                expect(await JiraClient.customFieldsLoaded(account)).toEqual(false)
                expect(requestUrlMock).toHaveBeenCalledTimes(2)
            })

            test('customFieldsLoaded loads the names again, once for parallel calls', async () => {
                const account = accountWithoutNames('retry')
                SettingsData.accounts = [account]
                requestUrlMock
                    .mockReturnValueOnce(forbidden)
                    .mockReturnValueOnce(fields)
                await JiraClient.updateCustomFieldsCache()
                now += retryInterval

                const loaded = await Promise.all([JiraClient.customFieldsLoaded(account), JiraClient.customFieldsLoaded(account)])

                expect(loaded).toEqual([true, true])
                expect(account.cache.customFieldsNameToId['Team']).toEqual('10010')
                expect(SettingsData.cache.columns).toContain('TEAM')
                expect(await JiraClient.customFieldsLoaded(account)).toEqual(true)
                expect(requestUrlMock).toHaveBeenCalledTimes(2)
            })

            test('names of an earlier load still count when loading them again fails', async () => {
                const account = accountWithoutNames('reload')
                SettingsData.accounts = [account]
                requestUrlMock
                    .mockReturnValueOnce(fields)
                    .mockReturnValueOnce(forbidden)
                await JiraClient.updateCustomFieldsCache()

                await JiraClient.updateCustomFieldsCache()

                expect(await JiraClient.customFieldsLoaded(account)).toEqual(true)
                expect(account.cache.customFieldsNameToId['Team']).toEqual('10010')
                // The suggestions are reset by every full update, the earlier names are added again
                expect(SettingsData.cache.columns.filter(c => c === 'TEAM')).toHaveLength(1)
            })

            test('a retry still running when a full update starts changes nothing', async () => {
                const account = accountWithoutNames('superseded')
                SettingsData.accounts = [account]
                requestUrlMock.mockReturnValueOnce(forbidden)
                await JiraClient.updateCustomFieldsCache()
                now += retryInterval

                let answerRetry: (response: unknown) => void
                requestUrlMock.mockReturnValueOnce(new Promise(resolve => { answerRetry = resolve }) as any)
                const retry = JiraClient.customFieldsLoaded(account)
                await new Promise(resolve => setImmediate(resolve))

                requestUrlMock.mockReturnValueOnce(fields)
                await JiraClient.updateCustomFieldsCache()
                answerRetry(fields)
                await retry

                expect(SettingsData.cache.columns.filter(c => c === 'TEAM')).toHaveLength(1)
                expect(requestUrlMock).toHaveBeenCalledTimes(3)
            })

            test('a caller waiting for an update gets the result of a newer one', async () => {
                const account = accountWithoutNames('newer')
                SettingsData.accounts = [account]
                let answerFirst: (response: unknown) => void
                requestUrlMock.mockReturnValueOnce(new Promise(resolve => { answerFirst = resolve }) as any)
                void JiraClient.updateCustomFieldsCache()
                await new Promise(resolve => setImmediate(resolve))
                const waiting = JiraClient.customFieldsLoaded(account)

                requestUrlMock.mockReturnValueOnce(fields)
                const second = JiraClient.updateCustomFieldsCache()
                answerFirst(forbidden)
                await second

                expect(await waiting).toEqual(true)
                // No extra load because of the outdated result of the first update
                expect(requestUrlMock).toHaveBeenCalledTimes(2)
            })

            test('an answer that is not a field list keeps the earlier names', async () => {
                const account = accountWithoutNames('notFields')
                SettingsData.accounts = [account]
                requestUrlMock
                    .mockReturnValueOnce(fields)
                    .mockReturnValueOnce({ status: 200, headers: defaultHeaders, json: { message: 'Please log in' } } as any)
                await JiraClient.updateCustomFieldsCache()

                await JiraClient.updateCustomFieldsCache()

                expect(account.cache.customFieldsNameToId['Team']).toEqual('10010')
                expect(await JiraClient.customFieldsLoaded(account)).toEqual(true)
            })

            test('a field without a name is skipped', async () => {
                const account = accountWithoutNames('noname')
                SettingsData.accounts = [account]
                requestUrlMock.mockReturnValueOnce({ ...fields, json: [{ custom: true, name: null, schema: { customId: 10011 } }, ...fields.json] })

                await expect(JiraClient.updateCustomFieldsCache()).resolves.toBeUndefined()
                expect(account.cache.customFieldsNameToId['Team']).toEqual('10010')
                expect(account.cache.customFieldsIdToName['10011']).toBeUndefined()
                expect(SettingsData.cache.columns).toContain('EPIC NAME')
            })

            test('the wait counts from the end of a slow request', async () => {
                const account = accountWithoutNames('slow')
                SettingsData.accounts = [account]
                requestUrlMock.mockImplementationOnce((async () => {
                    now += retryInterval
                    return forbidden
                }) as any)
                await JiraClient.updateCustomFieldsCache()

                now += retryInterval - 1
                expect(await JiraClient.customFieldsLoaded(account)).toEqual(false)
                expect(requestUrlMock).toHaveBeenCalledTimes(1)
            })

            test('loads of a replaced full update change nothing when they finish', async () => {
                const first = accountWithoutNames('first')
                const second = accountWithoutNames('second')
                SettingsData.accounts = [first, second]
                const answers: ((response: unknown) => void)[] = []
                requestUrlMock
                    .mockReturnValueOnce(new Promise(resolve => answers.push(resolve)) as any)
                    .mockReturnValueOnce(new Promise(resolve => answers.push(resolve)) as any)
                void JiraClient.updateCustomFieldsCache()
                await new Promise(resolve => setImmediate(resolve))

                requestUrlMock.mockReturnValueOnce(fields).mockReturnValueOnce(fields)
                const newer = JiraClient.updateCustomFieldsCache()
                answers.forEach(answer => answer(fields))
                await newer
                await new Promise(resolve => setImmediate(resolve))

                expect(requestUrlMock).toHaveBeenCalledTimes(4)
                // Once per account, from the newer update only
                expect(SettingsData.cache.columns.filter(c => c === 'TEAM')).toHaveLength(2)
            })

            test('the accounts load their names in parallel', async () => {
                const slow = accountWithoutNames('slow')
                const fast = accountWithoutNames('fast')
                SettingsData.accounts = [slow, fast]
                let answerSlow: (response: unknown) => void
                requestUrlMock
                    .mockReturnValueOnce(new Promise(resolve => { answerSlow = resolve }) as any)
                    .mockReturnValueOnce(fields)

                const update = JiraClient.updateCustomFieldsCache()
                await new Promise(resolve => setImmediate(resolve))

                // Both requests started, the second one doesn't wait for the first
                expect(requestUrlMock).toHaveBeenCalledTimes(2)
                expect(fast.cache.customFieldsNameToId['Team']).toEqual('10010')
                answerSlow(forbidden)
                await update
            })

            test('column suggestions are in account order, whichever account answers first', async () => {
                const first = accountWithoutNames('orderFirst')
                const second = accountWithoutNames('orderSecond')
                SettingsData.accounts = [first, second]
                let answerFirst: (response: unknown) => void
                requestUrlMock
                    .mockReturnValueOnce(new Promise(resolve => { answerFirst = resolve }) as any)
                    .mockReturnValueOnce({ ...fields, json: [{ id: 'customfield_20020', custom: true, name: 'Squad', schema: { customId: 20020 } }] })
                const update = JiraClient.updateCustomFieldsCache()
                await new Promise(resolve => setImmediate(resolve))
                answerFirst(fields)
                await update

                const columns = SettingsData.cache.columns
                expect(columns.indexOf('TEAM')).toBeLessThan(columns.indexOf('SQUAD'))
                expect(columns.filter(c => c === 'TEAM')).toHaveLength(1)
            })

            test('customFieldsLoaded of an account does not wait for a slow other account', async () => {
                const slow = accountWithoutNames('slowOther')
                const fast = accountWithoutNames('fastOther')
                SettingsData.accounts = [slow, fast]
                let answerSlow: (response: unknown) => void
                requestUrlMock
                    .mockReturnValueOnce(new Promise(resolve => { answerSlow = resolve }) as any)
                    .mockReturnValueOnce(fields)
                const update = JiraClient.updateCustomFieldsCache()

                const result = await Promise.race([
                    JiraClient.customFieldsLoaded(fast),
                    new Promise(resolve => setTimeout(() => resolve('still waiting'), 50)),
                ])

                expect(result).toEqual(true)
                // The names of all accounts are only known once the slow one has answered
                expect(JiraClient.customFieldNamesKnown()).toEqual(false)
                answerSlow(fields)
                await update
                expect(JiraClient.customFieldNamesKnown()).toEqual(true)
            })

            test('a retry replaced by a successful full update counts its result', async () => {
                const account = accountWithoutNames('replacedRetry')
                SettingsData.accounts = [account]
                requestUrlMock.mockReturnValueOnce(forbidden)
                await JiraClient.updateCustomFieldsCache()
                now += retryInterval

                let answerRetry: (response: unknown) => void
                requestUrlMock.mockReturnValueOnce(new Promise(resolve => { answerRetry = resolve }) as any)
                const retry = JiraClient.customFieldsLoaded(account)
                await new Promise(resolve => setImmediate(resolve))
                requestUrlMock.mockReturnValueOnce(fields)
                const update = JiraClient.updateCustomFieldsCache()
                answerRetry(forbidden)
                await update

                expect(await retry).toEqual(true)
            })

            test('names loaded for another host do not count', async () => {
                const account = accountWithoutNames('hostChange')
                SettingsData.accounts = [account]
                requestUrlMock.mockReturnValueOnce(fields)
                await JiraClient.updateCustomFieldsCache()

                account.host = 'https://other.example.com'
                expect(await JiraClient.customFieldsLoaded(account)).toEqual(false)
            })

            test('a retry for the old host does not change the names after a host change', async () => {
                const account = accountWithoutNames('oldHostRetry')
                SettingsData.accounts = [account]
                requestUrlMock.mockReturnValueOnce(forbidden)
                await JiraClient.updateCustomFieldsCache()
                now += retryInterval

                let answerRetry: (response: unknown) => void
                requestUrlMock.mockReturnValueOnce(new Promise(resolve => { answerRetry = resolve }) as any)
                const retry = JiraClient.customFieldsLoaded(account)
                await new Promise(resolve => setImmediate(resolve))
                account.host = 'https://other.example.com'
                answerRetry(fields)

                expect(await retry).toEqual(false)
                expect(account.cache.customFieldsNameToId['Team']).toBeUndefined()
            })

            test('an account without cache gets one when the names load', async () => {
                const account = { ...TestAccountOpen, id: 'nocacheLoaded', cache: undefined as any }
                SettingsData.accounts = [account]
                requestUrlMock.mockReturnValueOnce(fields)

                await JiraClient.updateCustomFieldsCache()

                expect(account.cache.customFieldsNameToId['Team']).toEqual('10010')
                expect(await JiraClient.customFieldsLoaded(account)).toEqual(true)
            })

            test('customFieldNamesKnown only after every account has its names', async () => {
                const first = accountWithoutNames('knownFirst')
                const second = accountWithoutNames('knownSecond')
                SettingsData.accounts = [first, second]
                let answerSecond: (response: unknown) => void
                requestUrlMock
                    .mockReturnValueOnce(fields)
                    .mockReturnValueOnce(new Promise(resolve => { answerSecond = resolve }) as any)
                const update = JiraClient.updateCustomFieldsCache()
                await new Promise(resolve => setImmediate(resolve))

                // Still loading
                expect(JiraClient.customFieldNamesKnown()).toEqual(false)
                answerSecond(forbidden)
                await update
                // The second account failed, e.g. offline
                expect(JiraClient.customFieldNamesKnown()).toEqual(false)

                requestUrlMock.mockReturnValueOnce(fields)
                now += retryInterval
                expect(await JiraClient.customFieldsLoaded(second)).toEqual(true)
                expect(JiraClient.customFieldNamesKnown()).toEqual(true)

                second.host = 'https://other.example.com'
                expect(JiraClient.customFieldNamesKnown()).toEqual(false)
            })

            test('an account without cache does not break the update', async () => {
                const account = { ...TestAccountOpen, id: 'nocache', cache: undefined as any }
                SettingsData.accounts = [account]
                requestUrlMock.mockReturnValueOnce(forbidden)

                await expect(JiraClient.updateCustomFieldsCache()).resolves.toBeUndefined()
                expect(await JiraClient.customFieldsLoaded(account)).toEqual(false)
            })

            describe('with names saved at an earlier start', () => {
                const saveNames = (account: any, names: [string, string][]) => LastGoodCache.rememberCustomFieldNames(account, names, LastGoodCache.generation())

                afterEach(async () => {
                    await LastGoodCache.clear()
                })

                test('an offline start uses them, without counting them as loaded', async () => {
                    const account = accountWithoutNames('saved')
                    SettingsData.accounts = [account]
                    saveNames(account, [['10010', 'Team']])
                    requestUrlMock.mockReturnValueOnce(forbidden)

                    await JiraClient.updateCustomFieldsCache()

                    expect(account.cache.customFieldsNameToId['Team']).toEqual('10010')
                    expect(SettingsData.cache.columns).toContain('TEAM')
                    // A name that isn't among them may still exist, and the names are loaded again later
                    expect(JiraClient.customFieldNamesKnown()).toEqual(false)
                    expect(await JiraClient.customFieldsLoaded(account)).toEqual(false)
                })

                test('a successful load replaces and saves them', async () => {
                    const account = accountWithoutNames('replaced')
                    SettingsData.accounts = [account]
                    saveNames(account, [['10099', 'Old field']])
                    requestUrlMock.mockReturnValueOnce(forbidden)
                    await JiraClient.updateCustomFieldsCache()

                    requestUrlMock.mockReturnValueOnce(fields)
                    now += retryInterval
                    expect(await JiraClient.customFieldsLoaded(account)).toEqual(true)

                    expect(account.cache.customFieldsNameToId['Old field']).toBeUndefined()
                    expect(account.cache.customFieldsNameToId['Team']).toEqual('10010')
                    expect(LastGoodCache.getCustomFieldNames(account)).toEqual([['10010', 'Team']])
                    expect(JiraClient.customFieldNamesKnown()).toEqual(true)
                    expect(SettingsData.cache.columns).toContain('TEAM')
                    expect(SettingsData.cache.columns).not.toContain('OLD FIELD')
                })

                test('failed retries do not add them to the column suggestions again', async () => {
                    const account = accountWithoutNames('retried')
                    SettingsData.accounts = [account]
                    saveNames(account, [['10010', 'Team']])
                    requestUrlMock.mockReturnValueOnce(forbidden)
                    await JiraClient.updateCustomFieldsCache()

                    for (let i = 0; i < 3; i++) {
                        requestUrlMock.mockReturnValueOnce(forbidden)
                        now += retryInterval
                        expect(await JiraClient.customFieldsLoaded(account)).toEqual(false)
                    }

                    expect(SettingsData.cache.columns.filter(column => column === 'TEAM')).toHaveLength(1)
                })

                test('they are dropped when the host of the account changed', async () => {
                    const account = accountWithoutNames('moved')
                    SettingsData.accounts = [account]
                    saveNames(account, [['10010', 'Team']])
                    requestUrlMock.mockReturnValueOnce(forbidden)
                    await JiraClient.updateCustomFieldsCache()

                    account.host = 'https://other.example.com'
                    requestUrlMock.mockReturnValueOnce(forbidden)
                    await JiraClient.updateCustomFieldsCache()

                    expect(account.cache.customFieldsNameToId).toEqual({})
                    expect(SettingsData.cache.columns).not.toContain('TEAM')
                })
            })
        })

        test('updateCustomFieldsCache populates virtual EPIC NAME mapping', async () => {
            SettingsData.accounts = [TestAccountOpen]
            requestUrlMock.mockReturnValue({ status: 200, headers: defaultHeaders, json: [{ id: 'summary', name: 'Summary', custom: false }] } as any)
            await JiraClient.updateCustomFieldsCache()
            expect((TestAccountOpen.cache.customFieldsNameToId as any)['EPIC NAME']).toEqual('VIRTUAL_EPIC_NAME')
            expect((TestAccountOpen.cache.customFieldsIdToName as any)['VIRTUAL_EPIC_NAME']).toEqual('EPIC NAME')
        })

        test('updateCustomFieldsCache remembers names that several fields have', async () => {
            SettingsData.accounts = [TestAccountOpen]
            const field = (id: number, name: string) => ({ id: `customfield_${id}`, name, custom: true, schema: { customId: id } })
            requestUrlMock.mockReturnValue({ status: 200, headers: defaultHeaders, json: [field(10623, 'Story Points'), field(10010, 'Team'), field(10653, 'Story Points')] } as any)
            await JiraClient.updateCustomFieldsCache()
            // The name reads the last field, as before
            expect((TestAccountOpen.cache.customFieldsNameToId as any)['Story Points']).toEqual('10653')
            expect(TestAccountOpen.cache.customFieldsDuplicateIds).toEqual({ 'STORY POINTS': ['10623', '10653'] })
        })

        test('updateCustomFieldsCache counts names differing only in case as the same name', async () => {
            SettingsData.accounts = [TestAccountOpen]
            const field = (id: number, name: string) => ({ id: `customfield_${id}`, name, custom: true, schema: { customId: id } })
            requestUrlMock.mockReturnValue({ status: 200, headers: defaultHeaders, json: [field(10016, 'Story Points'), field(10026, 'Story points')] } as any)
            await JiraClient.updateCustomFieldsCache()
            expect(TestAccountOpen.cache.customFieldsDuplicateIds).toEqual({ 'STORY POINTS': ['10016', '10026'] })
        })

        test('updateCustomFieldsCache does not count a field listed twice as a name several fields have', async () => {
            SettingsData.accounts = [TestAccountOpen]
            const field = { id: 'customfield_10653', name: 'Story Points', custom: true, schema: { customId: 10653 } }
            requestUrlMock.mockReturnValue({ status: 200, headers: defaultHeaders, json: [field, field] } as any)
            await JiraClient.updateCustomFieldsCache()
            expect(TestAccountOpen.cache.customFieldsDuplicateIds).toEqual({})
        })
    test('getIssueWorklogs reads every page of worklogs', async () => {
        const worklogs = (count: number) => Array.from({ length: count }, (_, i) => ({ id: String(i) }))
        requestUrlMock
            .mockReturnValueOnce({ status: 200, headers: defaultHeaders, json: { startAt: 0, total: 3, worklogs: worklogs(2) } } as any)
            .mockReturnValueOnce({ status: 200, headers: defaultHeaders, json: { startAt: 2, total: 3, worklogs: worklogs(1) } } as any)

        const result = await JiraClient.getIssueWorklogs('AAA-1', { account: TestAccountOpen })

        expect(result).toHaveLength(3)
        const urls = requestUrlMock.mock.calls.map(call => new URL((call[0] as obsidian.RequestUrlParam).url))
        expect(urls.map(url => url.pathname.endsWith('/issue/AAA-1/worklog'))).toEqual([true, true])
        expect(urls.map(url => url.searchParams.get('startAt'))).toEqual(['0', '2'])
    })

    test.todo('getLoggedUser')
    test.todo('getDevStatus')

    afterEach(() => {
        jest.clearAllMocks()
    })
})

export { }
