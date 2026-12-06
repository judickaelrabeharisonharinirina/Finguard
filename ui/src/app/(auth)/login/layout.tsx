import type { Metadata } from "next";
import NavLinks from "./navlinks";//  On importe le composant de navigation ici
import "./css/style.css";

// Les métadonnées fonctionnent car nous sommes dans un Server Component (pas de "use client")
export const metadata: Metadata = {
  title: {
    default: "FinGuard AI - Authentification",
    template: "%s | FinGuard AI",
  },
  description: "Espace de connexion et gestion d'accès FinGuard AI",
};

export default function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main>{children}</main>
  );
}