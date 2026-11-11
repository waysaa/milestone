import {useEffect,useState} from 'react';
import {App} from './App';
import {MainVillageApp} from './MainVillageApp';
import {CharacterDemo} from './CharacterDemo';
import './characterDemo.css';
type Product='town'|'character';
const currentProduct=():Product=>location.pathname.replace(/\/$/,'')==='/character'||new URLSearchParams(location.search).get('product')==='character'?'character':'town';
export function ProductDemo(){
 const[product,setProduct]=useState(currentProduct);
 useEffect(()=>{const pop=()=>setProduct(currentProduct());addEventListener('popstate',pop);return()=>removeEventListener('popstate',pop);},[]);
 return <div className="product-demo" data-product={product}>{product==='character'?<CharacterDemo active/>:<section className="product-town">{new URLSearchParams(location.search).get('worlds')==='retained'?<App/>:<MainVillageApp/>}</section>}</div>;
}
