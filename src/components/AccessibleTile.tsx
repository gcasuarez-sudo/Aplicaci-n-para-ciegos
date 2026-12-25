import React from "react";
import type { TouchMode } from "../types";

interface AccessibleButtonProps {
  id: string;
  spokenLabel: string;
  touchMode: TouchMode;
  exploreId: string | null;
  onExplore: (id: string, spokenLabel: string) => void;
  onActivate: () => void;
  className?: string;
  ariaLabel?: string;
  disabled?: boolean;
  children: React.ReactNode;
}

export function AccessibleButton({
  id,
  spokenLabel,
  touchMode,
  exploreId,
  onExplore,
  onActivate,
  className = "",
  ariaLabel,
  disabled = false,
  children,
}: AccessibleButtonProps) {
  const isSelected = touchMode === "explore" && exploreId === id;

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled) return;
    // Keyboard activation (detail === 0) always activates immediately
    if (touchMode === "explore" && e.detail !== 0 && exploreId !== id) {
      onExplore(id, `${spokenLabel}. Toca otra vez para activar.`);
      return;
    }
    onActivate();
  };

  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={ariaLabel ?? spokenLabel}
      aria-pressed={touchMode === "explore" ? isSelected : undefined}
      onClick={handleClick}
      className={`${className} ${isSelected ? "vg-explore-selected" : ""} disabled:opacity-50 disabled:cursor-not-allowed`}
    >
      {children}
    </button>
  );
}
