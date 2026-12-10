import Link from "next/link";
import { Metadata } from "next";

import logo from '@assets/LOGO.png'
export const metadata: Metadata = {
  title:{
    default :"Listes des entreprises | Financial Guardian",
    template: "%s | Interface utilisateur",
  },
  description :"Page d'information des entreprise",
  icons : logo.src
}


export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <div>{children}</div>
    </>
  );
}