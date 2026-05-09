/** ResizeObserver é usado por vários layouts; jsdom pode não expor globalmente. */
class ResizeObserverPolyfill {
  callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
  }
  observe() {}
  unobserve() {}
  disconnect() {}
}

globalThis.ResizeObserver = ResizeObserverPolyfill as unknown as typeof ResizeObserver;
