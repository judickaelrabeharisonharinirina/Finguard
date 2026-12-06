import { link } from "fs";
import Link from "next/link";
import { Metadata } from "next";
export const metadata: Metadata = {
  title:{
    default :"Financial Guarden AI",
    template: "%s | Authentification",
  },
  description :"Page d'authentification"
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