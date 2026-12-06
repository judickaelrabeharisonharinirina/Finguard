import React from "react";

export const Case1 = ({ children }: { children: React.ReactNode }) => {
  return (
    <div className="w-full max-w-[651px] min-h-[76px] rounded-[20px] bg-white shadow-[0px_1px_4px_rgba(0,0,0,1)] flex items-center justify-center p-4">
      {children}
    </div>
  );
};