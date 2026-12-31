# Commands

The plugin commands are available in the Obsidian.md command palette.
This page describes all of them.

## Insert template

These commands insert a template for each component, in case you forget the syntax:

- Insert issue template
- Insert count template

For search blocks, use the [search wizard](#search-wizard).

## Clear cache

Every response from the Jira server is cached to reduce network requests and speed up note rendering.

Cached items are deleted automatically when they expire. You can set the expiration time in the plugin settings. [See more](/docs/configuration/advanced#cache-time)

To clear the cache right away, use the `Clear cache` command.

Changing the plugin settings also clears the cache automatically.

## Search wizard

The [jira-search](/docs/components/jira-search) component creates advanced search blocks that display the results of a Jira query.

The `search wizard` command provides a UI to create a search block, so you don't have to remember the name of each section.

![searchWizard](/img/searchWizard.png)
