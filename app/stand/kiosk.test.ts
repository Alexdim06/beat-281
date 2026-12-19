import { afterEach, describe, expect, it, vi } from 'vitest';
import { installKiosk, isBoardView } from './kiosk';
import { addScore, topToday } from './leaderboard';

const key = (code: string, extra: KeyboardEventInit = { shiftKey: true, altKey: true }) =>
  window.dispatchEvent(new KeyboardEvent('keydown', { code, cancelable: true, ...extra }));

let off: (() => void) | undefined;
afterEach(() => { off?.(); vi.useRealTimers(); vi.restoreAllMocks(); localStorage.clear(); location.hash = ''; });

describe('kiosk', () => {
  it('isBoardView follows the hash', () => {
    expect(isBoardView()).toBe(false);
    location.hash = '#board';
    expect(isBoardView()).toBe(true);
  });

  it('Shift+Alt+R calls operator reset; plain R does not', () => {
    const reset = vi.fn();
    off = installKiosk({ onOperatorReset: reset });
    key('KeyR', {});
    key('KeyR');
    expect(reset).toHaveBeenCalledTimes(1);
  });

  it('Shift+Alt+C clears only when pressed twice within 3 s', () => {
    vi.useFakeTimers();
    off = installKiosk({ onOperatorReset: () => {} });
    addScore({ callsign: 'A', total: 1, medianReactionMs: 1, at: Date.now() });
    key('KeyC');
    vi.advanceTimersByTime(3500);
    key('KeyC');
    expect(topToday(5)).toHaveLength(1);
    key('KeyC');
    expect(topToday(5)).toHaveLength(0);
  });

  it('Shift+Alt+B opens the board window', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    off = installKiosk({ onOperatorReset: () => {} });
    key('KeyB');
    expect(open).toHaveBeenCalledWith('#board', 'skyline-board');
  });

  it('blocks context menu and ctrl+wheel zoom', () => {
    off = installKiosk({ onOperatorReset: () => {} });
    const cm = new MouseEvent('contextmenu', { cancelable: true });
    window.dispatchEvent(cm);
    expect(cm.defaultPrevented).toBe(true);
    const wh = new WheelEvent('wheel', { ctrlKey: true, cancelable: true });
    window.dispatchEvent(wh);
    expect(wh.defaultPrevented).toBe(true);
  });
});
