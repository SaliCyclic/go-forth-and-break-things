// Lint rules for the game code (run in CI: npx eslint game/src). Catches undefined names, unused code and duplicates.
const g = {};
for (const k of ['window', 'document', 'localStorage', 'sessionStorage', 'performance', 'navigator', 'console', 'setTimeout', 'clearTimeout', 'setInterval',
  'clearInterval', 'requestAnimationFrame', 'Image', 'fetch', 'location', 'URLSearchParams', 'btoa', 'atob', 'OffscreenCanvas', 'Blob', 'URL', 'alert', 'prompt',
  'confirm', 'innerWidth', 'innerHeight', 'addEventListener', 'AudioContext', 'Audio', 'escape', 'unescape', 'getComputedStyle', 'matchMedia', 'devicePixelRatio',
  'structuredClone', 'HTMLCanvasElement', 'AudioBufferSourceNode', 'webkitAudioContext', 'File', 'ClipboardItem']) g[k] = 'readonly';
export default [{
  files: ['game/src/**/*.js'],
  languageOptions: { ecmaVersion: 2022, sourceType: 'module', globals: g },
  rules: { 'no-undef': 'error', 'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }], 'no-dupe-keys': 'error', 'no-dupe-class-members': 'error',
    'no-unreachable': 'error', 'no-redeclare': 'error', 'no-dupe-else-if': 'error', 'no-duplicate-case': 'error', 'no-const-assign': 'error',
    'no-import-assign': 'error', 'no-self-assign': 'error' },
}];
