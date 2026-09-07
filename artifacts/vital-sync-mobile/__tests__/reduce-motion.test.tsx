/**
 * Reduce-Motion regression tests
 *
 * Verifies that AnimatedSplash and LoopingHeartbeat behave correctly when
 * the user has "Reduce Motion" enabled at the OS level.
 *
 * Key setup notes:
 *  - All reanimated mock functions are stored on global.__rnaMocks so they are
 *    shared across every module instance (the worklets/reanimated babel plugin
 *    in babel-preset-expo is disabled in test env via babel.config.js to keep
 *    normal module resolution, but using global ensures safety if any subpath
 *    import slips through).
 *  - React 19 concurrent mode defers component renders: every render() call
 *    must be awaited so hooks run before assertions.
 *  - withTiming fires its callback synchronously (see mock) so the full
 *    animation chain resolves in the same tick as the render.
 */

import React from 'react';
import { render } from '@testing-library/react-native';

// ─── Typed access to the global mock singleton ────────────────────────────────

interface RnaMocks {
  useReducedMotion: jest.Mock;
  useSharedValue:   jest.Mock;
  withTiming:       jest.Mock;
  withRepeat:       jest.Mock;
  withDelay:        jest.Mock;
  runOnJS:          jest.Mock;
  cancelAnimation:  jest.Mock;
  useAnimatedProps: jest.Mock;
  useAnimatedStyle: jest.Mock;
}

// Cast once at module scope — the mocks are available after any import of
// react-native-reanimated (which happens via AnimatedSplash/LoopingHeartbeat).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mocks: RnaMocks = (global as any).__rnaMocks;

// ─── Components under test ────────────────────────────────────────────────────

import { AnimatedSplash } from '../components/AnimatedSplash';
import { LoopingHeartbeat } from '../components/LoopingHeartbeat';

// ─── Constants ────────────────────────────────────────────────────────────────

const PATH_LENGTH = 550; // must match the constant in both components

// ─── Lifecycle ────────────────────────────────────────────────────────────────

