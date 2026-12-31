jest.mock('../src/settings', () => {
    return { SettingsData: { accounts: [] as unknown[] } }
})

import { SettingsData } from '../src/settings'
import { getAccountByAlias, getAccountByHost, issueUrlRegexp, toDisplayText } from '../src/utils'
import { TestAccountBasic, TestAccountOpen } from './testData'

const kAccountNotFound = 'NotExistingAlias'

SettingsData.accounts = [TestAccountOpen, TestAccountBasic]

describe('Utils', () => {
    describe('accounts', () => {
        test('getAccountByAlias ok', () => {
            expect(getAccountByAlias(TestAccountOpen.alias)).toEqual(TestAccountOpen)
            expect(getAccountByAlias(TestAccountBasic.alias)).toEqual(TestAccountBasic)
        })
        test('getAccountByAlias not found', () => {
            expect(() => getAccountByAlias(kAccountNotFound)).toThrow(new Error(`No accounts found with alias: ${kAccountNotFound}`))
        })
        test('getAccountByAlias invalid input', () => {
            expect(getAccountByAlias(null)).toBeNull()
        })

        test('getAccountByHost ok', () => {
            expect(getAccountByHost(TestAccountOpen.host)).toEqual(TestAccountOpen)
            expect(getAccountByHost(TestAccountBasic.host)).toEqual(TestAccountBasic)
        })
        test('getAccountByHost not found', () => {
            expect(getAccountByHost(kAccountNotFound)).toBeNull()
        })
        test('getAccountByHost invalid input', () => {
            expect(getAccountByHost(null)).toBeNull()
        })
    })
    // https://github.com/Obsidian-jira-plugin/obsidian-jira-issue/issues/97
    describe('issue urls', () => {
        const host = 'https://test-company.atlassian.net'

        // How the reading view uses it: the whole href must be an issue url
        function matchUrl(url: string, hosts: string[] = [host]): string[] | null {
            const match = url.match(new RegExp(`^${issueUrlRegexp(hosts)}$`))
            return match ? [match[1], match[2]] : null
        }

        test.each([
            ['classic', `${host}/browse/AAA-123`],
            ['Jira Cloud', `${host}/jira/browse/AAA-123`],
            ['with a query string', `${host}/jira/browse/AAA-123?atlOrigin=abc`],
            ['with a fragment', `${host}/browse/AAA-123#comment-1`],
            ['with a trailing slash', `${host}/browse/AAA-123/`],
        ])('reads the host and key of a %s url', (_name, url) => {
            expect(matchUrl(url)).toEqual([host, 'AAA-123'])
        })

        test('reads a lowercase key', () => {
            expect(matchUrl(`${host}/browse/abc-123`)).toEqual([host, 'abc-123'])
        })

        test.each([
            ['another host', 'https://other.atlassian.net/browse/AAA-123'],
            ['another path', `${host}/projects/browse/AAA-123`],
            ['no issue key', `${host}/jira/browse/`],
            ['characters after the key', `${host}/browse/AAA-123abc`],
            ['a sub page of the issue', `${host}/browse/AAA-123/worklog`],
        ])('does not match %s', (_name, url) => {
            expect(matchUrl(url)).toBeNull()
        })

        test('works with a host that has a path', () => {
            const apache = 'https://issues.apache.org/jira'
            expect(matchUrl(`${apache}/browse/AMQCPP-711`, [apache])).toEqual([apache, 'AMQCPP-711'])
        })

        test('prefers the longer host when two accounts share a domain', () => {
            const hosts = ['https://issues.apache.org', 'https://issues.apache.org/jira']
            expect(matchUrl('https://issues.apache.org/jira/browse/AMQCPP-711', hosts)).toEqual(['https://issues.apache.org/jira', 'AMQCPP-711'])
            expect(matchUrl('https://issues.apache.org/browse/AMQCPP-711', hosts)).toEqual(['https://issues.apache.org', 'AMQCPP-711'])
        })

        test('escapes the host', () => {
            expect(matchUrl('https://aXb/browse/AAA-1', ['https://a.b'])).toBeNull()
        })

        // How Live Preview uses it: urls inside the text of a note
        test('finds both url forms in a text, for every host, including the query string', () => {
            const regexp = new RegExp(issueUrlRegexp([host, 'https://jira.my-company.com']), 'g')
            const text = `See ${host}/browse/AAA-1 and ${host}/jira/browse/AAA-2?atlOrigin=abc, or [this](https://jira.my-company.com/browse/BBB-3). Is it ${host}/browse/AAA-4?`
            expect([...text.matchAll(regexp)].map(match => match[0])).toEqual([
                `${host}/browse/AAA-1`,
                `${host}/jira/browse/AAA-2?atlOrigin=abc`,
                'https://jira.my-company.com/browse/BBB-3',
                `${host}/browse/AAA-4`,
            ])
        })

        test('agrees with the reading view on sub pages and trailing slashes', () => {
            const regexp = new RegExp(issueUrlRegexp([host]), 'g')
            const text = `A sub page ${host}/browse/AAA-1/worklog and a trailing slash ${host}/browse/AAA-2/ here`
            expect([...text.matchAll(regexp)].map(match => match[0])).toEqual([
                `${host}/browse/AAA-2/`,
            ])
        })

        test.each([
            ['bold', `**${host}/browse/AAA-1?a=b**`],
            ['inline code', `\`${host}/browse/AAA-1?a=b\``],
            ['a table cell', `|${host}/browse/AAA-1?a=b|`],
        ])('stops the query string before the Markdown delimiter of %s', (_name, text) => {
            const regexp = new RegExp(issueUrlRegexp([host]), 'g')
            expect([...text.matchAll(regexp)].map(match => match[0])).toEqual([
                `${host}/browse/AAA-1?a=b`,
            ])
        })
    })
    describe('colors', () => {

        test('getRandomHexColor', () => {
            // expect(getRandomHexColor()).toEqual('#ec097a')
            // expect(getRandomHexColor()).toEqual('#dc84b7')
            // expect(getRandomHexColor()).toEqual('#cc60fb')
        })
        test('getRandomRGBColor', () => {
            // expect(getRandomRGBColor()).toEqual({ r: 236, g: 9, b: 122 })
            // expect(getRandomRGBColor()).toEqual({ r: 220, g: 132, b: 183 })
            // expect(getRandomRGBColor()).toEqual({ r: 204, g: 96, b: 251 })
        })
    })

    describe('toDisplayText', () => {
        test('strings, numbers and booleans as they are', () => {
            expect(toDisplayText('text')).toEqual('text')
            expect(toDisplayText(42)).toEqual('42')
            expect(toDisplayText(false)).toEqual('false')
        })
        test('objects and arrays as JSON', () => {
            expect(toDisplayText({ key: 'AAA-1' })).toEqual('{"key":"AAA-1"}')
            expect(toDisplayText(['a', 1])).toEqual('["a",1]')
            expect(toDisplayText(null)).toEqual('null')
        })
        test('values without JSON', () => {
            expect(toDisplayText(undefined)).toEqual('undefined')
            const circular: Record<string, unknown> = {}
            circular.self = circular
            expect(toDisplayText(circular)).toEqual('[object Object]')
        })
    })
})

export { }
