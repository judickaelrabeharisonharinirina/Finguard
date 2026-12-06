import React from "react";

export const Login_card_ext = ({ children }: { children: React.ReactNode }) => {
  const cardStyle: React.CSSProperties = {
    // Dimensions fluides
    width: "100%",
    maxWidth: "1600px",
    minHeight: "864px",
    height: "auto",

    // Adaptation sur mobile
    borderRadius: "clamp(30px, 5vw, 80px)", // Arrondi adaptatif (24px sur mobile, 80px sur très grand écran)
    padding: "clamp(1rem, 3vw, 2.5rem)",    // Espace interne flexible

    background: "white",
    boxShadow:
      "0 20px 50px rgba(15, 23, 42, 0.08), 0 4px 10px rgba(15, 23, 42, 0.05)",
    display: "flex",
    alignItems: "flex-start",     // Correction de "Left" -> "flex-start"
    justifyContent: "flex-start", // Correction de "Left" -> "flex-start"
    boxSizing: "border-box",      // Empêche le débordement dû au padding
  };

  return <div style={cardStyle}>{children}</div>;
};