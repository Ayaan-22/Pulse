import { beforeAll, afterEach } from 'vitest';

// Setup global test environment
beforeAll(() => {
  // Mock CSS custom properties support
  Object.defineProperty(window, 'getComputedStyle', {
    value: () => ({
      getPropertyValue: (prop: string) => {
        // Return mock values for CSS custom properties
        const mockValues: Record<string, string> = {
          '--color-primary-500': '#5865f2',
          '--color-background': '#ffffff',
          '--color-surface': '#f8f9fa',
          '--color-text-primary': '#1a1a1a',
          '--color-border': '#dee2e6',
        };
        return mockValues[prop] || '';
      },
    }),
  });

  // Mock ResizeObserver
  global.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };

  // Mock IntersectionObserver
  global.IntersectionObserver = class IntersectionObserver {
    root = null;
    rootMargin = '';
    thresholds = [];
    
    constructor() {}
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() { return []; }
  };
});

afterEach(() => {
  // Clean up after each test
  document.documentElement.className = '';
  document.documentElement.removeAttribute('style');
});