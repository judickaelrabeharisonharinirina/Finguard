import type { Metadata } from "next";
import "./css/style.css";
import logo from "@assets/LOGO.png"
// Les métadonnées fonctionnent car nous sommes dans un Server Component (pas de "use client")
export const metadata: Metadata = {
  title: {
    default: "Connexion | Financial Guardian",
    template: "%s | FinGuard",
  },
  description: "Espace de connexion et gestion d'accès FinGuard",
  icons : logo.src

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