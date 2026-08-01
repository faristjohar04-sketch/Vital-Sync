/**
 * Auth screens — reduce-motion regression tests
 *
 * Renders the three auth screens (SignInPage, SignUpPage, ForgotPasswordPage)
 * with `useReducedMotion` mocked to `true` and asserts that `withRepeat` is
 * never called — confirming the LoopingHeartbeat background decoration stays
 * static rather than starting its infinite sweep animation.
 *
 * All external dependencies (Clerk, Expo Router, native modules) are mocked
 * at the module level so the actual screen components can be rendered in
 * isolation without a real native environment.
 */

// ─── External dependency mocks (hoisted by Jest) ─────────────────────────────

jest.mock('@clerk/expo', () => ({
  useSignIn: () => ({
    signIn: {
      status: null,
      password: jest.fn(),
      create: jest.fn(),
      mfa: { verifyEmailCode: jest.fn(), sendEmailCode: jest.fn() },
      finalize: jest.fn(),
      reset: jest.fn(),
    },
    errors: null,
    fetchStatus: 'idle',
  }),
  useSignUp: () => ({
    signUp: {
      status: null,
      unverifiedFields: [],
      missingFields: [],
      password: jest.fn(),
      verifications: {
        sendEmailCode: jest.fn(),
        verifyEmailCode: jest.fn(),
      },
      finalize: jest.fn(),
    },
    errors: null,
    fetchStatus: 'idle',
  }),
  useSSO: () => ({ startSSOFlow: jest.fn() }),
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}));

jest.mock('expo-web-browser', () => ({
  maybeCompleteAuthSession: jest.fn(),
  warmUpAsync: jest.fn().mockResolvedValue(undefined),
  coolDownAsync: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('expo-auth-session', () => ({
  makeRedirectUri: jest.fn(() => 'exp://localhost/redirect'),
}));

jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  return {
    SafeAreaView: ({ children, style }: { children: React.ReactNode; style?: unknown }) =>
      React.createElement('View', { style }, children),
  };
});

jest.mock('@expo/vector-icons', () => ({
  Ionicons: 'Ionicons',
}));

jest.mock('expo-linear-gradient', () => {
  const React = require('react');
  return {
    LinearGradient: ({ children, style }: { children: React.ReactNode; style?: unknown }) =>
      React.createElement('View', { style }, children),
  };
});

// ─── Imports ──────────────────────────────────────────────────────────────────

import React from 'react';
import { render } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

// Screens under test (default exports)
import SignInPage from '../app/(auth)/sign-in';
import SignUpPage from '../app/(auth)/sign-up';
import ForgotPasswordPage from '../app/(auth)/forgot-password';

// ─── Typed access to the shared reanimated mock singleton ─────────────────────

interface RnaMocks {
  useReducedMotion: jest.Mock;
  useSharedValue:   jest.Mock;
  withTiming:       jest.Mock;
  withRepeat:       jest.Mock;
  withDelay:        jest.Mock;
  withSequence:     jest.Mock;
  runOnJS:          jest.Mock;
  useAnimatedProps: jest.Mock;
  useAnimatedStyle: jest.Mock;
  cancelAnimation:  jest.Mock;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mocks: RnaMocks = (global as any).__rnaMocks;

// ─── Lifecycle ────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();

  // Simulate Reduce Motion ON for both reanimated consumers (LoopingHeartbeat)
  // and AccessibilityInfo consumers (AuthHeader / useFormAnimation).
  mocks.useReducedMotion.mockReturnValue(true);
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  jest.spyOn(AccessibilityInfo, 'addEventListener').mockReturnValue({ remove: jest.fn() } as any);

  // Restore mock implementations cleared by clearAllMocks.
  mocks.withTiming.mockImplementation(
    (toValue: number, _cfg?: unknown, callback?: (finished: boolean) => void) => {
      if (typeof callback === 'function') callback(true);
      return toValue;
    },
  );
  mocks.withDelay.mockImplementation((_delay: number, anim: unknown) => anim);
  mocks.withRepeat.mockImplementation((anim: unknown) => anim);
  mocks.withSequence.mockImplementation((...anims: unknown[]) => anims[anims.length - 1]);
  mocks.useSharedValue.mockImplementation((initial: number) => ({ value: initial }));
  mocks.runOnJS.mockImplementation(<T extends (...args: unknown[]) => unknown>(fn: T): T => fn);
  mocks.useAnimatedProps.mockImplementation((w: () => unknown) => {
    try { return w(); } catch { return {}; }
  });
  mocks.useAnimatedStyle.mockImplementation((w: () => unknown) => {
    try { return w(); } catch { return {}; }
  });
  mocks.cancelAnimation.mockImplementation(() => undefined);
});

// ─────────────────────────────────────────────────────────────────────────────
// SignInPage
// ─────────────────────────────────────────────────────────────────────────────

describe('SignInPage — reduced motion ON', () => {
  it('renders without crashing', async () => {
    await render(<SignInPage />);
  });

  it('does NOT call withRepeat — the LoopingHeartbeat background stays static', async () => {
    await render(<SignInPage />);
    expect(mocks.withRepeat).not.toHaveBeenCalled();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// SignUpPage
// ─────────────────────────────────────────────────────────────────────────────

describe('SignUpPage — reduced motion ON', () => {
  it('renders without crashing', async () => {
    await render(<SignUpPage />);
  });

  it('does NOT call withRepeat — the LoopingHeartbeat background stays static', async () => {
    await render(<SignUpPage />);
    expect(mocks.withRepeat).not.toHaveBeenCalled();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// ForgotPasswordPage
// ─────────────────────────────────────────────────────────────────────────────

describe('ForgotPasswordPage — reduced motion ON', () => {
  it('renders without crashing', async () => {
    await render(<ForgotPasswordPage />);
  });

  it('does NOT call withRepeat — the LoopingHeartbeat background stays static', async () => {
    await render(<ForgotPasswordPage />);
    expect(mocks.withRepeat).not.toHaveBeenCalled();
  });
});
