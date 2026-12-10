import type { Metadata } from 'next';
import Navs from "@/src/components/navbar/nav";
import "./css/styles.css";
import Accueil_card from "@/src/components/other/acceuil/acceuil";
import logo from '@assets/LOGO.png'
export const metadata: Metadata = {
  title:{
    default :"Acceuil | Financial Guardian",
    template: "%s | Interface utilisateur",
  },
  description :"Page d'acceuil de Finguard",
  icons : logo.src
}

export default function Acceuil() {
  return (
    <div className="dashboard-page">
      <main className="dashboard-main">
        <Accueil_card />
      </main>

      {/* Navigation fixée en bas */}
      <div className="dashboard-navbar">
        <Navs />
      </div>
    </div>
  );
}