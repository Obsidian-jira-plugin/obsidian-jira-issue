jest.mock('../src/settings', () => {
    return { SettingsData: { accounts: [] } }
})

import { SettingsData } from '../src/settings'
import { getAccountByAlias, getAccountByHost, getIssueKeyFromUrl, issueUrlRegexp } from '../src/utils'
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

        test.each([
            ['classic', `${host}/browse/AAA-123`],
            ['Jira Cloud', `${host}/jira/browse/AAA-123`],
            ['with a query string', `${host}/jira/browse/AAA-123?atlOrigin=abc`],
        ])('getIssueKeyFromUrl reads the key of a %s url', (_name, url) => {
            expect(getIssueKeyFromUrl(url, host)).toEqual('AAA-123')
        })

        test.each([
            ['another host', 'https://other.atlassian.net/browse/AAA-123'],
            ['another path', `${host}/projects/browse/AAA-123`],
            ['no issue key', `${host}/jira/browse/`],
        ])('getIssueKeyFromUrl returns null for %s', (_name, url) => {
            expect(getIssueKeyFromUrl(url, host)).toBeNull()
        })

        test('getIssueKeyFromUrl works with a host that has a path', () => {
            expect(getIssueKeyFromUrl('https://issues.apache.org/jira/browse/AMQCPP-711', 'https://issues.apache.org/jira')).toEqual('AMQCPP-711')
        })

        test('issueUrlRegexp finds both url forms in a text, for every host', () => {
            const regexp = new RegExp(issueUrlRegexp([host, 'https://jira.my-company.com']), 'g')
            const text = `See ${host}/browse/AAA-1 and ${host}/jira/browse/AAA-2 and https://jira.my-company.com/browse/BBB-3`
            const matches = [...text.matchAll(regexp)].map(match => [match[1], match[2]])
            expect(matches).toEqual([
                [host, 'AAA-1'],
                [host, 'AAA-2'],
                ['https://jira.my-company.com', 'BBB-3'],
            ])
        })

        test('issueUrlRegexp escapes the host', () => {
            const regexp = new RegExp(issueUrlRegexp(['https://a.b']))
            expect(regexp.test('https://aXb/browse/AAA-1')).toBe(false)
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
})

export { }