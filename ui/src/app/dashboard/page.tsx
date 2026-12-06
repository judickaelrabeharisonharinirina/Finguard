'use client';

import Navs from "@/src/components/navbar/nav";
import PredictionWorkspace from "@/src/components/card/dashboard/PredictionWorkspace";
import "./css/styles.css";

export default function Dashboard() {
  return (
    <div className="dashboard-page">
      <main className="dashboard-main">
        <PredictionWorkspace />
      </main>

      {/* Navigation fixée en bas */}
      <div className="dashboard-navbar">
        <Navs />
      </div>
    </div>
  );
}