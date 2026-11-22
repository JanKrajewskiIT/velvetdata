import { createEffect, createSignal, getOwner, onSettled } from 'solid-js';

import { mergeTradingPoints } from '../charts/tradingData';
import type { TradingFeedStatus, TradingViewChartPoint } from '../charts/tradingTypes';
import type { TradingViewFeed, TradingViewFeedContext, TradingViewFeedOptions } from './tradingFeedTypes';
import { DEFAULT_TRADING_MAX_POINTS, DEFAULT_TRADING_STALE_AFTER_MS } from './tradingFeedTypes';

export interface TradingFeedRun {
  readonly context: TradingViewFeedContext;
  readonly signal: AbortSignal;
  readonly receive: (points: readonly TradingViewChartPoint[]) => boolean;
  readonly ready: () => void;
  readonly fail: (cause: unknown) => void;
  readonly reconnecting: () => void;
}

export const createTradingFeed = (
  options: TradingViewFeedOptions,
  start: (run: TradingFeedRun) => () => void,
): TradingViewFeed => {
  if (!getOwner()) throw new Error('Trading feeds require a Solid owner.');
  const maxPoints = options.maxPoints ?? DEFAULT_TRADING_MAX_POINTS;
  if (!Number.isSafeInteger(maxPoints) || maxPoints <= 0) throw new RangeError('maxPoints must be a positive integer.');
  const [data, setData] = createSignal<readonly TradingViewChartPoint[]>([]);
  const [status, setStatus] = createSignal<TradingFeedStatus>('idle');
  const [error, setError] = createSignal<Error>();
  const [revision, setRevision] = createSignal(0);
  const [lastUpdated, setLastUpdated] = createSignal<number>();
  const [stale, setStale] = createSignal(false);
  const staleAfterMs = options.staleAfterMs ?? DEFAULT_TRADING_STALE_AFTER_MS;
  if (!Number.isFinite(staleAfterMs) || staleAfterMs <= 0 || staleAfterMs > 2_147_483_647)
    throw new RangeError('staleAfterMs must be within the positive browser timer range.');
  const [mounted, setMounted] = createSignal(false);
  onSettled(() => {
    setMounted(true);
  });
  createEffect(lastUpdated, (at) => {
    if (at === undefined) return;
    const timer = setTimeout(() => setStale(true), Math.max(0, at + staleAfterMs - Date.now()));
    return () => clearTimeout(timer);
  });
  createEffect(
    () => {
      if (!mounted()) return;
      const context = options.context();
      return [context.symbol, context.interval, options.enabled?.() ?? true, revision()] as const;
    },
    (input) => {
      if (!input) return;
      const [symbol, interval, enabled] = input;
      const context = { symbol, interval };
      const controller = new AbortController();
      let stop: (() => void) | undefined;
      let current: readonly TradingViewChartPoint[] = [];
      setData(current);
      setError(undefined);
      setLastUpdated(undefined);
      setStale(false);
      setStatus(enabled ? 'pending' : 'idle');

      const fail = (cause: unknown) => {
        if (controller.signal.aborted) return;
        setError(cause instanceof Error ? cause : new Error('Trading feed failed.', { cause }));
        setStatus('error');
      };
      const ready = () => {
        if (controller.signal.aborted) return;
        setError(undefined);
        setStatus('live');
      };
      const receive = (points: readonly TradingViewChartPoint[]) => {
        if (controller.signal.aborted) return false;
        try {
          current = mergeTradingPoints(current, points, maxPoints);
        } catch (cause) {
          fail(cause);
          return false;
        }
        setData(current);
        setLastUpdated(Date.now());
        setStale(false);
        ready();
        return true;
      };
      try {
        if (!symbol || !interval) throw new Error('Trading feed symbol and interval must be nonempty.');
        current = mergeTradingPoints([], options.initialData?.(context) ?? [], maxPoints);
        setData(current);
        setStale(current.length > 0);
        if (enabled)
          stop = start({
            context,
            signal: controller.signal,
            receive,
            ready,
            fail,
            reconnecting: () => {
              if (!controller.signal.aborted) setStatus('reconnecting');
            },
          });
      } catch (cause) {
        fail(cause);
      }
      return () => {
        controller.abort();
        stop?.();
      };
    },
  );
  return { data, status, error, lastUpdated, stale, restart: () => setRevision((value) => value + 1) };
};
