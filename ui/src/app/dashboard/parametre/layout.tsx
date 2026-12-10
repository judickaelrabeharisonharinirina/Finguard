import Link from "next/link";
import { Metadata } from "next";

import logo from '@assets/LOGO.png'
export const metadata: Metadata = {
  title:{
    default :"Paramètre | Financial Guardian",
    template: "%s | Parametre et sécurité ",
  },
  description :"Surveillance et paramettre de Finguard",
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