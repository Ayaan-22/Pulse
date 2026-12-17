import { type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { useLayout } from './useLayout';

interface MainAreaProps {
  header?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

/**
 * Main content area component with header, content, and footer sections
 * Provides the primary content space in the layout
 */
export default function MainArea({ 
  header, 
  children, 
  footer, 
  className = '' 
}: MainAreaProps) {

  return (
    <motion.div
      className={`h-full flex flex-col bg-background ${className}`}
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
    >
      {/* Header */}
      {header && (
        <motion.div
          className="shrink-0 border-b border-border bg-surface"
          initial={{ y: -10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.3, delay: 0.1 }}
        >
          {header}
        </motion.div>
      )}

      {/* Content */}
      <motion.div
        className="flex-1 overflow-hidden relative"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4, delay: 0.2 }}
      >
        {children}
      </motion.div>

      {/* Footer */}
      {footer && (
        <motion.div
          className="shrink-0 border-t border-border bg-surface"
          initial={{ y: 10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.3, delay: 0.1 }}
        >
          {footer}
        </motion.div>
      )}
    </motion.div>
  );
}

/**
 * Main area header component with consistent styling
 */
interface MainHeaderProps {
  title?: string;
  subtitle?: string;
  avatar?: ReactNode;
  actions?: ReactNode;
  backButton?: ReactNode;
  className?: string;
}

export function MainHeader({ 
  title, 
  subtitle, 
  avatar, 
  actions, 
  backButton,
  className = '' 
}: MainHeaderProps) {
  const { breakpoint } = useLayout();

  return (
    <div className={`h-16 flex items-center px-4 gap-3 ${className}`}>
      {/* Back button for mobile */}
      {backButton && (breakpoint === 'mobile' || breakpoint === 'tablet') && (
        <div className="shrink-0">
          {backButton}
        </div>
      )}

      {/* Avatar */}
      {avatar && (
        <div className="shrink-0">
          {avatar}
        </div>
      )}

      {/* Title and subtitle */}
      {(title || subtitle) && (
        <div className="flex-1 min-w-0">
          {title && (
            <h3 className="text-body-large font-semibold text-text-primary truncate">
              {title}
            </h3>
          )}
          {subtitle && (
            <p className="text-caption text-text-secondary truncate">
              {subtitle}
            </p>
          )}
        </div>
      )}

      {/* Actions */}
      {actions && (
        <div className="flex items-center gap-2 shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}

/**
 * Main content area with proper scrolling and background
 */
interface MainContentProps {
  children: ReactNode;
  className?: string;
  withBackground?: boolean;
}

export function MainContent({ 
  children, 
  className = '', 
  withBackground = false 
}: MainContentProps) {
  return (
    <div 
      className={`
        flex-1 overflow-y-auto scrollbar-thin relative
        ${withBackground ? 'wa-doodle-bg' : ''}
        ${className}
      `}
    >
      {children}
    </div>
  );
}

/**
 * Main area footer component (typically for input areas)
 */
interface MainFooterProps {
  children: ReactNode;
  className?: string;
}

export function MainFooter({ children, className = '' }: MainFooterProps) {
  return (
    <div className={`shrink-0 ${className}`}>
      {children}
    </div>
  );
}

/**
 * Empty state component for when no content is selected
 */
interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  subtitle?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ 
  icon, 
  title, 
  subtitle, 
  action, 
  className = '' 
}: EmptyStateProps) {
  return (
    <motion.div
      className={`flex-1 flex flex-col items-center justify-center text-center p-8 ${className}`}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      {icon && (
        <motion.div
          className="mb-6 text-text-tertiary"
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.3, delay: 0.1 }}
        >
          {icon}
        </motion.div>
      )}
      
      <motion.h3
        className="text-title font-medium text-text-primary mb-2"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3, delay: 0.2 }}
      >
        {title}
      </motion.h3>
      
      {subtitle && (
        <motion.p
          className="text-body text-text-secondary mb-6 max-w-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3, delay: 0.3 }}
        >
          {subtitle}
        </motion.p>
      )}
      
      {action && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.4 }}
        >
          {action}
        </motion.div>
      )}
    </motion.div>
  );
}