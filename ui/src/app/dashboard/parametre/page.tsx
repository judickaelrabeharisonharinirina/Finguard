'use client';

import Navs from "@/src/components/navbar/nav";
import "../css/styles.css";
import ProfilPage from "@/src/components/other/profile/interface";

export default function Parametre() {
  return (
    <div className="dashboard-page">
      <main className="dashboard-main">
        <ProfilPage/>
      </main>

      {/* Navigation fixée en bas */}
      <div className="dashboard-navbar">
        <Navs />
      </div>
    </div>
  );
}