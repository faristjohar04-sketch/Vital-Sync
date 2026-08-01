/**
 * Manual Jest mock for react-native-reanimated.
 *
 * The reanimated/worklets babel plugin may rewrite named imports to subpaths
 * (e.g. 'react-native-reanimated/src/hook/useSharedValue'), causing the mock
 * file to be loaded as multiple separate module instances.  To keep a single
 * shared set of jest.fn() references (so mock.calls is trackable from tests),
 * all mock functions are stored on `global` and lazily initialised once.
 *
 * Tests access them via `global.__rnauthMocks` (see __tests__/reduce-motion).
 */

'use strict';

// ─── Shared singleton ─────────────────────────────────────────────────────────

if (!global.__rnaMocks) {
  global.__rnaMocks = {
    useReducedMotion: jest.fn().mockReturnValue(false),

    useSharedValue: jest.fn((initial) => ({ value: initial })),

    useAnimatedProps: jest.fn((worklet) => {
      try { return worklet(); } catch { return {}; }
    }),

    useAnimatedStyle: jest.fn((worklet) => {
      try { return worklet(); } catch { return {}; }
    }),

    // Fire the completion callback synchronously so animation chains run inline.
    withTiming: jest.fn((toValue, _config, callback) => {
      if (typeof callback === 'function') callback(true);
      return toValue;
    }),

    withRepeat: jest.fn((anim) => anim),

    withDelay: jest.fn((_delay, anim) => anim),

    // Return the original function — worklet callbacks call runOnJS(fn)().
    runOnJS: jest.fn((fn) => fn),

    // No-op — tests don't need to track cancellations.
    cancelAnimation: jest.fn(),

    // Pass-through — compose inner animations transparently.
    withSequence: jest.fn((...anims) => anims[anims.length - 1]),
  };
}

const m = global.__rnaMocks;

// ─── Module exports ───────────────────────────────────────────────────────────

module.exports = {
  __esModule: true,
  default: {
    View: 'Animated.View',
    Text: 'Animated.Text',
    Image: 'Animated.Image',
    createAnimatedComponent: jest.fn((Component) => Component),
  },
  useReducedMotion:  m.useReducedMotion,
  useSharedValue:    m.useSharedValue,
  useAnimatedProps:  m.useAnimatedProps,
  useAnimatedStyle:  m.useAnimatedStyle,
  withTiming:        m.withTiming,
  withRepeat:        m.withRepeat,
  withDelay:         m.withDelay,
  runOnJS:           m.runOnJS,
  cancelAnimation:   m.cancelAnimation,
  withSequence:      m.withSequence,
  Easing: {
    linear: 'linear',
    ease:   'ease',
    quad:   'quad',
    out: jest.fn((e) => e),
    in:  jest.fn((e) => e),
  },
};
