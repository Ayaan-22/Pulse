import { useBreakpoint, LayoutContext, type LayoutBreakpoint, type LayoutContextValue } from './useLayout';
import { type ReactNode, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';


interface ResponsiveLayoutProps {
  sidebar: ReactNode;
  main: ReactNode;
  details?: ReactNode;
  showSidebar?: boolean;
  showDetails?: boolean;
  onSidebarToggle?: (show: boolean) => void;
  onDetailsToggle?: (show: boolean) => void;
  className?: string;
}

/**
 * Responsive layout component that adapts to different screen sizes
 * - Desktop (1200px+): Three-panel layout (sidebar, main, details)
 * - Laptop (768px-1199px): Two-panel layout (sidebar, main)
 * - Tablet (480px-767px): Single panel with slide-over navigation
 * - Mobile (below 480px): Full-screen single panel
 */
export default function ResponsiveLayout({
  sidebar,
  main,
  details,
  showSidebar = true,
  showDetails = true,
  onSidebarToggle,
  className = '',
}: Omit<ResponsiveLayoutProps, 'onDetailsToggle'>) {
  const breakpoint = useBreakpoint();

  // Auto-hide sidebar on mobile/tablet when not explicitly shown
  useEffect(() => {
    if ((breakpoint === 'mobile' || breakpoint === 'tablet') && showSidebar) {
      // Auto-hide sidebar after navigation on small screens
      const timer = setTimeout(() => {
        onSidebarToggle?.(false);
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [breakpoint, showSidebar, onSidebarToggle]);

  // Layout configurations for different breakpoints
  const getLayoutConfig = () => {
    switch (breakpoint) {
      case 'desktop':
        return {
          sidebarWidth: '320px',
          detailsWidth: '280px',
          showDetailsPanel: showDetails && details,
          sidebarMode: 'fixed' as const,
          gridTemplate: showDetails && details 
            ? '320px 1fr 280px' 
            : '320px 1fr',
        };
      case 'laptop':
        return {
          sidebarWidth: '280px',
          detailsWidth: '0px',
          showDetailsPanel: false,
          sidebarMode: 'fixed' as const,
          gridTemplate: '280px 1fr',
        };
      case 'tablet':
        return {
          sidebarWidth: '320px',
          detailsWidth: '0px',
          showDetailsPanel: false,
          sidebarMode: 'overlay' as const,
          gridTemplate: '1fr',
        };
      case 'mobile':
        return {
          sidebarWidth: '100%',
          detailsWidth: '0px',
          showDetailsPanel: false,
          sidebarMode: 'overlay' as const,
          gridTemplate: '1fr',
        };
    }
  };

  const config = getLayoutConfig();

  // Animation variants for smooth transitions
  const sidebarVariants = {
    hidden: {
      x: config.sidebarMode === 'overlay' ? '-100%' : '0%',
      opacity: config.sidebarMode === 'overlay' ? 0 : 1,
    },
    visible: {
      x: '0%',
      opacity: 1,
    },
  };

  const detailsVariants = {
    hidden: {
      x: '100%',
      opacity: 0,
    },
    visible: {
      x: '0%',
      opacity: 1,
    },
  };

  const overlayVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1 },
  };

  return (
    <div 
      className={`relative h-screen overflow-hidden bg-background transition-all duration-slow ${className}`}
      data-breakpoint={breakpoint}
    >
      {/* Desktop/Laptop Grid Layout */}
      {(breakpoint === 'desktop' || breakpoint === 'laptop') && (
        <div 
          className="h-full grid transition-all duration-slow"
          style={{ gridTemplateColumns: config.gridTemplate }}
        >
          {/* Sidebar */}
          <motion.div
            initial={false}
            animate={showSidebar ? 'visible' : 'hidden'}
            variants={sidebarVariants}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
            className="h-full bg-surface border-r border-border overflow-hidden"
          >
            {sidebar}
          </motion.div>

          {/* Main Content */}
          <div className="h-full bg-background overflow-hidden">
            {main}
          </div>

          {/* Details Panel (Desktop only) */}
          {config.showDetailsPanel && (
            <motion.div
              initial={false}
              animate={showDetails ? 'visible' : 'hidden'}
              variants={detailsVariants}
              transition={{ duration: 0.3, ease: 'easeInOut' }}
              className="h-full bg-surface border-l border-border overflow-hidden"
            >
              {details}
            </motion.div>
          )}
        </div>
      )}

      {/* Mobile/Tablet Layout */}
      {(breakpoint === 'mobile' || breakpoint === 'tablet') && (
        <div className="h-full flex flex-col">
          {/* Main Content */}
          <div className="flex-1 bg-background overflow-hidden">
            {main}
          </div>

          {/* Overlay for sidebar */}
          <AnimatePresence>
            {showSidebar && (
              <>
                {/* Backdrop */}
                <motion.div
                  initial="hidden"
                  animate="visible"
                  exit="hidden"
                  variants={overlayVariants}
                  transition={{ duration: 0.2 }}
                  className="fixed inset-0 bg-black/50 z-40"
                  onClick={() => onSidebarToggle?.(false)}
                />

                {/* Sidebar */}
                <motion.div
                  initial="hidden"
                  animate="visible"
                  exit="hidden"
                  variants={sidebarVariants}
                  transition={{ duration: 0.3, ease: 'easeInOut' }}
                  className="fixed top-0 left-0 h-full bg-surface border-r border-border z-50 shadow-elevation-4"
                  style={{ width: config.sidebarWidth }}
                >
                  {sidebar}
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Breakpoint indicator for development (remove in production) */}
      {import.meta.env.DEV && (
        <div className="fixed top-2 right-2 bg-primary text-white px-2 py-1 rounded text-xs font-mono z-50">
          {breakpoint} ({window.innerWidth}px)
        </div>
      )}
    </div>
  );
}

interface LayoutProviderProps {
  children: ReactNode;
}

export function LayoutProvider({ children }: LayoutProviderProps) {
  const breakpoint = useBreakpoint();
  const [visibility, setVisibility] = useState<{ breakpoint: LayoutBreakpoint; sidebar?: boolean; details?: boolean }>({ breakpoint });
  const current = visibility.breakpoint === breakpoint ? visibility : { breakpoint };
  const showSidebar = current.sidebar ?? (breakpoint === 'desktop' || breakpoint === 'laptop');
  const showDetails = current.details ?? (breakpoint === 'desktop');
  const setSidebar = (show: boolean) => setVisibility({ ...current, sidebar: show });
  const setDetails = (show: boolean) => setVisibility({ ...current, details: show });
  const toggleSidebar = () => setSidebar(!showSidebar);
  const toggleDetails = () => setDetails(!showDetails);

  const value: LayoutContextValue = {
    breakpoint,
    showSidebar,
    showDetails,
    toggleSidebar,
    toggleDetails,
    setSidebar,
    setDetails,
  };

  return (
    <LayoutContext.Provider value={value}>
      {children}
    </LayoutContext.Provider>
  );
}