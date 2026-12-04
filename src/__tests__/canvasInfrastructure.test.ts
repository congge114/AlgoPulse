import { afterEach, describe, expect, it, vi } from 'vitest';
import { HiDPICanvas, snapPixel } from '../renderer/canvas/HiDPICanvas';
import { RenderLoop } from '../renderer/canvas/RenderLoop';

afterEach(() => vi.unstubAllGlobals());

describe('HiDPI canvas', () => {
  it('rounds fractional backing sizes and re-subscribes after the pixel ratio changes', () => {
    const callbacks = new Map<string, EventListener>();
    const transforms = vi.fn();
    const onResize = vi.fn();
    const disconnect = vi.fn();
    let resize: ResizeObserverCallback | undefined;
    let bounds = { width: 101.2, height: 80.8 };

    const browser = {
      devicePixelRatio: 1.25,
      matchMedia: vi.fn((query: string) => ({
        addEventListener: (_event: string, listener: EventListener) => callbacks.set(query, listener),
        removeEventListener: () => callbacks.delete(query),
      })),
    };
    vi.stubGlobal('window', browser);
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: ResizeObserverCallback) { resize = callback; }
      observe = vi.fn();
      disconnect = disconnect;
    });
    const element = {
      width: 0, height: 0,
      getContext: () => ({ setTransform: transforms }),
      getBoundingClientRect: () => bounds,
    };
    const surface = new HiDPICanvas(element as unknown as HTMLCanvasElement, onResize);

    expect([element.width, element.height]).toEqual([127, 101]);
    expect(transforms).toHaveBeenLastCalledWith(1.25, 0, 0, 1.25, 0, 0);
    browser.devicePixelRatio = 1.5;
    callbacks.get('(resolution: 1.25dppx)')?.(new Event('change'));
    expect([...callbacks.keys()]).toEqual(['(resolution: 1.5dppx)']);
    expect([element.width, element.height]).toEqual([152, 121]);

    bounds = { width: 140.4, height: 100.4 };
    resize?.([], {} as ResizeObserver);
    expect([element.width, element.height]).toEqual([211, 151]);
    expect(transforms).toHaveBeenLastCalledWith(1.5, 0, 0, 1.5, 0, 0);
    expect(onResize).toHaveBeenCalledTimes(3);
    expect(snapPixel(18, 1.5) * 1.5 % 1).toBe(0.5);
    surface.dispose();
    expect(disconnect).toHaveBeenCalledOnce();
    expect(callbacks.size).toBe(0);
  });
});

describe('RenderLoop', () => {
  it('coalesces dirty requests and stops scheduling as soon as animation completes', () => {
    let nextId = 0;
    const pending = new Map<number, FrameRequestCallback>();
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      pending.set(++nextId, callback);
      return nextId;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => pending.delete(id));
    function advance(now: number): void {
      const callbacks = [...pending.values()];
      pending.clear();
      callbacks.forEach((callback) => callback(now));
    }

    const render = vi.fn().mockReturnValueOnce(true).mockReturnValue(false);
    const loop = new RenderLoop(render);
    expect(pending.size).toBe(0);
    loop.markDirty();
    loop.markDirty();
    expect(pending.size).toBe(1);
    advance(16);
    expect(pending.size).toBe(1);
    advance(32);
    expect(pending.size).toBe(0);
    expect(render.mock.calls).toEqual([[16], [32]]);

    loop.markDirty();
    expect(pending.size).toBe(1);
    loop.dispose();
    loop.markDirty();
    expect(pending.size).toBe(0);
  });
});
