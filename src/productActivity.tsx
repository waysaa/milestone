import {createContext,useContext} from 'react';
// A host may suspend a village; background visibility also guards its clock.
export const ProductActivityContext=createContext(true);
export const useProductActive=()=>useContext(ProductActivityContext);
