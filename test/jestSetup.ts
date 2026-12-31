// Obsidian runs the plugin in a window, Jest in Node: window.setTimeout & co. are the global
// timers here, looked up on every call so that Jest's fake timers apply
const testWindow = {}
for (const name of ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] as const) {
    Object.defineProperty(testWindow, name, { get: () => globalThis[name], configurable: true })
}
Object.assign(globalThis, { window: testWindow })
