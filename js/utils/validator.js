import { go } from '../routes/routes.js';
import { toast } from "../components/toast.component.js";

const userValidator = JSON.parse( localStorage.getItem('usuario'));

export function userAccess(){
    if(userValidator.user != "administrador"){
        console.log(userValidator.user);
        
        go("produtos")
        toast("Sem Permissão", "warning");
    }
}