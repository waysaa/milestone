import {createContext,useContext} from 'react';
// Product tabs retain mounted worlds, but only the visible product may advance.
export const ProductActivityContext=createContext(true);
export const useProductActive=()=>useContext(ProductActivityContext);
