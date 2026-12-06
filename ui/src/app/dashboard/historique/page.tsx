'use client';

import Navs from "@/src/components/navbar/nav";
import "../css/styles.css";
import Historique_card from "@/src/components/other/historique/interface";

export default function Historique() {
  return (
    <div className="dashboard-page">
      <main className="dashboard-main">
        <Historique_card/>
      </main>

      {/* Navigation fixée en bas */}
      <div className="dashboard-navbar">
        <Navs />
      </div>
    </div>
  );
}