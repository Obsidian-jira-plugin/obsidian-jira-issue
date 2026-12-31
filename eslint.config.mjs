import { defineConfig, globalIgnores } from "eslint/config"
import obsidianmd from "eslint-plugin-obsidianmd"

export default defineConfig([
    globalIgnores(["node_modules", "main.js", "coverage", "docs-gen", "esbuild.config.mjs", "version-bump.mjs", "jest.config.js"]),
    ...obsidianmd.configs.recommended,
    {
        languageOptions: {
            parserOptions: {
                projectService: true,
            },
        },
    },
    {
        // moment is only a dev dependency: its types and the Jest mock of the moment Obsidian ships
        files: ["package.json"],
        rules: {
            "depend/ban-dependencies": ["error", { presets: ["native", "microutilities", "preferred"], allowed: ["moment"] }],
        },
    },
    {
        // Obsidian's community scanner doesn't lint tests. Jest mocks are untyped by nature
        files: ["test/**", "__mocks__/**"],
        rules: {
            "@typescript-eslint/no-explicit-any": "off",
            "@typescript-eslint/no-unsafe-argument": "off",
            "@typescript-eslint/no-unsafe-assignment": "off",
            "@typescript-eslint/no-unsafe-call": "off",
            "@typescript-eslint/no-unsafe-member-access": "off",
            "@typescript-eslint/no-unsafe-return": "off",
            "@typescript-eslint/unbound-method": "off",
        },
    },
])
