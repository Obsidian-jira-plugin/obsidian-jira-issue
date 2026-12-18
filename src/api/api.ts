import { getAccountByAlias, getAccountByHost } from "../utils"
import ObjectsCache from "../objectsCache"
import { SearchView } from "../searchView"
import { getActiveSprint, getActiveSprintName, getVelocity, getWorkLogByDates, getWorkLogBySprint, getWorkLogBySprintId, getWorkLogSeriesByUser } from "./apiMacro"
import { getDefaultedSearchResults, getIssueDefaulted } from "./apiDefaulted"
import { getWorklogPerDay, getWorklogPerUser } from "./apiChart"
import { getBoards, getDevStatus, getIssue, getLoggedUser, getSearchCount, getSearchResults, getSprint, getSprints } from "./apiBase"

const API = {
    base: {
        getIssue: getIssue,
        getSearchResults: getSearchResults,
        getSearchCount: getSearchCount,
        getDevStatus: getDevStatus,
        getBoards: getBoards,
        getSprint: getSprint,
        getSprints: getSprints,
        getLoggedUser: getLoggedUser,
    },
    defaulted: {
        getIssue: getIssueDefaulted,
        getSearchResults: getDefaultedSearchResults,
    },
    macro: {
        getActiveSprint: getActiveSprint,
        getActiveSprintName: getActiveSprintName,
        getWorkLogBySprint: getWorkLogBySprint,
        getWorkLogBySprintId: getWorkLogBySprintId,
        getWorkLogByDates: getWorkLogByDates,
        getWorkLogSeriesByUser: getWorkLogSeriesByUser,
        getVelocity: getVelocity,
    },
    chart: {
        getWorklogPerDay: getWorklogPerDay,
        getWorklogPerUser: getWorklogPerUser,
    },
    account: {
        getAccountByAlias: getAccountByAlias,
        getAccountByHost: getAccountByHost,
    },
    util: {
        clearCache: ObjectsCache.clear,
        parseSearchView: (text: string): Pick<SearchView, 'type' | 'query' | 'limit' | 'columns' | 'account' | 'label'> => {
            // Plain object, so SearchView's internals (cache key, sourcePath, ...) stay out of the public API
            const { type, query, limit, columns, account, label } = SearchView.fromString(text)
            return { type, query, limit, columns, account, label }
        },
    },
}

export default API