beforeEach(() => {
  jest.clearAllMocks();
  mocks.useReducedMotion.mockReturnValue(false);

  // Restore implementations that clearAllMocks may have reset.
  mocks.withTiming.mockImplementation(
    (toValue: number, _cfg?: unknown, callback?: (finished: boolean) => void) => {
      if (typeof callback === 'function') callback(true);
      return toValue;
    },
  );
  mocks.withDelay.mockImplementation((_delay: number, anim: unknown) => anim);
  mocks.withRepeat.mockImplementation((anim: unknown) => anim);
  mocks.useSharedValue.mockImplementation((initial: number) => ({ value: initial }));
  mocks.runOnJS.mockImplementation(
    <T extends (...args: unknown[]) => unknown>(fn: T): T => fn,
  );
  mocks.useAnimatedProps.mockImplementation((w: () => unknown) => {
    try { return w(); } catch { return {}; }
  });
  mocks.useAnimatedStyle.mockImplementation((w: () => unknown) => {
    try { return w(); } catch { return {}; }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// AnimatedSplash
// ─────────────────────────────────────────────────────────────────────────────

describe('AnimatedSplash — reduced motion OFF (full animation path)', () => {
  it('initialises dashOffset shared value at PATH_LENGTH (550)', async () => {
    await render(<AnimatedSplash onComplete={jest.fn()} />);

    const call = mocks.useSharedValue.mock.calls.find(([init]) => init === PATH_LENGTH);
    expect(call).toBeDefined();
  });

  it('calls onComplete exactly once via the animation chain', async () => {
    jest.useFakeTimers();
    const onComplete = jest.fn();
    await render(<AnimatedSplash onComplete={onComplete} />);
    jest.runAllTimers();
    jest.useRealTimers();
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('fires the haptic delay at 540 ms', async () => {
    await render(<AnimatedSplash onComplete={jest.fn()} />);
    const delay540 = mocks.withDelay.mock.calls.find(([delay]) => delay === 540);
    expect(delay540).toBeDefined();
  });

  it('drives the ECG stroke via a 1000 ms withTiming call', async () => {
    await render(<AnimatedSplash onComplete={jest.fn()} />);
    const strokeCall = mocks.withTiming.mock.calls.find(
      ([, cfg]) => (cfg as { duration?: number })?.duration === 1000,
    );
    expect(strokeCall).toBeDefined();
  });
});

describe('AnimatedSplash — reduced motion ON', () => {
  beforeEach(() => mocks.useReducedMotion.mockReturnValue(true));

  it('sets dashOffset to 0 immediately — the ECG line is visible without animating', async () => {
    await render(<AnimatedSplash onComplete={jest.fn()} />);

    // dashOffset is initialised at PATH_LENGTH; the effect sets it directly to 0.
    const dashOffsetSv = mocks.useSharedValue.mock.results.find(
      (r) => (r as { value: { value: number } }).value.value === PATH_LENGTH
           || (r as { value: { value: number } }).value.value === 0,
    ) as { value: { value: number } } | undefined;

    expect(dashOffsetSv).toBeDefined();
    expect(dashOffsetSv!.value.value).toBe(0);
  });

  it('skips the stroke-draw animation — no 1000 ms withTiming call is made', async () => {
    await render(<AnimatedSplash onComplete={jest.fn()} />);

    const strokeCall = mocks.withTiming.mock.calls.find(
      ([, cfg]) => (cfg as { duration?: number })?.duration === 1000,
    );
    expect(strokeCall).toBeUndefined();
  });

  it('calls onComplete exactly once — splash completes without the stroke animation', async () => {
    jest.useFakeTimers();
    const onComplete = jest.fn();
    await render(<AnimatedSplash onComplete={onComplete} />);
    jest.runAllTimers();
    jest.useRealTimers();
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('does NOT fire the haptic delay — withDelay(540, …) is absent', async () => {
    await render(<AnimatedSplash onComplete={jest.fn()} />);
    const delay540 = mocks.withDelay.mock.calls.find(([delay]) => delay === 540);
    expect(delay540).toBeUndefined();
  });
});

describe('AnimatedSplash — rapid Reduce Motion toggles', () => {
  it('completes once after off → on → off → on → off during the splash', async () => {
    type ControlledAnimation = {
      kind: 'timing' | 'delay';
      callback?: (finished: boolean) => void;
      animation?: ControlledAnimation;
    };
    type ControlledSharedValue = {
      value: number | ControlledAnimation;
    };
    const timingCallbacks: Array<
      ((finished: boolean) => void) | undefined
    > = [];

    // Keep animations pending so each toggle can exercise cancellation rather
    // than letting the synchronous default mock finish the splash immediately.
    mocks.withTiming.mockImplementation(
      (
        toValue: number,
        _config: unknown,
        callback?: (finished: boolean) => void,
      ): ControlledAnimation => {
        timingCallbacks.push(callback);
        return { kind: 'timing', callback, animation: undefined };
      },
    );
    mocks.withDelay.mockImplementation(
      (_delay: number, animation: ControlledAnimation): ControlledAnimation => ({
        kind: 'delay',
        animation,
      }),
    );
    mocks.useSharedValue.mockImplementation(
      (initial: number): ControlledSharedValue => ({ value: initial }),
    );

    // Reanimated invokes canceled animation callbacks with finished=false.
    // Modeling that here catches stale callbacks that could otherwise continue
    // an interrupted chain while the reduced-motion chain is starting.
    mocks.cancelAnimation.mockImplementation((sharedValue: ControlledSharedValue) => {
      let animation = sharedValue.value;
      if (typeof animation === 'object' && animation.kind === 'delay') {
        animation = animation.animation!;
      }
      if (typeof animation === 'object' && animation.callback) {
        animation.callback(false);
      }
    });

    const onComplete = jest.fn();
    const splash = await render(
      <AnimatedSplash onComplete={onComplete} minDisplayMs={0} />,
    );

    mocks.useReducedMotion.mockReturnValue(true);
    await splash.rerender(
      <AnimatedSplash onComplete={onComplete} minDisplayMs={0} />,
    );
    mocks.useReducedMotion.mockReturnValue(false);
    await splash.rerender(
      <AnimatedSplash onComplete={onComplete} minDisplayMs={0} />,
    );
    mocks.useReducedMotion.mockReturnValue(true);
    await splash.rerender(
      <AnimatedSplash onComplete={onComplete} minDisplayMs={0} />,
    );
    mocks.useReducedMotion.mockReturnValue(false);
    await splash.rerender(
      <AnimatedSplash onComplete={onComplete} minDisplayMs={0} />,
    );

    // Only the two Reduce Motion ON transitions cancel the five shared values.
    // The OFF transitions are no-ops after the first animation has started.
    expect(mocks.cancelAnimation).toHaveBeenCalledTimes(10);
    expect(onComplete).not.toHaveBeenCalled();

    // Release the latest reduced-motion sequence. The canceled sequence was
    // already sent finished=false above and must not be able to complete.
    const releaseLatest = () => {
      const callback = timingCallbacks[timingCallbacks.length - 1];
      expect(callback).toEqual(expect.any(Function));
      callback!(true);
    };
    releaseLatest();
    releaseLatest();
    releaseLatest();

    expect(onComplete).toHaveBeenCalledTimes(1);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// LoopingHeartbeat
// ─────────────────────────────────────────────────────────────────────────────

describe('LoopingHeartbeat — reduced motion OFF (full animation path)', () => {
  it('starts the infinite sweep — withRepeat is called once', async () => {
    await render(<LoopingHeartbeat width={320} />);
    expect(mocks.withRepeat).toHaveBeenCalledTimes(1);
  });

  it('drives the sweep with a withTiming call targeting 0', async () => {
    await render(<LoopingHeartbeat width={320} />);
    const sweepCall = mocks.withTiming.mock.calls.find(([toValue]) => toValue === 0);
    expect(sweepCall).toBeDefined();
  });

  it('initialises dashOffset at PATH_LENGTH so the line is hidden before the first sweep', async () => {
    await render(<LoopingHeartbeat width={320} />);
    expect(mocks.useSharedValue.mock.calls[0]?.[0]).toBe(PATH_LENGTH);
  });
});

describe('LoopingHeartbeat — reduced motion ON', () => {
  beforeEach(() => mocks.useReducedMotion.mockReturnValue(true));

  it('does NOT call withRepeat — no sweep animation starts', async () => {
    await render(<LoopingHeartbeat width={320} />);
    expect(mocks.withRepeat).not.toHaveBeenCalled();
  });

  it('does NOT call withTiming — the component renders fully static', async () => {
    await render(<LoopingHeartbeat width={320} />);
    expect(mocks.withTiming).not.toHaveBeenCalled();
  });

  it('initialises dashOffset at 0 — the full ECG line is shown immediately', async () => {
    await render(<LoopingHeartbeat width={320} />);
    expect(mocks.useSharedValue.mock.calls[0]?.[0]).toBe(0);
  });

  it('dashOffset remains 0 after the effect runs — no animation was queued', async () => {
    await render(<LoopingHeartbeat width={320} />);
    const sv = mocks.useSharedValue.mock.results[0]?.value as { value: number };
    expect(sv.value).toBe(0);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// LoopingHeartbeat — auth-screen prop values, reduced motion ON (component unit)
//
// Locks in the static behaviour when the component is rendered with the exact
// props the auth screens use (opacity=0.40, trackOpacity=0.10, full viewport
// width).  Screen-level integration tests live in
// auth-screens-reduce-motion.test.tsx and render the actual route components.
// ─────────────────────────────────────────────────────────────────────────────

describe('LoopingHeartbeat with auth-screen props — reduced motion ON', () => {
  beforeEach(() => mocks.useReducedMotion.mockReturnValue(true));

  it('withRepeat is NOT called — no sweep animation starts', async () => {
    // auth screens render <LoopingHeartbeat width={SCREEN_W} opacity={0.40} trackOpacity={0.10} />
    await render(<LoopingHeartbeat width={390} opacity={0.40} trackOpacity={0.10} />);
    expect(mocks.withRepeat).not.toHaveBeenCalled();
  });

  it('withTiming is NOT called — the component is fully static', async () => {
    await render(<LoopingHeartbeat width={390} opacity={0.40} trackOpacity={0.10} />);
    expect(mocks.withTiming).not.toHaveBeenCalled();
  });

  it('dashOffset shared value is initialised at 0 — the full ECG line is visible immediately', async () => {
    await render(<LoopingHeartbeat width={390} opacity={0.40} trackOpacity={0.10} />);
    expect(mocks.useSharedValue.mock.calls[0]?.[0]).toBe(0);
  });
});
