import React from "react";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children?: React.ReactNode;
}

// Majuscule au nom de la fonction
export default function Connex_but({
  children = "Se connecter",
  className = "",
  ...props
}: ButtonProps) {
  return (
    <button
      className={`w-full max-w-[603px] h-[60px] bg-[#2563EB] hover:bg-[#1d4ed8] text-white font-medium text-[40px] font-poppins text-lg rounded-[20px] transition-all flex items-center justify-center drop-shadow-[0_4px_4px_rgba(0,0,0,0.25)] ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}