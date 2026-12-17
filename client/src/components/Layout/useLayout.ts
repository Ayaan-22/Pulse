import { useEffect, useState } from 'react';
export type LayoutBreakpoint = 'mobile' | 'tablet' | 'laptop' | 'desktop';

/**
 * Hook to detect current breakpoint based on window size
 */
export function useBreakpoint(): LayoutBreakpoint {
  const [breakpoint, setBreakpoint] = useState<LayoutBreakpoint>('desktop');

  useEffect(() => {
    const updateBreakpoint = () => {
      const width = window.innerWidth;
      if (width < 480) {
        setBreakpoint('mobile');
      } else if (width < 768) {
        setBreakpoint('tablet');
      } else if (width < 1200) {
        setBreakpoint('laptop');
      } else {
        setBreakpoint('desktop');
      }
    };

    updateBreakpoint();
    window.addEventListener('resize', updateBreakpoint);
    return () => window.removeEventListener('resize', updateBreakpoint);
  }, []);

  return breakpoint;
}

/**
 * Layout context for managing responsive behavior
 */
export interface LayoutContextValue {
  breakpoint: LayoutBreakpoint;
  showSidebar: boolean;
  showDetails: boolean;
  toggleSidebar: () => void;
  toggleDetails: () => void;
  setSidebar: (show: boolean) => void;
  setDetails: (show: boolean) => void;
}

import { createContext, useContext } from 'react';

export const LayoutContext = createContext<LayoutContextValue | null>(null);

export function useLayout() {
  const context = useContext(LayoutContext);
  if (!context) {
    throw new Error('useLayout must be used within a LayoutProvider');
  }
  return context;
}

