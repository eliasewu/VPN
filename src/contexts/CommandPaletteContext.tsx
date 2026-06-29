import { createContext, useContext, useState, useCallback, ReactNode } from 'react';

// ═══════════════════════════════════════════════════════════════
//  CommandPaletteContext — global open/close state
// ═══════════════════════════════════════════════════════════════

interface CommandPaletteContextType {
  isOpen: boolean;
  open: () => void;
  close: () => void;
  toggle: () => void;
}

const CommandPaletteContext = createContext<CommandPaletteContextType | undefined>(undefined);

export function CommandPaletteProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => setIsOpen(prev => !prev), []);

  return (
    <CommandPaletteContext.Provider value={{ isOpen, open, close, toggle }}>
      {children}
    </CommandPaletteContext.Provider>
  );
}

export function useCommandPalette() {
  const c = useContext(CommandPaletteContext);
  if (!c) throw new Error('useCommandPalette must be used within CommandPaletteProvider');
  return c;
}
