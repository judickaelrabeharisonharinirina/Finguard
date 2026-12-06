import { link } from "fs";
import Link from "next/link";
import { Metadata } from "next";
export const metadata: Metadata = {
  title:{
    default :"Financial Guarden AI",
    template: "%s | Authentification",
  },
  description :"Page d'authentification"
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