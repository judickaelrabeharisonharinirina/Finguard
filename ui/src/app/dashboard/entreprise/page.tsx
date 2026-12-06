'use client';

import Navs from "@/src/components/navbar/nav";
import "../css/styles.css";
import EntreprisePage from "@/src/components/other/entreprise/intercate";

export default function Company() {
  return (
    <div className="dashboard-page">
      <main className="dashboard-main">
        <EntreprisePage/>
      </main>

      {/* Navigation fixée en bas */}
      <div className="dashboard-navbar">
        <Navs />
      </div>
    </div>
  );
}