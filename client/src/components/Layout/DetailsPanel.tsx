import { type ReactNode, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ChevronDown } from 'lucide-react';

interface DetailsPanelProps {
  header?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  onClose?: () => void;
  className?: string;
}

/**
 * Details panel component for additional information and settings
 * Only visible on desktop breakpoint, can be toggled on/off
 */
export default function DetailsPanel({ 
  header, 
  children, 
  footer, 
  className = '' 
}: Omit<DetailsPanelProps, 'onClose'>) {

  return (
    <motion.div
      className={`h-full flex flex-col bg-surface border-l border-border ${className}`}
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
    >
      {/* Header */}
      {header && (
        <motion.div
          className="shrink-0 border-b border-border"
          initial={{ y: -10, opacity: 0 }}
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
 * Details panel header component
 */
interface DetailsPanelHeaderProps {
  title: string;
  subtitle?: string;
  onClose?: () => void;
  actions?: ReactNode;
  className?: string;
}

export function DetailsPanelHeader({ 
  title, 
  subtitle, 
  onClose, 
  actions,
  className = '' 
}: DetailsPanelHeaderProps) {
  return (
    <div className={`p-4 ${className}`}>
      <div className="flex items-center justify-between mb-2">
        <div className="flex-1 min-w-0">
          <h3 className="text-subtitle font-semibold text-text-primary truncate">
            {title}
          </h3>
          {subtitle && (
            <p className="text-caption text-text-secondary mt-1">
              {subtitle}
            </p>
          )}
        </div>
        
        <div className="flex items-center gap-1 ml-3">
          {actions}
          {onClose && (
            <button
              onClick={onClose}
              className="btn-icon text-text-secondary hover:text-text-primary"
              aria-label="Close details panel"
            >
              <X size={20} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Details panel content with sections
 */
interface DetailsPanelContentProps {
  children: ReactNode;
  className?: string;
}

export function DetailsPanelContent({ children, className = '' }: DetailsPanelContentProps) {
  return (
    <div className={`flex-1 overflow-y-auto scrollbar-thin ${className}`}>
      {children}
    </div>
  );
}

/**
 * Details panel section component
 */
interface DetailsPanelSectionProps {
  title?: string;
  children: ReactNode;
  className?: string;
  collapsible?: boolean;
  defaultExpanded?: boolean;
}

export function DetailsPanelSection({ 
  title, 
  children, 
  className = '',
  collapsible = false,
  defaultExpanded = true
}: DetailsPanelSectionProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <div className={`border-b border-border last:border-b-0 ${className}`}>
      {title && (
        <div 
          className={`p-4 ${collapsible ? 'cursor-pointer hover:bg-surface-hover' : ''}`}
          onClick={collapsible ? () => setExpanded(!expanded) : undefined}
        >
          <div className="flex items-center justify-between">
            <h4 className="text-body font-medium text-text-primary">
              {title}
            </h4>
            {collapsible && (
              <motion.div
                animate={{ rotate: expanded ? 180 : 0 }}
                transition={{ duration: 0.2 }}
              >
                <ChevronDown size={16} className="text-text-secondary" />
              </motion.div>
            )}
          </div>
        </div>
      )}
      
      <AnimatePresence>
        {(!collapsible || expanded) && (
          <motion.div
            initial={collapsible ? { height: 0, opacity: 0 } : false}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className={title ? 'px-4 pb-4' : 'p-4'}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * Details panel footer component
 */
interface DetailsPanelFooterProps {
  children: ReactNode;
  className?: string;
}

export function DetailsPanelFooter({ children, className = '' }: DetailsPanelFooterProps) {
  return (
    <div className={`p-4 ${className}`}>
      {children}
    </div>
  );
}