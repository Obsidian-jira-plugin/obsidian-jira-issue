---
sidebar_position: 6
---
# API Account

## getAccountByAlias {#getAccountByAlias}
- `$ji.account.getAccountByAlias(alias: string)`

| Parameter | Required | Type | Default value | Description |
|-|-|-|-|-|
| alias | True | `string` | - | Alias of the account defined in the plugin settings |

Return value type: [`IJiraIssueAccountSettings`](https://github.com/Obsidian-jira-plugin/obsidian-jira-issue/blob/master/src/interfaces/settingsInterfaces.ts)

## getAccountByHost {#getAccountByHost}
- `$ji.account.getAccountByHost(host: string)`

| Parameter | Required | Type | Default value | Description |
|-|-|-|-|-|
| host | True | `string` | - | Host of the account defined in the plugin settings |

Return value type: [`IJiraIssueAccountSettings`](https://github.com/Obsidian-jira-plugin/obsidian-jira-issue/blob/master/src/interfaces/settingsInterfaces.ts)
