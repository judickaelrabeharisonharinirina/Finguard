'use client';

import Navs from "@/src/components/navbar/nav";
import PredictionWorkspace from "@/src/components/card/dashboard/PredictionWorkspace";
import "../css/styles.css";
import Accueil_card from "@/src/components/other/acceuil/acceuil";

export default function Acceuil() {
  return (
    <div className="dashboard-page">
      <main className="dashboard-main">
        <Accueil_card/>
      </main>

      {/* Navigation fixée en bas */}
      <div className="dashboard-navbar">
        <Navs />
      </div>
    </div>
  );
}