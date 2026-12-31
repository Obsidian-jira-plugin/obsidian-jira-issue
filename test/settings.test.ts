jest.mock('obsidian')
jest.mock('../src/client/jiraClient')

import { EAuthenticationTypes, EColorSchema, ECredentialStorageType, IJiraIssueSettings } from "../src/interfaces/settingsInterfaces"
import { DEFAULT_ACCOUNT, DEFAULT_SETTINGS, JiraIssueSettingTab, SettingsData, setMasterPassphraseSession } from "../src/settings"

function deepCopy(obj: any): any {
    return JSON.parse(JSON.stringify(obj))
}

const StoredSettings = {
    accounts: [{
        alias: 'aliasVal',
        authenticationType: EAuthenticationTypes.BASIC,
        username: 'usernameVal',
        password: 'passwordVal',
        color: 'colorVal',
        host: 'hostVal',
        webBaseUrl: '',
        bareToken: 'bareToken',
        use2025Api: false,
        disableImageFetch: false,
    }],
    apiBasePath: 'apiBasePathVal',
    cache: {
        columns: ['column1', 'column2']
    },
    cacheTime: 'cacheTimeVal',
    requestTimeout: 'requestTimeoutVal',
    colorSchema: EColorSchema.LIGHT,
    inlineIssuePrefix: 'inlineIssuePrefixVal',
    copyColumnTemplate: 'copyColumnTemplateVal',
    notesPath: 'notesPathVal',
    notesTemplate: 'notesTemplateVal',
    dateFormat: 'dateFormatVal',
    inlineIssueUrlToTag: true,
    logImagesFetch: false,
    logRequestsResponses: true,
    searchColumns: [
        // { type: ESearchColumnsTypes.KEY, compact: true },
        // { type: ESearchColumnsTypes.CUSTOM_FIELD, compact: false, extra: 'customVal' },
    ],
    searchResultsLimit: 99,
    showColorBand: true,
    showJiraLink: true,
} as IJiraIssueSettings

