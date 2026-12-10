import Link from "next/link";
import { Metadata } from "next";

import logo from '@assets/LOGO.png'
export const metadata: Metadata = {
  title:{
    default :"Requête | Financial Guardian",
    template: "%s | Tableau de bord",
  },
  description :"Utiliter principale de Finguard",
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