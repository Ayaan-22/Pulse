import { type ReactNode } from 'react';
import { motion } from 'framer-motion';

interface SidebarProps {
  header?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

/**
 * Sidebar component with header, content, and footer sections
 * Adapts to different breakpoints and provides smooth animations
 */
export default function Sidebar({ 
  header, 
  children, 
  footer, 
  className = '' 
}: SidebarProps) {

  return (
    <motion.div
      className={`h-full flex flex-col bg-surface border-r border-border ${className}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
    >
      {/* Header */}
      {header && (
        <motion.div
          className="shrink-0 border-b border-border"
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.3, delay: 0.1 }}
        >
          {header}
        </motion.div>
      )}

      {/* Content */}
      <motion.div
        className="flex-1 overflow-hidden"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3, delay: 0.2 }}
      >
        {children}
      </motion.div>

      {/* Footer */}
      {footer && (
        <motion.div
          className="shrink-0 border-t border-border"
          initial={{ y: 20, opacity: 0 }}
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
 * Sidebar header component with consistent styling
 */
interface SidebarHeaderProps {
  title: string;
  actions?: ReactNode;
  subtitle?: string;
  className?: string;
}

export function SidebarHeader({ 
  title, 
  actions, 
  subtitle, 
  className = '' 
}: SidebarHeaderProps) {
  return (
    <div className={`p-4 ${className}`}>
      <div className="flex items-center justify-between mb-2">
        <div className="flex-1 min-w-0">
          <h2 className="text-title font-semibold text-text-primary truncate">
            {title}
          </h2>
          {subtitle && (
            <p className="text-caption text-text-secondary mt-1">
              {subtitle}
            </p>
          )}
        </div>
        {actions && (
          <div className="flex items-center gap-1 ml-3">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Sidebar content area with proper scrolling
 */
interface SidebarContentProps {
  children: ReactNode;
  className?: string;
}

export function SidebarContent({ children, className = '' }: SidebarContentProps) {
  return (
    <div className={`flex-1 overflow-y-auto scrollbar-thin ${className}`}>
      {children}
    </div>
  );
}

/**
 * Sidebar footer component
 */
interface SidebarFooterProps {
  children: ReactNode;
  className?: string;
}

export function SidebarFooter({ children, className = '' }: SidebarFooterProps) {
  return (
    <div className={`p-4 ${className}`}>
      {children}
    </div>
  );
}