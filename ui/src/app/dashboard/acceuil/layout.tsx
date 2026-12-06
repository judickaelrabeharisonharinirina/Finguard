'use client';

import { useState, useEffect } from 'react';
import Navs from "@/src/components/navbar/nav";
import PredictionWorkspace from "@/src/components/card/dashboard/PredictionWorkspace";
import "../css/styles.css";
import Accueil_card from "@/src/components/other/acceuil/acceuil";
import LoadingScreen from "@/components/LoadingScreen"; // Ajustez le chemin selon l'emplacement de votre composant de chargement
import Loading from '../loading';

export default function Acceuil() {
  const [isLoading, setIsLoading] = useState(true);

  // 2. Une fois les 2 minutes passées, on affiche la vraie interface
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