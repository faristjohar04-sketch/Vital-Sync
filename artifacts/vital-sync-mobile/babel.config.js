module.exports = function (api) {
  // Cache keyed on NODE_ENV so test builds get their own cache entry.
  const env = api.cache.using(() => process.env.NODE_ENV);
  const isTest = env === 'test';
  return {
    presets: [
      [
        'babel-preset-expo',
        {
          unstable_transformImportMeta: true,
          // In the Jest environment, disable the worklets / reanimated babel
          // plugin.  The plugin rewrites named imports (useSharedValue, etc.)
          // to internal subpath requires and creates worklet closures that
          // make standard moduleNameMapper-based mocking impossible.
          ...(isTest ? { worklets: false, reanimated: false } : {}),
        },
      ],
    ],
    // Disable the React Compiler in tests: it memoises shared-value calls
    // in a way that bypasses jest.fn() call tracking.
    plugins: isTest ? [] : [['babel-plugin-react-compiler', {}]],
  };
};
