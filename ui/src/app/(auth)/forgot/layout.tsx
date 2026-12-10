import { Metadata } from "next";
import logo from '@assets/LOGO.png'
export const metadata: Metadata = {
  title:{
    default :"Mot de passe oublié | Financial Guardian",
    template: "%s | Authentification",
  },
  description :"Page de recuperation de compte",
  icons : logo.src
}
export default function ForgotLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
    <main>{children}</main>
    </>
  );
}