describe('Settings', () => {
    const pluginMock = {
        loadData: jest.fn(),
        saveData: jest.fn(),
    }
    const settingTab = new JiraIssueSettingTab(null, pluginMock as any)

    test('loadSettings empty settings to default', async () => {
        pluginMock.loadData.mockReturnValueOnce({})
        await settingTab.loadSettings()
        expect(pluginMock.loadData).toHaveBeenCalledTimes(1)
        expect(pluginMock.saveData).toHaveBeenCalledTimes(1)
        const saved = pluginMock.saveData.mock.calls[0][0]
        expect(saved.accounts[0].id).toBeDefined()
        expect(saved).toEqual({
            ...DEFAULT_SETTINGS,
            credentialStorageType: ECredentialStorageType.PLAINTEXT,
            accounts: [{ ...DEFAULT_ACCOUNT, id: expect.any(String) }],
            customFieldsIdToName: null,
            customFieldsNameToId: null,
            jqlAutocomplete: null,
            statusColorCache: null,
        })
        expect(SettingsData).toEqual({
            ...DEFAULT_SETTINGS,
            credentialStorageType: ECredentialStorageType.PLAINTEXT,
            accounts: [{ ...DEFAULT_ACCOUNT, id: expect.any(String) }],
        })
    })
    describe('account cache is not shared with the defaults', () => {
        // Custom field names written into a shared cache would show up in every account created later
        test('first installation', async () => {
            pluginMock.loadData.mockReturnValueOnce({})
            await settingTab.loadSettings()
            expect(SettingsData.accounts[0].cache).toEqual(DEFAULT_ACCOUNT.cache)
            expect(SettingsData.accounts[0].cache).not.toBe(DEFAULT_ACCOUNT.cache)
        })

        test('migration of the legacy single account settings', async () => {
            pluginMock.loadData.mockReturnValueOnce({ host: 'https://legacy.example.com', authenticationType: EAuthenticationTypes.OPEN })
            await settingTab.loadSettings()
            expect(SettingsData.accounts[0].host).toEqual('https://legacy.example.com')
            expect(SettingsData.accounts[0].cache).toEqual(DEFAULT_ACCOUNT.cache)
            expect(SettingsData.accounts[0].cache).not.toBe(DEFAULT_ACCOUNT.cache)
            // loadSettings only adds to SettingsData, the legacy fields would leak into the next tests
            delete SettingsData.host
            delete SettingsData.authenticationType
        })

        test('stored settings', async () => {
            pluginMock.loadData.mockReturnValueOnce({})
            await settingTab.loadSettings()
            pluginMock.saveData.mockClear()
            await settingTab.saveSettings()
            expect(pluginMock.saveData.mock.calls[0][0].accounts[0].cache).not.toBe(DEFAULT_ACCOUNT.cache)
        })
    })

    test('loadSettings valid full settings', async () => {
        pluginMock.loadData.mockReturnValueOnce(deepCopy(StoredSettings))
        await settingTab.loadSettings()
        expect(pluginMock.loadData).toHaveBeenCalledTimes(1)
        // The stored account has no id yet: the generated one is saved so it stays the same
        expect(pluginMock.saveData).toHaveBeenCalledTimes(1)
        expect(pluginMock.saveData.mock.calls[0][0].accounts[0].id).toEqual(SettingsData.accounts[0].id)
        expect(SettingsData).toEqual({
            ...StoredSettings,
            credentialStorageType: ECredentialStorageType.PLAINTEXT,
            renderStyle: DEFAULT_SETTINGS.renderStyle,
            issueSummaryMaxWidthRem: DEFAULT_SETTINGS.issueSummaryMaxWidthRem,
            issueStatusMaxWidthRem: DEFAULT_SETTINGS.issueStatusMaxWidthRem,
            animateOverflowingText: false,
            statusColors: [],
            accounts: [{
                ...StoredSettings.accounts[0],
                id: expect.any(String),
                priority: 1,
                "cache": {
                    "customFieldsIdToName": {},
                    "customFieldsNameToId": {},
                    "customFieldsType": {},
                    "customFieldsDuplicateIds": {},
                    "jqlAutocomplete": {
                        "fields": [],
                        "functions": {},
                    },
                    "statusColor": {},
                },
            }],
            cache: { columns: [] }
        })
    })
    test('loadSettings clean cache', async () => {
        pluginMock.loadData.mockReturnValueOnce(deepCopy(StoredSettings))
        await settingTab.loadSettings()
        expect(SettingsData.cache.columns.length).toEqual(0)
    })
    test('loadSettings normalizes invalid issue tag widths', async () => {
        pluginMock.loadData.mockReturnValueOnce({
            ...deepCopy(StoredSettings),
            issueSummaryMaxWidthRem: 0,
            issueStatusMaxWidthRem: 'invalid',
        })

        await settingTab.loadSettings()

        expect(SettingsData.issueSummaryMaxWidthRem).toEqual(DEFAULT_SETTINGS.issueSummaryMaxWidthRem)
        expect(SettingsData.issueStatusMaxWidthRem).toEqual(DEFAULT_SETTINGS.issueStatusMaxWidthRem)
    })
    test('loadSettings only enables overflow animation for an explicit boolean true', async () => {
        pluginMock.loadData.mockReturnValueOnce({
            ...deepCopy(StoredSettings),
            animateOverflowingText: 'true',
        })

        await settingTab.loadSettings()

        expect(SettingsData.animateOverflowingText).toBe(false)
    })
    test('loadSettings preserves an explicitly enabled overflow animation', async () => {
        pluginMock.loadData.mockReturnValueOnce({
            ...deepCopy(StoredSettings),
            animateOverflowingText: true,
        })

        await settingTab.loadSettings()

        expect(SettingsData.animateOverflowingText).toBe(true)
    })
    // https://github.com/Obsidian-jira-plugin/obsidian-jira-issue/issues/71
    describe('status colors', () => {
        test('loadSettings keeps valid status colors and drops the others', async () => {
            pluginMock.loadData.mockReturnValueOnce({
                ...deepCopy(StoredSettings),
                statusColors: [
                    { status: 'In QA', color: 'is-warning' },
                    { status: 'Blocked', color: 'is-purple' },
                    { status: 'Inherited', color: 'toString' },
                    { color: 'is-info' },
                    null,
                    { status: '', color: 'is-success', extra: 'dropped' },
                ],
            })

            await settingTab.loadSettings()

            expect(SettingsData.statusColors).toEqual([
                { status: 'In QA', color: 'is-warning' },
                { status: '', color: 'is-success' },
            ])
        })
        test('loadSettings without status colors', async () => {
            pluginMock.loadData.mockReturnValueOnce({ ...deepCopy(StoredSettings), statusColors: 'invalid' })
            await settingTab.loadSettings()
            expect(SettingsData.statusColors).toEqual([])
        })
        test('status colors added later are not shared with the defaults', async () => {
            pluginMock.loadData.mockReturnValueOnce({})
            await settingTab.loadSettings()
            SettingsData.statusColors.push({ status: 'In QA', color: 'is-warning' })
            expect(DEFAULT_SETTINGS.statusColors).toEqual([])
        })
    })
    test('saveSettings calls onChange listener with options', async () => {
        const listener = jest.fn()
        settingTab.onChange(listener)
        await settingTab.saveSettings({ isVisualOnly: true })
        expect(listener).toHaveBeenCalledWith({ isVisualOnly: true })
    })
    test('saveSettings strips credentials from saveData in KEYCHAIN mode', async () => {
        const secretMap = new Map<string, string>()
        const mockApp = {
            secretStorage: {
                setSecret: jest.fn((key: string, val: string) => {
                    secretMap.set(key, val)
                }),
                getSecret: jest.fn((key: string) => {
                    return secretMap.get(key) || null
                }),
            },
            workspace: {
                iterateAllLeaves: jest.fn(),
            },
        } as unknown as any

        const customPluginMock = {
            loadData: jest.fn(),
            saveData: jest.fn(),
        }
        const customSettingTab = new JiraIssueSettingTab(mockApp, customPluginMock as any)

        SettingsData.credentialStorageType = ECredentialStorageType.KEYCHAIN
        SettingsData.accounts = [{
            ...DEFAULT_ACCOUNT,
            id: 'test-acc-1',
            alias: 'TestAccount',
            password: 'secretPassword123',
            bareToken: 'secretToken456',
            encryptedPassword: 'encPassword',
            encryptedBareToken: 'encToken',
        }]

        await customSettingTab.saveSettings()

        expect(mockApp.secretStorage.setSecret).toHaveBeenCalledWith('jira-issue-test-acc-1-password', 'secretPassword123')
        expect(mockApp.secretStorage.setSecret).toHaveBeenCalledWith('jira-issue-test-acc-1-baretoken', 'secretToken456')

        expect(customPluginMock.saveData).toHaveBeenCalledTimes(1)
        const savedData = customPluginMock.saveData.mock.calls[0][0]
        expect(savedData.accounts[0].password).toBeUndefined()
        expect(savedData.accounts[0].bareToken).toBeUndefined()
        expect(savedData.accounts[0].encryptedPassword).toBeUndefined()
        expect(savedData.accounts[0].encryptedBareToken).toBeUndefined()
        expect(savedData.accounts[0].alias).toEqual('TestAccount')
        expect(SettingsData.accounts[0].password).toEqual('secretPassword123')
        expect(SettingsData.accounts[0].bareToken).toEqual('secretToken456')
    })
    test('saveSettings never persists plaintext credentials in KEYCHAIN mode when secret storage is unavailable', async () => {
        const mockApp = {
            workspace: {
                iterateAllLeaves: jest.fn(),
            },
        } as unknown as any

        const customPluginMock = {
            loadData: jest.fn(),
            saveData: jest.fn(),
        }
        const customSettingTab = new JiraIssueSettingTab(mockApp, customPluginMock as any)

        SettingsData.credentialStorageType = ECredentialStorageType.KEYCHAIN
        SettingsData.accounts = [{
            ...DEFAULT_ACCOUNT,
            id: 'test-acc-3',
            alias: 'SyncedAccount',
            password: 'plaintextPassword',
            bareToken: 'plaintextToken',
        }]

        await customSettingTab.saveSettings()

        expect(customPluginMock.saveData).toHaveBeenCalledTimes(1)
        const savedData = customPluginMock.saveData.mock.calls[0][0]
        expect(savedData.accounts[0].password).toBeUndefined()
        expect(savedData.accounts[0].bareToken).toBeUndefined()
        // The plaintext values stay usable in memory for the rest of this session.
        expect(SettingsData.accounts[0].password).toEqual('plaintextPassword')
        expect(SettingsData.accounts[0].bareToken).toEqual('plaintextToken')
    })
    test('saveSettings never persists plaintext credentials in PASSPHRASE mode without an unlocked session', async () => {
        const mockApp = {
            workspace: {
                iterateAllLeaves: jest.fn(),
            },
        } as unknown as any

        const customPluginMock = {
            loadData: jest.fn(),
            saveData: jest.fn(),
        }
        const customSettingTab = new JiraIssueSettingTab(mockApp, customPluginMock as any)

        setMasterPassphraseSession(null)
        SettingsData.credentialStorageType = ECredentialStorageType.PASSPHRASE
        SettingsData.accounts = [{
            ...DEFAULT_ACCOUNT,
            id: 'test-acc-2',
            alias: 'LockedAccount',
            password: 'newlyTypedPassword',
            bareToken: 'newlyTypedToken',
        }]

        await customSettingTab.saveSettings()

        expect(customPluginMock.saveData).toHaveBeenCalledTimes(1)
        const savedData = customPluginMock.saveData.mock.calls[0][0]
        expect(savedData.accounts[0].password).toBeUndefined()
        expect(savedData.accounts[0].bareToken).toBeUndefined()
        expect(savedData.accounts[0].encryptedPassword).toBeUndefined()
        expect(savedData.accounts[0].encryptedBareToken).toBeUndefined()
        // The plaintext values stay usable in memory for the rest of this session.
        expect(SettingsData.accounts[0].password).toEqual('newlyTypedPassword')
        expect(SettingsData.accounts[0].bareToken).toEqual('newlyTypedToken')
    })
    test.todo('loadSettings legacy account migration')
    test.todo('createNewEmptyAccount')
    test.todo('accountsConflictsFix')
    test.todo('createPriorityOptions')

    afterEach(() => {
        jest.clearAllMocks()
    })
})

export { }
