"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";

const navlink = [
  { name: "Register", href: "/register" },
  { name: "Login", href: "/login" },
  { name: "Forgot Password", href: "/forgot" },
];

export default function NavLinks() {
  const pathname = usePathname();

  return (
    <nav className="mb-4">
      {navlink.map((link) => {
        // Comparaison exacte pour éviter la confusion entre routes
        const isActive = pathname === link.href;

        return (
          <Link
            key={link.name}
            href={link.href}
            className={
              isActive
                ? "font-bold text-black mr-4" // Actif : texte noir et gras
                : "text-blue-500 hover:text-blue-700 mr-4" // Inactif : bleu
            }
          >
            {link.name}
          </Link>
        );
      })}
    </nav>
  );
}