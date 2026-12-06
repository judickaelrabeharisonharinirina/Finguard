import React from "react";

export const Login_card_int = ({ children }: { children: React.ReactNode }) => {
  const cardStyle: React.CSSProperties = {
    // Largeur et hauteur fluides
    width: "100%",
    maxWidth: "889px",
    minHeight: "864px",
    height: "auto",

    // Adaptation adaptative des coins et de l'espace interne
    borderRadius: "clamp(24px, 5vw, 80px)",
    padding: "clamp(1.5rem, 4vw, 3rem)",

    background:
      "radial-gradient(100% 100% at 50.06% 0%, rgba(0, 13, 255, 0.2) 0%, rgba(255, 255, 255, 0.2) 100%), #FFFFFF",
    boxShadow:
      "0 20px 50px rgba(15, 23, 42, 0.08), 0 4px 10px rgba(15, 23, 42, 0.05)",
    display: "flex",
    flexDirection: "column", // Permet d'empiler le contenu proprement sur petit écran
    alignItems: "center",
    justifyContent: "center",
    boxSizing: "border-box", // Évite les débordements dus au padding
  };

  return <div style={cardStyle}>{children}</div>;
};