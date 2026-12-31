---
sidebar_position: 1
---
# Authentication

In the authentication section of the plugin settings you configure how the plugin authenticates to the Jira REST API.

## Multi account support

You can configure multiple accounts to retrieve data from multiple sources. This was designed for employees of consulting companies, who often work with more than one company.

![inlineIssues](/img/multi-account.png)

## Alias

A short name that identifies the account.

## Host
The host is the base URL of the Jira instance that the plugin sends API requests to. You find it the same way for Jira Cloud and Jira Server.

For example, if you are working on a user story like:
```
https://issues.apache.org/jira/browse/AMQCPP-711
```
the host would be:
```
https://issues.apache.org/jira
```

## Web Base URL

*(Optional)* The browser-facing base URL used when opening issue links in your browser.

Usually you can leave this empty, and the plugin uses the `Host` address. If the plugin reaches Jira through an internal API endpoint, a reverse proxy, a VPN, or a local container address, while people open Jira in the browser under a different public domain, set **Web Base URL** to that public domain. All links the plugin creates in your notes then point to this URL.

## Authentication Types

The plugin supports the following authentication types:
- Open
- Basic Authentication
- Jira Cloud
- Bearer Token

### Authentication Type: Open

Use this type to access public Jira instances as a guest.
You don't need to enter or store any credentials in the plugin, but many Jira instances don't allow guest access because they keep their data private.

Examples of Jira instances that allow guest access:
```
https://jira.atlassian.com/
https://issues.apache.org/jira
https://jira.secondlife.com/jira
```

With this type, JQL functions like `currentUser()` don't work because no user is logged in.

### Authentication Type: Basic Authentication

This is the recommended authentication type when the plugin interacts with Jira Server / Jira Data Center.

Use the username and password you log in to the Jira website with. To test them while you are already logged in, open your Jira instance in a private (incognito) browser window and log in there.

This authentication type is specified in [RFC 7617](https://datatracker.ietf.org/doc/html/rfc7617).

### Authentication Type: Jira Cloud

This is the recommended authentication type when the plugin interacts with Jira Cloud.

You can create a new API token in Jira Cloud from `Account Settings > Security > Create and manage API tokens` ([Official Documentation](https://support.atlassian.com/atlassian-account/docs/manage-api-tokens-for-your-atlassian-account/)). It is a good idea to create a dedicated API token for this plugin.


### Authentication Type: Bearer Token

Use this type for Jira instances that use OAuth 2.0 or Personal Access Tokens (PAT).

This authentication type is specified in [RFC 6750](https://datatracker.ietf.org/doc/html/rfc6750).

## Priority

The priority sets the order in which the accounts are used to retrieve data. Give the accounts you use most in your notes a higher priority.

## Color band

You can give each account a color, so you can see which Jira account a tag uses. Enter the color in hexadecimal notation.

![inlineIssues](/img/color-band.png)

## Additional Account Settings

### Use 2025 search api
In August 2025, Atlassian replaced the legacy `/rest/api/2/search` endpoint on Jira Cloud with the new search API. If you connect to Jira Cloud or encounter `HTTP 410 Gone` errors when executing queries, toggle this option **on** for your account.

### Disable icon fetching
By default, the plugin downloads issue type, priority, and status icons from your Jira instance. Turn this on to stop downloading icons from the Jira server; the plugin then shows the official Atlassian SVG icons bundled with it. This helps in restricted intranet networks, when CORS or authentication blocks the icon downloads, or to improve performance on mobile devices.

---

## Security & Credential Storage

The plugin provides three methods for storing your Jira passwords and API tokens:

### 1. OS Keychain (SecretStorage) *(Recommended for Desktop)*
On platforms where the Obsidian `SecretStorage` API is supported (Obsidian v1.15+), credentials are saved in your operating system keychain (macOS Keychain, Windows Credential Locker, Linux Secret Service).

- Passwords and tokens are **never** written to `data.json`.
- If you sync your vault (e.g., via GitHub or Obsidian Sync), your secrets stay on your local device and are not written to the sync repository.

### 2. Master Passphrase (AES-256-GCM) *(Recommended for Cross-Platform Sync)*
If you synchronize your vault across desktop and mobile devices (or platforms without Keychain support) and want to keep your credentials in sync:

- Passwords and tokens are encrypted using **AES-256-GCM** with PBKDF2 key derivation.
- When you open Obsidian, an unlock modal asks for your Master Passphrase and decrypts the credentials for the current session.
- Only the ciphertext is stored in `data.json`.

### 3. Plaintext (data.json) *(Legacy)*
Credentials are saved in plain text inside `<vault>/.obsidian/plugins/obsidian-jira-issue/data.json`.

:::caution Security Warning
If you use Plaintext storage and sync your vault (via Git, cloud drive, or sync services), your cleartext credentials may be exposed. We strongly recommend switching to **OS Keychain** or **Master Passphrase** in `Settings > Jira Issue > Security`.
:::

### API Calls Protocol
For security reasons, always use `https://` in your host URLs. Unencrypted `http://` connections transmit your authentication tokens and headers in cleartext over the network.
