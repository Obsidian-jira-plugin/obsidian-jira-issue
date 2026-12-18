import { moment } from "./moment"
import ms from "ms"
import { SettingsData } from "./settings"

interface CacheItem {
    updateTime: number,
    data: unknown,
    isError: boolean,
}
interface Cache {
    [key: string]: CacheItem
}

let cache: Cache = {}

// Errors are kept briefly, so a reachable Jira shows data again soon, while re-renders
// (e.g. inline issues in live preview, rebuilt on scroll) don't send a request each time
const kErrorMaxAge = ms('1m')

function maxAge(item: CacheItem): number {
    const cacheTime = ms(SettingsData.cacheTime)
    return item.isError ? Math.min(cacheTime, kErrorMaxAge) : cacheTime
}

export default {

    add<T>(key: string, object: T, isError = false): CacheItem {
        cache[key] = {
            updateTime: Date.now(),
            data: object,
            isError: isError,
        }
        return cache[key]
    },

    get(key: string): CacheItem {
        if (key in cache && cache[key].updateTime + maxAge(cache[key]) > Date.now()) {
            return cache[key]
        }
        return null
    },

    getTime(key: string): string {
        if (key in cache) {
            return moment(cache[key].updateTime).format('llll')
        }
        return null
    },

    delete(key: string): void {
        if (key in cache) {
            delete cache[key]
        }
    },

    clear(this: void): void {
        cache = {}
    },
}
