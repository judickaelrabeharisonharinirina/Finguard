"use client";

import { useState } from "react";

interface RememberProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  onToggle?: (active: boolean) => void;
}

export default function Remember({
  active: externalActive,
  onToggle,
  className = "",
  ...props
}: RememberProps) {
  const [internalActive, setInternalActive] = useState(false);

  // Utilise l'état contrôlé si fourni, sinon l'état interne
  const isActive = externalActive !== undefined ? externalActive : internalActive;

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const nextState = !isActive;
    if (externalActive === undefined) {
      setInternalActive(nextState);
    }
    onToggle?.(nextState);
    props.onClick?.(e);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`inline-flex items-center justify-center p-2 rounded-full transition-all focus:outline-none ${className}`}
      {...props}
    >
      <svg
        width="22"
        height="22"
        viewBox="0 0 22 22"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* SVG de base (Contours) */}
        <path
          d="M22 11C22 17.0751 17.0751 22 11 22C4.92487 22 0 17.0751 0 11C0 4.92487 4.92487 0 11 0C17.0751 0 22 4.92487 22 11ZM1.69485 11C1.69485 16.1391 5.86091 20.3051 11 20.3051C16.1391 20.3051 20.3051 16.1391 20.3051 11C20.3051 5.86091 16.1391 1.69485 11 1.69485C5.86091 1.69485 1.69485 5.86091 1.69485 11Z"
          fill="#D9D9D9"
        />
        {/* Cercle rempli : affiché uniquement si 'isActive' est true */}
        {isActive && <circle cx="11" cy="11" r="9" fill="#D9D9D9" />}
      </svg>
    </button>
  );
}