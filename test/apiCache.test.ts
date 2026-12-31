jest.mock('../src/settings', () => { return { SettingsData: { cacheTime: '15m' } } })
jest.mock('../src/client/jiraClient', () => {
    return {
        getIssue: jest.fn(),
    }
})

import ObjectsCache from "../src/objectsCache"
import API from "../src/api/api"
import JiraClient from "../src/client/jiraClient"

const kIssueKey = 'AAA-123'
const kIssue = { key: kIssueKey }

describe('API cache', () => {
    beforeEach(() => {
        ObjectsCache.clear()
    })

    test('a failed request is not cached', async () => {
        (JiraClient.getIssue as jest.Mock)
            .mockRejectedValueOnce(new Error('offline'))
            .mockResolvedValueOnce(kIssue)

        await expect(API.base.getIssue(kIssueKey)).rejects.toThrow('offline')
        expect(await API.base.getIssue(kIssueKey)).toEqual(kIssue)
        expect(JiraClient.getIssue).toHaveBeenCalledTimes(2)
    })

    test('a successful request is cached', async () => {
        (JiraClient.getIssue as jest.Mock).mockResolvedValue(kIssue)

        expect(await API.base.getIssue(kIssueKey)).toEqual(kIssue)
        expect(await API.base.getIssue(kIssueKey)).toEqual(kIssue)
        expect(JiraClient.getIssue).toHaveBeenCalledTimes(1)
    })

    test('parallel calls share one request', async () => {
        (JiraClient.getIssue as jest.Mock).mockResolvedValue(kIssue)

        const results = await Promise.all([API.base.getIssue(kIssueKey), API.base.getIssue(kIssueKey)])

        expect(results).toEqual([kIssue, kIssue])
        expect(JiraClient.getIssue).toHaveBeenCalledTimes(1)
    })

    test('parallel calls share one failed request', async () => {
        (JiraClient.getIssue as jest.Mock)
            .mockRejectedValueOnce(new Error('offline'))
            .mockResolvedValueOnce(kIssue)

        const results = await Promise.allSettled([API.base.getIssue(kIssueKey), API.base.getIssue(kIssueKey)])

        expect(results.map(r => r.status)).toEqual(['rejected', 'rejected'])
        expect(JiraClient.getIssue).toHaveBeenCalledTimes(1)
        expect(await API.base.getIssue(kIssueKey)).toEqual(kIssue)
        expect(JiraClient.getIssue).toHaveBeenCalledTimes(2)
    })

    test('a failed request does not remove a newer entry', async () => {
        (JiraClient.getIssue as jest.Mock).mockRejectedValueOnce(new Error('offline'))

        const addSpy = jest.spyOn(ObjectsCache, 'add')
        const failing = API.base.getIssue(kIssueKey)
        const cacheKey = addSpy.mock.calls[0][0]
        addSpy.mockRestore()
        const newer = Promise.resolve(kIssue)
        ObjectsCache.add(cacheKey, newer)

        await expect(failing).rejects.toThrow('offline')
        expect(ObjectsCache.get(cacheKey).data).toBe(newer)
    })

    afterEach(() => {
        jest.clearAllMocks()
    })
})

export { }
