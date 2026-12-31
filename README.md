# Obsidian jira-issue
![Test Status](https://github.com/Obsidian-jira-plugin/obsidian-jira-issue/actions/workflows/ci.yaml/badge.svg)

> ### 📢 Maintenance & Acknowledgement
> This plugin was originally created and maintained by [**@marc0l92 (Marc)**](https://github.com/marc0l92), to whom the entire community is deeply grateful for his dedication and foundational work.
> 
> It is now actively maintained and updated by the **[Obsidian-jira-plugin](https://github.com/Obsidian-jira-plugin)** community team.

This plugin allows you to track the progress of [Atlassian Jira](https://www.atlassian.com/software/jira) issues from your [Obsidian.md](https://obsidian.md/) notes.

## ✨ Features

- **Inline issues** like `JIRA:KEY-123` and Jira issue links rendered as tags, in Live Preview and reading view. This includes Jira Cloud links with `/jira/browse/`.
- **`jira-issue` blocks** with a list of issues, **`jira-search` blocks** with a JQL query as a table or list, and **`jira-count` blocks** with the number of matching issues.
- **Columns** for standard and custom fields, plus a `NOTES` column that links your notes about an issue and can create them from a template.
- **Several Jira accounts**: Jira Cloud (including the 2025 search API) and Jira Server / Data Center.
- **Credentials** in the OS keychain, encrypted with a master passphrase for synced vaults, or in plain text.
- **Your look**: Modern or Classic style, your own status colors, and dates in Obsidian's language.
- **Desktop and mobile**, including Android.
- **The `$ji` API** for scripts and other plugins, e.g. Dataview or Templater.

See the [documentation](https://obsidian-jira-plugin.github.io/obsidian-jira-issue) for details and the [releases](https://github.com/Obsidian-jira-plugin/obsidian-jira-issue/releases) for what's new.

If you enjoy the plugin, you can buy the current maintainers a coffee:

<a href='https://ko-fi.com/tkorner' target='_blank'><img height='30' align='middle' src='https://ko-fi.com/img/githubbutton_sm.svg' alt='Support Thomas on Ko-fi'></a> Thomas<br>
<a href='https://ko-fi.com/lilgallon' target='_blank'><img height='30' align='middle' src='https://ko-fi.com/img/githubbutton_sm.svg' alt='Support lilgallon on Ko-fi'></a> lilgallon

![issues](./assets/issues.png)

![searchResults](./assets/searchResults2.png)

## Documentation
Check out the complete [documentation](https://obsidian-jira-plugin.github.io/obsidian-jira-issue) to start using Jira-Issue.

## Installation
In Obsidian, go to `Settings > Community plugins > Browse` and search for `Jira Issue`.

[Read more...](https://obsidian-jira-plugin.github.io/obsidian-jira-issue/docs/get-started/installation)

## Configuration

Use the plugin settings (`Settings > Jira Issue`) to configure your Atlassian Jira connections, security preferences, and visual styling:

- **Security & Credential Storage:** Choose between **OS Keychain (SecretStorage)** (desktop native), **Master Passphrase (AES-256-GCM)** (encrypted for synced vaults), or **Plaintext** (`data.json`).
- **Render Style:** Choose **Modern** (soft pastel badges, Obsidian-native) or **Classic** (legacy Bulma tags).
- **Web Base URL:** Optional browser-facing base URL used for links rendered in notes (useful when your public web address differs from the internal API endpoint or reverse proxy).
- **Disable Icon Fetching:** Per-account toggle to disable downloading icons and avatars from the Jira server and instead use upstream official Atlassian SVG icons.
- **Use 2025 search api:** Account toggle for modern Jira Cloud search API compatibility (prevents HTTP 410 errors).
- **Rendering:** maximum widths and overflow animation of summaries and statuses, date format, and status colors.
- **Notes column:** folder and template for new issue notes.

[Read more...](https://obsidian-jira-plugin.github.io/obsidian-jira-issue/docs/get-started/basic-authentication)

## Markdown Syntax

The plugin support the following components:

### 📃`jira-issue`:
- [Documentation](https://obsidian-jira-plugin.github.io/obsidian-jira-issue/docs/components/jira-issue)
- Example:
````
```jira-issue
AAA-111
AAA-222
https://my.jira-server.com/browse/BBB-333
# This is a comment
```
````

### 🔎`jira-search`
- [Documentation](https://obsidian-jira-plugin.github.io/obsidian-jira-issue/docs/components/jira-search)
- Simple example:
````
```jira-search
resolution = Unresolved AND assignee = currentUser() AND status = 'In Progress' order by priority DESC
```
````
- Advanced example:
````
```jira-search
type: TABLE
query: status = 'In Progress' order by priority DESC
limit: 15
columns: KEY, SUMMARY, -ASSIGNEE, -REPORTER, STATUS, NOTES
```
````

### 🔢`jira-count`
- [Documentation](https://obsidian-jira-plugin.github.io/obsidian-jira-issue/docs/components/jira-count)
- Example:
````
```jira-count
project = REF AND status changed to (Done, "Won't Fix", Archived, "Can't Reproduce", "PM Validated") after -14d
```
````

### 🏷️Inline issues
- [Documentation](https://obsidian-jira-plugin.github.io/obsidian-jira-issue/docs/components/inline-issue)
- With the **Issue url to tags** setting, links like `https://<your-jira>/browse/KEY-1` and Jira Cloud's `https://<site>.atlassian.net/jira/browse/KEY-1` are shown as tags too.
- Example:
````
With inline issue you can insert an issue like JIRA:OPEN-351 inside your text.
The plugin will detect urls like https://jira.secondlife.com/browse/OPEN-352 and render the issue as tags.
- [ ] Issue can be extended JIRA:OPEN-353 with the summary
- [x] Or compact JIRA:-OPEN-354 without the summary
- [ ] JIRA:-OPEN-355 use the `-` symbol before the issue key to make it compact
```
The plugin searches inside the note for those patterns and replace them
JIRA:-OPEN-356
```
````
![Inline issues](./assets/inlineIssues.png)

## Contribution and feedback

Share your experiences, feedback and ideas in [Discussions](https://github.com/Obsidian-jira-plugin/obsidian-jira-issue/discussions) or by opening an [issue](https://github.com/Obsidian-jira-plugin/obsidian-jira-issue/issues).

Pull requests are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) first.

## License

Jira-Issue is licensed under the GNU AGPLv3 license. Refer to [LICENSE](https://github.com/Obsidian-jira-plugin/obsidian-jira-issue/blob/master/LICENSE) for more information.
