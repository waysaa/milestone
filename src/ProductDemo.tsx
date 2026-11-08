import {useEffect,useRef,useState,type KeyboardEvent} from 'react';
import {App} from './App';
import {MainVillageApp} from './MainVillageApp';
import {CharacterDemo} from './CharacterDemo';
import {ProductActivityContext} from './productActivity';
import './characterDemo.css';
type Product='town'|'character';
export function ProductDemo(){
 const[product,setProduct]=useState<Product>(()=>new URLSearchParams(location.search).get('product')==='character'?'character':'town');
 const[townVisited,setTownVisited]=useState(product==='town'),[characterVisited,setCharacterVisited]=useState(product==='character');
 const mainVillage=useRef(new URLSearchParams(location.search).get('sample')==='main-village');
 const choose=(next:Product)=>{if(next==='town')setTownVisited(true);else setCharacterVisited(true);setProduct(next);const url=new URL(location.href);if(next==='character')url.searchParams.set('product',next);else url.searchParams.delete('product');history.replaceState(null,'',url);};
 useEffect(()=>{const pop=()=>{const next=new URLSearchParams(location.search).get('product')==='character'?'character':'town';setProduct(next);if(next==='town')setTownVisited(true);else setCharacterVisited(true);};addEventListener('popstate',pop);return()=>removeEventListener('popstate',pop);},[]);
 const key=(event:KeyboardEvent<HTMLButtonElement>)=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){event.preventDefault();const next=event.key==='Home'?'town':event.key==='End'?'character':product==='town'?'character':'town';choose(next);document.getElementById(`product-tab-${next}`)?.focus();}};
 return <div className="product-demo" data-product={product}>
  <nav className="product-tabs" role="tablist" aria-label="切换体验">{(['town','character'] as const).map(value=><button key={value} id={`product-tab-${value}`} role="tab" aria-selected={product===value} aria-controls={`product-panel-${value}`} tabIndex={product===value?0:-1} onKeyDown={key} onClick={()=>choose(value)}>{value==='town'?'小镇':'人物'}<span>{value==='town'?'持续生活':'一点点变好'}</span></button>)}</nav>
  <section id="product-panel-town" role="tabpanel" aria-labelledby="product-tab-town" hidden={product!=='town'} inert={product!=='town'} className="product-town"><ProductActivityContext value={product==='town'}>{townVisited&&(mainVillage.current?<MainVillageApp/>:<App/>)}</ProductActivityContext></section>
  <section id="product-panel-character" role="tabpanel" aria-labelledby="product-tab-character" hidden={product!=='character'}>{characterVisited&&<CharacterDemo active={product==='character'}/>}</section>
 </div>;
}
