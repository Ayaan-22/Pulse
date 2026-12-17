import { useState, useRef, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  FolderPlusIcon, 
  EllipsisVerticalIcon,
  PencilIcon,
  TrashIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ChatBubbleLeftRightIcon,
  ArrowsUpDownIcon
} from '@heroicons/react/24/outline';

interface ChatFolder {
  id: string;
  name: string;
  color: string;
  conversationIds: string[];
  isCollapsed: boolean;
  createdAt: string;
}

interface DragItem {
  type: 'conversation';
  id: string;
  name: string;
  currentFolderId?: string | null;
}

interface ChatOrganizationProps {
  folders: ChatFolder[];
  onCreateFolder?: (name: string, color: string) => void;
  onUpdateFolder?: (id: string, updates: Partial<ChatFolder>) => void;
  onDeleteFolder?: (id: string) => void;
  onMoveConversation?: (conversationId: string, fromFolderId: string | null, toFolderId: string | null) => void;
  className?: string;
}

/**
 * Enhanced chat organization component with improved drag-and-drop folder management
 */
export default function ChatOrganization({
  folders,
  onCreateFolder,
  onUpdateFolder,
  onDeleteFolder,
  onMoveConversation,
  className = ''
}: ChatOrganizationProps) {
  const [dragOverFolder, setDragOverFolder] = useState<string | null>(null);
  const [showCreateFolder, setShowCreateFolder] = useState(false);
  const [editingFolder, setEditingFolder] = useState<string | null>(null);
  const [folderMenuOpen, setFolderMenuOpen] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const dragTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleDragOver = useCallback((e: React.DragEvent, folderId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    
    // Clear any existing timeout
    if (dragTimeoutRef.current) {
      clearTimeout(dragTimeoutRef.current);
    }
    
    // Set drag over state with slight delay to prevent flickering
    dragTimeoutRef.current = setTimeout(() => {
      setDragOverFolder(folderId);
    }, 100);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    // Only clear if we're leaving the entire drop zone
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      if (dragTimeoutRef.current) {
        clearTimeout(dragTimeoutRef.current);
      }
      setDragOverFolder(null);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent, folderId: string) => {
    e.preventDefault();
    setDragOverFolder(null);
    setIsDragging(false);
    
    if (dragTimeoutRef.current) {
      clearTimeout(dragTimeoutRef.current);
    }
    
    try {
      const dragData = JSON.parse(e.dataTransfer.getData('text/plain')) as DragItem;
      
      if (dragData && dragData.type === 'conversation') {
        // Don't move if it's already in the target folder
        if (dragData.currentFolderId === folderId) {
          return;
        }
        
        onMoveConversation?.(dragData.id, dragData.currentFolderId || null, folderId);
      }
    } catch (error) {
      console.error('Failed to parse drag data:', error);
    }
  }, [onMoveConversation]);

  const toggleFolder = (folderId: string) => {
    const folder = folders.find(f => f.id === folderId);
    if (folder) {
      onUpdateFolder?.(folderId, { isCollapsed: !folder.isCollapsed });
    }
  };

  const predefinedColors = [
    '#ef4444', '#f97316', '#f59e0b', '#eab308',
    '#84cc16', '#22c55e', '#10b981', '#14b8a6',
    '#06b6d4', '#0ea5e9', '#3b82f6', '#6366f1',
    '#8b5cf6', '#a855f7', '#d946ef', '#ec4899',
    '#f43f5e', '#6b7280'
  ];

  return (
    <div className={`space-y-3 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-body-large font-semibold text-text-primary">
          Chat Organization
        </h2>
        <span className="text-caption text-text-tertiary">
          {folders.length} folder{folders.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Create folder button */}
      <motion.button
        className="flex items-center space-x-3 w-full px-4 py-3 text-left hover:bg-surface-hover rounded-xl transition-colors group"
        onClick={() => setShowCreateFolder(true)}
        whileHover={{ scale: 1.01 }}
        whileTap={{ scale: 0.99 }}
      >
        <div className="p-2 bg-surface-variant group-hover:bg-primary group-hover:text-white rounded-lg transition-colors">
          <FolderPlusIcon className="w-4 h-4" />
        </div>
        <div className="flex-1">
          <p className="text-body font-medium text-text-primary">
            Create New Folder
          </p>
          <p className="text-caption text-text-tertiary">
            Organize your conversations
          </p>
        </div>
      </motion.button>

      {/* Create folder modal */}
      <AnimatePresence>
        {showCreateFolder && (
          <CreateFolderModal
            colors={predefinedColors}
            onCreate={(name, color) => {
              onCreateFolder?.(name, color);
              setShowCreateFolder(false);
            }}
            onCancel={() => setShowCreateFolder(false)}
          />
        )}
      </AnimatePresence>

      {/* Folders list */}
      <div className="space-y-2">
        {folders.length === 0 ? (
          <div className="text-center py-8">
            <div className="w-12 h-12 bg-surface-variant rounded-full flex items-center justify-center mx-auto mb-3">
              <FolderPlusIcon className="w-6 h-6 text-text-tertiary" />
            </div>
            <p className="text-body text-text-secondary mb-1">No folders yet</p>
            <p className="text-caption text-text-tertiary">
              Create folders to organize your chats
            </p>
          </div>
        ) : (
          folders.map((folder) => (
            <motion.div
              key={folder.id}
              className={`
                relative rounded-xl border-2 transition-all duration-normal
                ${dragOverFolder === folder.id 
                  ? 'border-primary bg-primary/5 shadow-elevation-2' 
                  : 'border-transparent bg-surface-variant hover:bg-surface-hover'
                }
              `}
              onDragOver={(e) => handleDragOver(e, folder.id)}
              onDragLeave={handleDragLeave}
              onDrop={(e) => handleDrop(e, folder.id)}
              layout
              whileHover={{ scale: 1.01 }}
            >
              {/* Folder header */}
              <div className="flex items-center justify-between p-4">
                <div className="flex items-center space-x-3 flex-1 min-w-0">
                  {/* Collapse toggle */}
                  <motion.button
                    onClick={() => toggleFolder(folder.id)}
                    className="shrink-0 p-1 hover:bg-surface-hover rounded-md transition-colors"
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                  >
                    {folder.isCollapsed ? (
                      <ChevronRightIcon className="w-4 h-4 text-text-secondary" />
                    ) : (
                      <ChevronDownIcon className="w-4 h-4 text-text-secondary" />
                    )}
                  </motion.button>

                  {/* Folder color indicator */}
                  <div 
                    className="w-4 h-4 rounded-full shrink-0 shadow-sm"
                    style={{ backgroundColor: folder.color }}
                  />

                  {/* Folder name */}
                  <div className="flex-1 min-w-0">
                    {editingFolder === folder.id ? (
                      <FolderNameEditor
                        initialName={folder.name}
                        onSave={(name) => {
                          onUpdateFolder?.(folder.id, { name });
                          setEditingFolder(null);
                        }}
                        onCancel={() => setEditingFolder(null)}
                      />
                    ) : (
                      <div>
                        <p className="text-body font-medium text-text-primary truncate">
                          {folder.name}
                        </p>
                        <p className="text-caption text-text-tertiary">
                          {folder.conversationIds.length} conversation{folder.conversationIds.length !== 1 ? 's' : ''}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Drag handle */}
                  <div className="shrink-0 p-1 text-text-tertiary opacity-0 group-hover:opacity-100 transition-opacity">
                    <ArrowsUpDownIcon className="w-4 h-4" />
                  </div>
                </div>

                {/* Folder menu */}
                <div className="relative">
                  <motion.button
                    className="btn-icon opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => setFolderMenuOpen(folderMenuOpen === folder.id ? null : folder.id)}
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                  >
                    <EllipsisVerticalIcon className="w-4 h-4" />
                  </motion.button>

                  <AnimatePresence>
                    {folderMenuOpen === folder.id && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: -10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: -10 }}
                        className="absolute right-0 top-full mt-2 w-48 bg-surface border border-border rounded-xl shadow-elevation-3 py-2 z-50"
                      >
                        <button
                          className="flex items-center space-x-3 w-full px-4 py-2 text-left hover:bg-surface-hover transition-colors"
                          onClick={() => {
                            setEditingFolder(folder.id);
                            setFolderMenuOpen(null);
                          }}
                        >
                          <PencilIcon className="w-4 h-4 text-text-tertiary" />
                          <span className="text-body text-text-primary">Rename folder</span>
                        </button>
                        <button
                          className="flex items-center space-x-3 w-full px-4 py-2 text-left hover:bg-surface-hover transition-colors text-error"
                          onClick={() => {
                            onDeleteFolder?.(folder.id);
                            setFolderMenuOpen(null);
                          }}
                        >
                          <TrashIcon className="w-4 h-4" />
                          <span className="text-body">Delete folder</span>
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Drop zone indicator */}
              {dragOverFolder === folder.id && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="absolute inset-0 border-2 border-dashed border-primary rounded-xl pointer-events-none bg-primary/5"
                >
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="bg-primary text-white px-3 py-1 rounded-full text-caption font-medium">
                      Drop to add to folder
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Folder contents (when expanded) */}
              <AnimatePresence>
                {!folder.isCollapsed && folder.conversationIds.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="border-t border-border px-4 pb-4"
                  >
                    <div className="space-y-1 mt-3">
                      {folder.conversationIds.slice(0, 3).map((convId, index) => (
                        <div
                          key={convId}
                          className="flex items-center space-x-2 p-2 bg-surface rounded-lg"
                        >
                          <ChatBubbleLeftRightIcon className="w-3 h-3 text-text-tertiary" />
                          <span className="text-caption text-text-secondary">
                            Conversation {index + 1}
                          </span>
                        </div>
                      ))}
                      {folder.conversationIds.length > 3 && (
                        <div className="text-caption text-text-tertiary text-center py-1">
                          +{folder.conversationIds.length - 3} more
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))
        )}
      </div>

      {/* Drag overlay */}
      {isDragging && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="fixed inset-0 bg-black/20 pointer-events-none z-40"
        />
      )}
    </div>
  );
}

/**
 * Create folder modal component with enhanced styling
 */
interface CreateFolderModalProps {
  colors: string[];
  onCreate: (name: string, color: string) => void;
  onCancel: () => void;
}

function CreateFolderModal({ colors, onCreate, onCancel }: CreateFolderModalProps) {
  const [name, setName] = useState('');
  const [selectedColor, setSelectedColor] = useState(colors[0]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim()) {
      onCreate(name.trim(), selectedColor);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      onClick={onCancel}
    >
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className="bg-surface border border-border rounded-xl p-6 w-full max-w-md shadow-elevation-4"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-title font-semibold text-text-primary mb-6">
          Create New Folder
        </h2>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-body font-medium text-text-primary mb-3">
              Folder Name
            </label>
            <input
              ref={inputRef}
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter folder name..."
              className="input-modern"
              maxLength={50}
            />
            <p className="text-caption text-text-tertiary mt-2">
              {name.length}/50 characters
            </p>
          </div>

          <div>
            <label className="block text-body font-medium text-text-primary mb-3">
              Folder Color
            </label>
            <div className="grid grid-cols-6 gap-3">
              {colors.map((color) => (
                <motion.button
                  key={color}
                  type="button"
                  className={`w-10 h-10 rounded-xl border-2 transition-all ${
                    selectedColor === color 
                      ? 'border-text-primary shadow-elevation-2 scale-110' 
                      : 'border-border hover:border-text-secondary'
                  }`}
                  style={{ backgroundColor: color }}
                  onClick={() => setSelectedColor(color)}
                  whileHover={{ scale: selectedColor === color ? 1.1 : 1.05 }}
                  whileTap={{ scale: 0.95 }}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-end space-x-3 pt-4">
            <button
              type="button"
              onClick={onCancel}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              className="btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Create Folder
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}

/**
 * Folder name editor component
 */
interface FolderNameEditorProps {
  initialName: string;
  onSave: (name: string) => void;
  onCancel: () => void;
}

function FolderNameEditor({ initialName, onSave, onCancel }: FolderNameEditorProps) {
  const [name, setName] = useState(initialName);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim() && name.trim() !== initialName) {
      onSave(name.trim());
    } else {
      onCancel();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onCancel();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex-1 min-w-0">
      <input
        ref={inputRef}
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={handleSubmit}
        onKeyDown={handleKeyDown}
        className="w-full bg-transparent border-none outline-none text-body font-medium text-text-primary p-0"
        maxLength={50}
      />
    </form>
  );
}