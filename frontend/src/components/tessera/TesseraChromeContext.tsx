'use client';

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

interface TesseraChromeContextValue {
  slotEl: HTMLDivElement | null;
  setSlotEl: React.Dispatch<React.SetStateAction<HTMLDivElement | null>>;
  hideGlobalNewButton: boolean;
  setHideGlobalNewButton: React.Dispatch<React.SetStateAction<boolean>>;
}

const TesseraChromeContext = createContext<TesseraChromeContextValue | null>(null);

export function TesseraChromeProvider({ children }: { children: React.ReactNode }) {
  const [slotEl, setSlotEl] = useState<HTMLDivElement | null>(null);
  const [hideGlobalNewButton, setHideGlobalNewButton] = useState(false);

  const value = useMemo(
    () => ({ slotEl, setSlotEl, hideGlobalNewButton, setHideGlobalNewButton }),
    [slotEl, hideGlobalNewButton],
  );

  return <TesseraChromeContext.Provider value={value}>{children}</TesseraChromeContext.Provider>;
}

export function useTesseraChrome() {
  return useContext(TesseraChromeContext);
}

interface TesseraSubHeaderProps {
  children: React.ReactNode;
  hideGlobalNewButton?: boolean;
}

/**
 * Monta a sub-barra contextual da aba ativa via React Portal na slot do TesseraShell,
 * eliminando loops de setState com ReactNodes no Context.
 */
export function TesseraSubHeader({ children, hideGlobalNewButton = false }: TesseraSubHeaderProps) {
  const chrome = useTesseraChrome();
  const setHide = chrome?.setHideGlobalNewButton;

  useEffect(() => {
    if (!setHide) return;
    setHide(hideGlobalNewButton);
    return () => setHide(false);
  }, [setHide, hideGlobalNewButton]);

  if (!chrome?.slotEl) return null;
  return createPortal(children, chrome.slotEl);
}
