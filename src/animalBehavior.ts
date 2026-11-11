import {random} from './random.ts';
export type AnimalBehavior='idle'|'walk'|'lower'|'feed'|'raise'|'rest';
export type AnimalProfile={speed:number;stride:number;nightActivity:number;dayActivity:number;crepuscular?:boolean;contact:number};
const profile=(speed:number,stride:number,nightActivity:number,contact:number,crepuscular=false):AnimalProfile=>({speed,stride,nightActivity,dayActivity:.48,contact,crepuscular});
export const ANIMAL_PROFILES:Record<string,AnimalProfile>={
 sheep:profile(.32,.46,.08,.31),pig:profile(.29,.39,.09,.31),chicken:profile(.32,.36,.045,.19),cow:profile(.34,.58,.07,.46),
 horse:profile(.48,.72,.12,.43),donkey:profile(.39,.61,.11,.35),dog:profile(.43,.57,.25,.26),deer:profile(.44,.68,.25,.33,true),
 fox:profile(.4,.55,.74,.26),wolf:profile(.44,.66,.69,.33),duck:profile(.24,.31,.055,.21),rabbit:profile(.32,.39,.28,.2,true),
 goose:profile(.27,.37,.06,.26),crane:profile(.3,.62,.08,.24),
};
export function animalProfile(kind:string){return ANIMAL_PROFILES[kind]??ANIMAL_PROFILES.sheep;}
export function animalWalkingChance(kind:string,hour:number,rain:number){const p=animalProfile(kind),night=hour<5.5||hour>19.5,dusk=(hour>4.5&&hour<8)||(hour>16.5&&hour<20.5);return(p.crepuscular&&dusk?.72:night?p.nightActivity:p.dayActivity)*(rain>.8?.18:1);}
/** A whole-body authored transition, independent of frame rate and renderer. */
export function quietAnimalBehavior(kind:string,seed:number,cycle:number,hour:number):{behavior:AnimalBehavior;seconds:number}{
 const r=random(seed+cycle*173),night=hour<5.5||hour>19.5;
 return night&&r()>animalProfile(kind).nightActivity+.2?{behavior:'rest',seconds:5+r()*8}:{behavior:'lower',seconds:.65+r()*.2};
}
export function nextQuietAnimalBehavior(behavior:AnimalBehavior,seed:number):{behavior:AnimalBehavior;seconds:number}{
 const r=random(seed);return behavior==='lower'?{behavior:'feed',seconds:2.4+r()*3.3}:behavior==='feed'?{behavior:'raise',seconds:.65+r()*.2}:{behavior:'idle',seconds:2+r()*3};
}
