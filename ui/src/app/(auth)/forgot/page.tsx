import ForgotPage from "@/src/components/other/forgot/interface";
import { Metadata } from "next";
export const metadata : Metadata ={
    title : {
        absolute : "Forgot Password",
    },
};
export default function forgot(){
    return( 
        <main><ForgotPage/></main>
    );
}