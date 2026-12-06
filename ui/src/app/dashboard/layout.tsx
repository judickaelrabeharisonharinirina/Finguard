import Link from "next/link";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: {
    default: "Financial Guarden AI",
    template: "%s | Authentification",
  },
  description: "Page d'authentification",
};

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