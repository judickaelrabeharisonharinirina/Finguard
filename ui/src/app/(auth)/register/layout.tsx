import { Metadata } from "next";
import logo from "@assets/LOGO.png"
export const metadata: Metadata = {
  title:{
    default :"Inscription | Financial Guardian",
    template: "%s | Authentification",
  },
  description :"Page d'inscription pour les nouveaux utilisateurs",
  icons : logo.src

}
const navlink = [{
  name:'Register', href :'/register'}
  ,{
    name:'Login', href : '/login'
  },{
    name:'Fogot Password', href:'/forgot'
  },];
export default function RegisterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    
    <div>
      {children}
    </div>
  );
}