"use client";



import React, { useEffect, useState } from "react";


const getApiUrl = () => {
  if (typeof window !== "undefined") {
    const hostname = window.location.hostname;
    // Si vous êtes sur l'IP du PC ou localhost, on garde la même IP avec le port 8003
    return `http://${hostname}:8000`;
  }
  return process.env.NEXT_PUBLIC_DASHBOARD_API_URL ?? "http://127.0.0.1:8000";
};

export const API_URL = getApiUrl();
export type Entreprise = {
  id_ent: number;
  nom_ent: string;
  secteur: string | null;
  pays: string | null;
};

type Pred3Props = {
  onSelectEntreprise?: (entreprise: Entreprise) => void;
};

export default function Pred3({ onSelectEntreprise }: Pred3Props) {
  const [entreprises, setEntreprises] = useState<Entreprise[]>([]);
  const [totalEntreprises, setTotalEntreprises] = useState(0);
  const [idEnt, setIdEnt] = useState("");
  const [entrepriseSelectionnee, setEntrepriseSelectionnee] =
    useState<Entreprise | null>(null);
  const [erreur, setErreur] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function chargerEntreprises() {
      try {
        const response = await fetch(
          `${API_URL}/companies`,
          {
            method: "GET",
            credentials: "include",
            cache: "no-store",
            signal: controller.signal,
          }
        );

        if (response.status === 401) {
          throw new Error(
            "Votre session a expiré. Veuillez vous reconnecter."
          );
        }

        if (response.status === 503) {
          throw new Error(
            "Le service d'authentification est indisponible."
          );
        } 

        if (!response.ok) {
          throw new Error(
            "Impossible de récupérer les entreprises."
          );
        }

        const data: {
          success: boolean;
          id_prof: number;
          total: number;
          entreprises: Entreprise[];
        } = await response.json();

        if (!data.success) {
          throw new Error(
            "La récupération des entreprises a échoué."
          );
        }

      // Entreprises appartenant uniquement au profil connecté
        setEntreprises(data.entreprises);

      // Nombre réel d'entreprises de cet utilisateur
        setTotalEntreprises(data.total);

      // Réinitialisation de la sélection
        setEntrepriseSelectionnee(null);
        setIdEnt("");

        setErreur("");

      } catch (error) {

        if (
          error instanceof Error &&
          error.name !== "AbortError"
        ) {
          setEntreprises([]);
          setTotalEntreprises(0);
          setEntrepriseSelectionnee(null);
          setIdEnt("");

          setErreur(error.message);

          console.error(
            "Erreur API entreprises :",
            error
          );
        }
      }
    }

    chargerEntreprises();

    return () => controller.abort();

  }, []);
  function selectionnerEntreprise(id: number) {
    const entreprise = entreprises.find((item) => item.id_ent === id);

    if (!entreprise) {
      setEntrepriseSelectionnee(null);
      setIdEnt(String(id));
      setErreur("Aucune entreprise trouvée pour cet identifiant.");
      return;
    }

    setIdEnt(String(entreprise.id_ent));
    setEntrepriseSelectionnee(entreprise);
    setErreur("");
    onSelectEntreprise?.(entreprise);
  }

  function modifierId(valeur: string) {
    if (!/^\d*$/.test(valeur)) return;

    setIdEnt(valeur);
    setErreur("");

    if (valeur === "") {
      setEntrepriseSelectionnee(null);
      return;
    }

    const entreprise = entreprises.find(
      (item) => item.id_ent === Number(valeur)
    );

    setEntrepriseSelectionnee(entreprise ?? null);
    if (entreprise) onSelectEntreprise?.(entreprise);
    if (!entreprise) {
      setErreur("Cet identifiant ne correspond à aucune entreprise.");
    }
  }

  // Les flèches parcourent les entreprises existantes par ID croissant/décroissant.
  function parcourirEntreprises(sens: 1 | -1) {
    if (entreprises.length === 0) return;

    const indexActuel = entreprises.findIndex(
      (item) => item.id_ent === Number(idEnt)
    );

    let nouvelIndex: number;

    if (indexActuel === -1) {
      nouvelIndex = sens === 1 ? 0 : entreprises.length - 1;
    } else {
      nouvelIndex =
        (indexActuel + sens + entreprises.length) % entreprises.length;
    }

    selectionnerEntreprise(entreprises[nouvelIndex].id_ent);
  }

  return (

    <div className="relative inline-block">

      <svg

        width="1860"

        height="397"

        viewBox="0 0 1860 397"

        fill="none"

        xmlns="http\://www\.w3.org/2000/svg"

      >

        <rect width="1860" height="397" rx="30" fill="white" />



        <path

          d="M456.56 89H452.456L445.592 78.608V89H441.488V72.152H445.592L452.456 82.592V72.152H456.56V89ZM465.631 89.192C464.319 89.192 463.135 88.912 462.079 88.352C461.039 87.792 460.215 86.992 459.607 85.952C459.015 84.912 458.719 83.696 458.719 82.304C458.719 80.928 459.023 79.72 459.631 78.68C460.239 77.624 461.071 76.816 462.127 76.256C463.183 75.696 464.367 75.416 465.679 75.416C466.991 75.416 468.175 75.696 469.231 76.256C470.287 76.816 471.119 77.624 471.727 78.68C472.335 79.72 472.639 80.928 472.639 82.304C472.639 83.68 472.327 84.896 471.703 85.952C471.095 86.992 470.255 87.792 469.183 88.352C468.127 88.912 466.943 89.192 465.631 89.192ZM465.631 85.64C466.415 85.64 467.079 85.352 467.623 84.776C468.183 84.2 468.463 83.376 468.463 82.304C468.463 81.232 468.191 80.408 467.647 79.832C467.119 79.256 466.463 78.968 465.679 78.968C464.879 78.968 464.215 79.256 463.687 79.832C463.159 80.392 462.895 81.216 462.895 82.304C462.895 83.376 463.151 84.2 463.663 84.776C464.191 85.352 464.847 85.64 465.631 85.64Z"

          fill="black"

        />



        <path

          d="M491.904 75.464C493.568 75.464 494.888 75.968 495.864 76.976C496.856 77.984 497.352 79.384 497.352 81.176V89H493.272V81.728C493.272 80.864 493.04 80.2 492.576 79.736C492.128 79.256 491.504 79.016 490.704 79.016C489.904 79.016 489.272 79.256 488.808 79.736C488.36 80.2 488.136 80.864 488.136 81.728V89H484.056V81.728C484.056 80.864 483.824 80.2 483.36 79.736C482.912 79.256 482.288 79.016 481.488 79.016C480.688 79.016 480.056 79.256 479.592 79.736C479.144 80.2 478.92 80.864 478.92 81.728V89H474.816V75.608H478.92V77.288C479.336 76.728 479.88 76.288 480.552 75.968C481.224 75.632 481.984 75.464 482.832 75.464C483.84 75.464 484.736 75.68 485.52 76.112C486.32 76.544 486.944 77.16 487.392 77.96C487.856 77.224 488.488 76.624 489.288 76.16C490.088 75.696 490.96 75.464 491.904 75.464Z"

          fill="black"

        />



        <path

          d="M504.492 82.28C504.492 80.904 504.748 79.696 505.26 78.656C505.788 77.616 506.5 76.816 507.396 76.256C508.292 75.696 509.292 75.416 510.396 75.416C511.276 75.416 512.076 75.6 512.796 75.968C513.532 76.336 514.108 76.832 514.524 77.456V71.24H518.628V89H514.524V87.08C514.14 87.72 513.588 88.232 512.868 88.616C512.164 89 511.34 89.192 510.396 89.192C509.292 89.192 508.292 88.912 507.396 88.352C506.5 87.776 505.788 86.968 505.26 85.928C504.748 84.872 504.492 83.656 504.492 82.28ZM514.524 82.304C514.524 81.28 514.236 80.472 513.66 79.88C513.1 79.288 512.412 78.992 511.596 78.992C510.78 78.992 510.084 79.288 509.508 79.88C508.948 80.456 508.668 81.256 508.668 82.28C508.668 83.304 508.948 84.12 509.508 84.728C510.084 85.32 510.78 85.616 511.596 85.616C512.412 85.616 513.1 85.32 513.66 84.728C514.236 84.136 514.524 83.328 514.524 82.304Z"

          fill="black"

        />



        <path

          d="M534.221 82.088C534.221 82.472 534.197 82.872 534.149 83.288H524.861C524.925 84.12 525.189 84.76 525.653 85.208C526.133 85.64 526.717 85.856 527.405 85.856C528.429 85.856 529.141 85.424 529.541 84.56H533.909C533.685 85.44 533.277 86.232 532.685 86.936C532.109 87.64 531.381 88.192 530.501 88.592C529.621 88.992 528.637 89.192 527.549 89.192C526.237 89.192 525.069 88.912 524.045 88.352C523.021 87.792 522.221 86.992 521.645 85.952C521.069 84.912 520.781 83.696 520.781 82.304C520.781 80.912 521.061 79.696 521.621 78.656C522.197 77.616 522.997 76.816 524.021 76.256C525.045 75.696 526.221 75.416 527.549 75.416C528.845 75.416 529.997 75.688 531.005 76.232C532.013 76.776 532.797 77.552 533.357 78.56C533.933 79.568 534.221 80.744 534.221 82.088ZM530.021 81.008C530.021 80.304 529.781 79.744 529.301 79.328C528.821 78.912 528.221 78.704 527.501 78.704C526.813 78.704 526.229 78.904 525.749 79.304C525.285 79.704 524.997 80.272 524.885 81.008H530.021Z"

          fill="black"

        />



        <path d="M545.576 71.24V89H541.472V71.24H545.576Z" fill="black" />



        <path d="M549.487 72.152H553.687L550.999 78.584H548.239L549.487 72.152Z" fill="black" />



        <path

          d="M568.721 82.088C568.721 82.472 568.697 82.872 568.649 83.288H559.361C559.425 84.12 559.689 84.76 560.153 85.208C560.633 85.64 561.217 85.856 561.905 85.856C562.929 85.856 563.641 85.424 564.041 84.56H568.409C568.185 85.44 567.777 86.232 567.185 86.936C566.609 87.64 565.881 88.192 565.001 88.592C564.121 88.992 563.137 89.192 562.049 89.192C560.737 89.192 559.569 88.912 558.545 88.352C557.521 87.792 556.721 86.992 556.145 85.952C555.569 84.912 555.281 83.696 555.281 82.304C555.281 80.912 555.561 79.696 556.121 78.656C556.697 77.616 557.497 76.816 558.521 76.256C559.545 75.696 560.721 75.416 562.049 75.416C563.345 75.416 564.497 75.688 565.505 76.232C566.513 76.776 567.297 77.552 567.857 78.56C568.433 79.568 568.721 80.744 568.721 82.088ZM564.521 81.008C564.521 80.304 564.281 79.744 563.801 79.328C563.321 78.912 562.721 78.704 562.001 78.704C561.313 78.704 560.729 78.904 560.249 79.304C559.785 79.704 559.497 80.272 559.385 81.008H564.521Z"

          fill="black"

        />



        <path

          d="M579.046 75.464C580.614 75.464 581.862 75.976 582.79 77C583.734 78.008 584.206 79.4 584.206 81.176V89H580.126V81.728C580.126 80.832 579.894 80.136 579.43 79.64C578.966 79.144 578.342 78.896 577.558 78.896C576.774 78.896 576.15 79.144 575.686 79.64C575.222 80.136 574.99 80.832 574.99 81.728V89H570.886V75.608H574.99V77.384C575.406 76.792 575.966 76.328 576.67 75.992C577.374 75.64 578.166 75.464 579.046 75.464Z"

          fill="black"

        />



        <path

          d="M594.522 85.52V89H592.434C590.946 89 589.786 88.64 588.954 87.92C588.122 87.184 587.706 85.992 587.706 84.344V79.016H586.074V75.608H587.706V72.344H591.81V75.608H594.498V79.016H591.81V84.392C591.81 84.792 591.906 85.08 592.098 85.256C592.29 85.432 592.61 85.52 593.058 85.52H594.522Z"

          fill="black"

        />



        <path

          d="M600.912 77.84C601.392 77.104 601.992 76.528 602.712 76.112C603.432 75.68 604.232 75.464 605.112 75.464V79.808H603.984C602.96 79.808 602.192 80.032 601.68 80.48C601.168 80.912 600.912 81.68 600.912 82.784V89H596.808V75.608H600.912V77.84Z"

          fill="black"

        />



        <path

          d="M619.698 82.088C619.698 82.472 619.674 82.872 619.626 83.288H610.338C610.402 84.12 610.666 84.76 611.13 85.208C611.61 85.64 612.194 85.856 612.882 85.856C613.906 85.856 614.618 85.424 615.018 84.56H619.386C619.162 85.44 618.754 86.232 618.162 86.936C617.586 87.64 616.858 88.192 615.978 88.592C615.098 88.992 614.114 89.192 613.026 89.192C611.714 89.192 610.546 88.912 609.522 88.352C608.498 87.792 607.698 86.992 607.122 85.952C606.546 84.912 606.258 83.696 606.258 82.304C606.258 80.912 606.538 79.696 607.098 78.656C607.674 77.616 608.474 76.816 609.498 76.256C610.522 75.696 611.698 75.416 613.026 75.416C614.322 75.416 615.474 75.688 616.482 76.232C617.49 76.776 618.274 77.552 618.834 78.56C619.41 79.568 619.698 80.744 619.698 82.088ZM615.498 81.008C615.498 80.304 615.258 79.744 614.778 79.328C614.298 78.912 613.698 78.704 612.978 78.704C612.29 78.704 611.706 78.904 611.226 79.304C610.762 79.704 610.474 80.272 610.362 81.008H615.498Z"

          fill="black"

        />



        <path

          d="M625.967 77.504C626.367 76.88 626.919 76.376 627.623 75.992C628.327 75.608 629.151 75.416 630.095 75.416C631.199 75.416 632.199 75.696 633.095 76.256C633.991 76.816 634.695 77.616 635.207 78.656C635.735 79.696 635.999 80.904 635.999 82.28C635.999 83.656 635.735 84.872 635.207 85.928C634.695 86.968 633.991 87.776 633.095 88.352C632.199 88.912 631.199 89.192 630.095 89.192C629.167 89.192 628.343 89 627.623 88.616C626.919 88.232 626.367 87.736 625.967 87.128V95.384H621.863V75.608H625.967V77.504ZM631.823 82.28C631.823 81.256 631.535 80.456 630.959 79.88C630.399 79.288 629.703 78.992 628.871 78.992C628.055 78.992 627.359 79.288 626.783 79.88C626.223 80.472 625.943 81.28 625.943 82.304C625.943 83.328 626.223 84.136 626.783 84.728C627.359 85.32 628.055 85.616 628.871 85.616C629.687 85.616 630.383 85.32 630.959 84.728C631.535 84.12 631.823 83.304 631.823 82.28Z"

          fill="black"

        />



        <path

          d="M642.256 77.84C642.736 77.104 643.336 76.528 644.056 76.112C644.776 75.68 645.576 75.464 646.456 75.464V79.808H645.328C644.304 79.808 643.536 80.032 643.024 80.48C642.512 80.912 642.256 81.68 642.256 82.784V89H638.152V75.608H642.256V77.84Z"

          fill="black"

        />



        <path

          d="M650.482 74.216C649.762 74.216 649.17 74.008 648.706 73.592C648.258 73.16 648.034 72.632 648.034 72.008C648.034 71.368 648.258 70.84 648.706 70.424C649.17 69.992 649.762 69.776 650.482 69.776C651.186 69.776 651.762 69.992 652.21 70.424C652.674 70.84 652.906 71.368 652.906 72.008C652.906 72.632 652.674 73.16 652.21 73.592C651.762 74.008 651.186 74.216 650.482 74.216ZM652.522 75.608V89H648.418V75.608H652.522Z"

          fill="black"

        />



        <path

          d="M660.944 89.192C659.776 89.192 658.736 88.992 657.824 88.592C656.912 88.192 656.192 87.648 655.664 86.96C655.136 86.256 654.84 85.472 654.776 84.608H658.832C658.88 85.072 659.096 85.448 659.48 85.736C659.864 86.024 660.336 86.168 660.896 86.168C661.408 86.168 661.8 86.072 662.072 85.88C662.36 85.672 662.504 85.408 662.504 85.088C662.504 84.704 662.304 84.424 661.904 84.248C661.504 84.056 660.856 83.848 659.96 83.624C659 83.4 658.2 83.168 657.56 82.928C656.92 82.672 656.368 82.28 655.904 81.752C655.44 81.208 655.208 80.48 655.208 79.568C655.208 78.8 655.416 78.104 655.832 77.48C656.264 76.84 656.888 76.336 657.704 75.968C658.536 75.6 659.52 75.416 660.656 75.416C662.336 75.416 663.656 75.832 664.616 76.664C665.592 77.496 666.152 78.6 666.296 79.976H662.504C662.44 79.512 662.232 79.144 661.88 78.872C661.544 78.6 661.096 78.464 660.536 78.464C660.056 78.464 659.688 78.56 659.432 78.752C659.176 78.928 659.048 79.176 659.048 79.496C659.048 79.88 659.248 80.168 659.648 80.36C660.064 80.552 660.704 80.744 661.568 80.936C662.56 81.192 663.368 81.448 663.992 81.704C664.616 81.944 665.16 82.344 665.624 82.904C666.104 83.448 666.352 84.184 666.368 85.112C666.368 85.896 666.144 86.6 665.696 87.224C665.264 87.832 664.632 88.312 663.8 88.664C662.984 89.016 662.032 89.192 660.944 89.192Z"

          fill="black"

        />



        <path

          d="M681.503 82.088C681.503 82.472 681.479 82.872 681.431 83.288H672.143C672.207 84.12 672.471 84.76 672.935 85.208C673.415 85.64 673.999 85.856 674.687 85.856C675.711 85.856 676.423 85.424 676.823 84.56H681.191C680.967 85.44 680.559 86.232 679.967 86.936C679.391 87.64 678.663 88.192 677.783 88.592C676.903 88.992 675.919 89.192 674.831 89.192C673.519 89.192 672.351 88.912 671.327 88.352C670.303 87.792 669.503 86.992 668.927 85.952C668.351 84.912 668.063 83.696 668.063 82.304C668.063 80.912 668.343 79.696 668.903 78.656C669.479 77.616 670.279 76.816 671.303 76.256C672.327 75.696 673.503 75.416 674.831 75.416C676.127 75.416 677.279 75.688 678.287 76.232C679.295 76.776 680.079 77.552 680.639 78.56C681.215 79.568 681.503 80.744 681.503 82.088ZM677.303 81.008C677.303 80.304 677.063 79.744 676.583 79.328C676.103 78.912 675.503 78.704 674.783 78.704C674.095 78.704 673.511 78.904 673.031 79.304C672.567 79.704 672.279 80.272 672.167 81.008H677.303Z"

          fill="black"

        />



        <path

          d="M690.674 89.192C689.954 89.192 689.362 88.984 688.898 88.568C688.45 88.136 688.226 87.608 688.226 86.984C688.226 86.344 688.45 85.808 688.898 85.376C689.362 84.944 689.954 84.728 690.674 84.728C691.378 84.728 691.954 84.944 692.402 85.376C692.866 85.808 693.098 86.344 693.098 86.984C693.098 87.608 692.866 88.136 692.402 88.568C691.954 88.984 691.378 89.192 690.674 89.192ZM690.674 79.424C689.954 79.424 689.362 79.216 688.898 78.8C688.45 78.368 688.226 77.84 688.226 77.216C688.226 76.576 688.45 76.04 688.898 75.608C689.362 75.176 689.954 74.96 690.674 74.96C691.378 74.96 691.954 75.176 692.402 75.608C692.866 76.04 693.098 76.576 693.098 77.216C693.098 77.84 692.866 78.368 692.402 78.8C691.954 79.216 691.378 79.424 690.674 79.424Z"

          fill="black"

        />



        <g filter="url(#filter0_ii_569_3109)">

          <rect x="69" y="149" width="1721" height="215" rx="20" fill="white" />

        </g>



        <g filter="url(#filter1_ii_569_3109)">

          <rect x="700" y="55" width="1061" height="52" rx="26" fill="white" />

        </g>



        <g filter="url(#filter2_ii_569_3109)">

          <rect x="141" y="55" width="90" height="52" rx="10" fill="white" />

        </g>



        <g filter="url(#filter3_d_569_3109)">

          <rect x="237" y="55" width="24" height="52" rx="12" fill="white" />

        </g>



        <path

          d="M247.373 62.2785C248.17 61.1618 249.83 61.1618 250.627 62.2785L256.741 70.8375C257.687 72.1613 256.74 74 255.114 74H242.886C241.26 74 240.313 72.1613 241.259 70.8375L247.373 62.2785Z"

          fill="#64748B"

        />



        <path

          d="M247.336 99.5039C248.128 100.691 249.872 100.691 250.664 99.5038L256.927 90.1094C257.813 88.7803 256.86 87 255.263 87H242.737C241.14 87 240.187 88.7803 241.073 90.1094L247.336 99.5039Z"

          fill="#64748B"

        />



        <path

          d="M108.592 72.152V89H104.488V72.152H108.592ZM117.878 72.152C119.654 72.152 121.206 72.504 122.534 73.208C123.862 73.912 124.886 74.904 125.606 76.184C126.342 77.448 126.71 78.912 126.71 80.576C126.71 82.224 126.342 83.688 125.606 84.968C124.886 86.248 123.854 87.24 122.51 87.944C121.182 88.648 119.638 89 117.878 89H111.566V72.152H117.878ZM117.614 85.448C119.166 85.448 120.374 85.024 121.238 84.176C122.102 83.328 122.534 82.128 122.534 80.576C122.534 79.024 122.102 77.816 121.238 76.952C120.374 76.088 119.166 75.656 117.614 75.656H115.67V85.448H117.614ZM136.01 89.192C135.29 89.192 134.698 88.984 134.234 88.568C133.786 88.136 133.562 87.608 133.562 86.984C133.562 86.344 133.786 85.808 134.234 85.376C134.698 84.944 135.29 84.728 136.01 84.728C136.714 84.728 137.29 84.944 137.738 85.376C138.202 85.808 138.434 86.344 138.434 86.984C138.434 87.608 138.202 88.136 137.738 88.568C137.29 88.984 136.714 89.192 136.01 89.192ZM136.01 79.424C135.29 79.424 134.698 79.216 134.234 78.8C133.786 78.368 133.562 77.84 133.562 77.216C133.562 76.576 133.786 76.04 134.234 75.608C134.698 75.176 135.29 74.96 136.01 74.96C136.714 74.96 137.29 75.176 137.738 75.608C138.202 76.04 138.434 76.576 138.434 77.216C138.434 77.84 138.202 78.368 137.738 78.8C137.29 79.216 136.714 79.424 136.01 79.424Z"

          fill="black"

        />



        <defs>

          <filter

            id="filter0_ii_569_3109"

            x="68"

            y="148"

            width="1723"

            height="217"

            filterUnits="userSpaceOnUse"

            colorInterpolationFilters="sRGB"

          >

            <feFlood floodOpacity="0" result="BackgroundImageFix" />

            <feBlend

              mode="normal"

              in="SourceGraphic"

              in2="BackgroundImageFix"

              result="shape"

            />

            <feColorMatrix

              in="SourceAlpha"

              type="matrix"

              values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0"

              result="hardAlpha"

            />

            <feOffset dx="1" dy="1" />

            <feGaussianBlur stdDeviation="2" />

            <feComposite

              in2="hardAlpha"

              operator="arithmetic"

              k2="-1"

              k3="1"

            />

            <feColorMatrix

              type="matrix"

              values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.25 0"

            />

            <feBlend

              mode="normal"

              in2="shape"

              result="effect1_innerShadow_569_3109"

            />

            <feColorMatrix

              in="SourceAlpha"

              type="matrix"

              values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0"

              result="hardAlpha"

            />

            <feOffset dx="-1" dy="-1" />

            <feGaussianBlur stdDeviation="2" />

            <feComposite

              in2="hardAlpha"

              operator="arithmetic"

              k2="-1"

              k3="1"

            />

            <feColorMatrix

              type="matrix"

              values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.25 0"

            />

            <feBlend

              mode="normal"

              in2="effect1_innerShadow_569_3109"

              result="effect2_innerShadow_569_3109"

            />

          </filter>



          <filter

            id="filter1_ii_569_3109"

            x="698"

            y="53"

            width="1065"

            height="56"

            filterUnits="userSpaceOnUse"

            colorInterpolationFilters="sRGB"

          >

            <feFlood floodOpacity="0" result="BackgroundImageFix" />

            <feBlend

              mode="normal"

              in="SourceGraphic"

              in2="BackgroundImageFix"

              result="shape"

            />

            <feColorMatrix

              in="SourceAlpha"

              type="matrix"

              values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0"

              result="hardAlpha"

            />

            <feOffset dx="2" dy="2" />

            <feGaussianBlur stdDeviation="2" />

            <feComposite

              in2="hardAlpha"

              operator="arithmetic"

              k2="-1"

              k3="1"

            />

            <feColorMatrix

              type="matrix"

              values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.25 0"

            />

            <feBlend

              mode="normal"

              in2="shape"

              result="effect1_innerShadow_569_3109"

            />

            <feColorMatrix

              in="SourceAlpha"

              type="matrix"

              values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0"

              result="hardAlpha"

            />

            <feOffset dx="-2" dy="-2" />

            <feGaussianBlur stdDeviation="2" />

            <feComposite

              in2="hardAlpha"

              operator="arithmetic"

              k2="-1"

              k3="1"

            />

            <feColorMatrix

              type="matrix"

              values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.25 0"

            />

            <feBlend

              mode="normal"

              in2="effect1_innerShadow_569_3109"

              result="effect2_innerShadow_569_3109"

            />

          </filter>



          <filter

            id="filter2_ii_569_3109"

            x="139"

            y="53"

            width="94"

            height="56"

            filterUnits="userSpaceOnUse"

            colorInterpolationFilters="sRGB"

          >

            <feFlood floodOpacity="0" result="BackgroundImageFix" />

            <feBlend

              mode="normal"

              in="SourceGraphic"

              in2="BackgroundImageFix"

              result="shape"

            />

            <feColorMatrix

              in="SourceAlpha"

              type="matrix"

              values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0"

              result="hardAlpha"

            />

            <feOffset dx="-2" dy="-2" />

            <feGaussianBlur stdDeviation="2" />

            <feComposite

              in2="hardAlpha"

              operator="arithmetic"

              k2="-1"

              k3="1"

            />

            <feColorMatrix

              type="matrix"

              values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.25 0"

            />

            <feBlend

              mode="normal"

              in2="shape"

              result="effect1_innerShadow_569_3109"

            />

            <feColorMatrix

              in="SourceAlpha"

              type="matrix"

              values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0"

              result="hardAlpha"

            />

            <feOffset dx="2" dy="2" />

            <feGaussianBlur stdDeviation="2" />

            <feComposite

              in2="hardAlpha"

              operator="arithmetic"

              k2="-1"

              k3="1"

            />

            <feColorMatrix

              type="matrix"

              values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.25 0"

            />

            <feBlend

              mode="normal"

              in2="effect1_innerShadow_569_3109"

              result="effect2_innerShadow_569_3109"

            />

          </filter>



          <filter

            id="filter3_d_569_3109"

            x="233"

            y="51"

            width="32"

            height="60"

            filterUnits="userSpaceOnUse"

            colorInterpolationFilters="sRGB"

          >

            <feFlood floodOpacity="0" result="BackgroundImageFix" />

            <feColorMatrix

              in="SourceAlpha"

              type="matrix"

              values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0"

              result="hardAlpha"

            />

            <feOffset />

            <feGaussianBlur stdDeviation="2" />

            <feComposite in2="hardAlpha" operator="out" />

            <feColorMatrix

              type="matrix"

              values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.25 0"

            />

            <feBlend

              mode="normal"

              in2="BackgroundImageFix"

              result="effect1_dropShadow_569_3109"

            />

            <feBlend

              mode="normal"

              in2="effect1_dropShadow_569_3109"

              result="shape"

            />

          </filter>

        </defs>

      </svg>



      {/* Tableau des entreprises : proportions et alignement de la maquette */}
      <div
        className="absolute overflow-hidden rounded-[18px] border border-[#D6D6D6] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.08)]"
        style={{ left: "90px", top: "163px", width: "1679px", height: "185px", boxSizing: "border-box" }}
      >
        {/* En-tête unique : le compteur est dans la même ligne que les colonnes */}
        <div className="absolute left-[12px] right-[12px] top-[6px] h-[38px] overflow-hidden rounded-[10px] border border-[#E1E1E1] bg-white">
          <table className="h-full w-full table-fixed border-collapse text-center">
            <thead className="text-[16px] leading-[20px] font-bold text-black">
              <tr className="h-[38px]">
                <th className="w-[18%] border-r border-[#94A3B8] px-3 font-bold">ID</th>
                <th className="w-[25%] border-r border-[#94A3B8] px-3 font-bold">Nom de l’entreprise</th>
                <th className="w-[27%] border-r border-[#94A3B8] px-3 font-bold">Secteur</th>
                <th className="w-[30%] px-3 font-bold">Pays</th>
              </tr>
            </thead>
          </table>
        </div>

        <div className="absolute left-[12px] right-[12px] top-[45px] bottom-[6px] overflow-auto">
          <table className="w-full table-fixed border-collapse text-center text-[16px] leading-[20px]">
            <colgroup>
              <col className="w-[18%]" />
              <col className="w-[25%]" />
              <col className="w-[27%]" />
              <col className="w-[30%]" />
            </colgroup>
            <tbody className="text-black">
              {entreprises.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-3 text-center text-[13px] text-slate-500">
                    {erreur || "Chargement des entreprises ou aucune donnée disponible."}
                  </td>
                </tr>
              ) : (
                entreprises.map((entreprise) => {
                  const selectionnee = entrepriseSelectionnee?.id_ent === entreprise.id_ent;
                  return (
                    <tr
                      key={entreprise.id_ent}
                      onClick={() => selectionnerEntreprise(entreprise.id_ent)}
                      aria-selected={selectionnee}
                      className={`h-[40px] border-b border-[#94A3B8] transition-colors ${
                        selectionnee ? "bg-blue-50" : "bg-white hover:bg-blue-50/60"
                      }`}
                    >
                      <td className="px-3 py-[5px] font-normal tabular-nums">{entreprise.id_ent}</td>
                      <td className="truncate px-3 py-[5px] font-normal" title={entreprise.nom_ent}>
                        {entreprise.nom_ent}
                      </td>
                      <td className="truncate px-3 py-[5px]" title={entreprise.secteur ?? "Non renseigné"}>
                        {entreprise.secteur || "Non renseigné"}
                      </td>
                      <td className="relative truncate px-3 py-[5px]" title={entreprise.pays ?? "Non renseigné"}>
                        {entreprise.pays || "Non renseigné"}
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            selectionnerEntreprise(entreprise.id_ent);
                          }}
                          className="absolute right-0 top-1/2 -translate-y-1/2 rounded-[8px] bg-[#315CDE] px-[12px] py-[5px] text-[12px] leading-[16px] font-semibold text-black shadow-sm hover:bg-[#244BC4]"
                        >
                          sélectionner
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="absolute right-[24px] top-[17px] z-20 rounded-full border border-[#0050FF] bg-white px-[12px] py-[1px] text-[12px] leading-[16px] font-medium text-black">
          Total : {totalEntreprises}
        </div>
      </div>

      {erreur && (
        <span className="sr-only" role="status">
          {erreur}
        </span>
      )}

      {/* Input ID positionné exactement sur filter2 */}

      <input

        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        value={idEnt}
        onChange={(event) => modifierId(event.target.value)}
        aria-label="Identifiant de l'entreprise"
        className="absolute bg-transparent border-none outline-none text-black font-medium px-2"

        style={{

          left: "141px",

          top: "55px",

          width: "90px",

          height: "52px",

        }}

      />



      {/* Boutons flèches séparés (Haut et Bas) positionnés exactement sur filter3 */}

      <div

        className="absolute flex flex-col"

        style={{

          left: "237px",

          top: "55px",

          width: "24px",

          height: "52px",

        }}

      >

        <button

          type="button"

          onClick={() => parcourirEntreprises(1)}

          className="w-full h-1/2 cursor-pointer bg-transparent border-none outline-none"

        />

        <button

          type="button"

          onClick={() => parcourirEntreprises(-1)}

          className="w-full h-1/2 cursor-pointer bg-transparent border-none outline-none"

        />

      </div>



      {/* Input Company Name positionné exactement sur filter1 */}

      <input

        type="text"
        value={entrepriseSelectionnee?.nom_ent ?? ""}
        readOnly
        aria-label="Nom de l'entreprise sélectionnée"
        title={
          entrepriseSelectionnee
            ? `${entrepriseSelectionnee.nom_ent} — ${entrepriseSelectionnee.secteur ?? "Secteur non renseigné"} — ${entrepriseSelectionnee.pays ?? "Pays non renseigné"}`
            : "Sélectionnez une entreprise avec son ID ou les flèches"
        }
        className="absolute bg-transparent border-none outline-none text-black font-medium px-4"

        style={{

          left: "700px",

          top: "55px",

          width: "1061px",

          height: "52px",

        }}

      />

    </div>

  );

}


