import {riverX} from './terrain.ts';
import type {WorldElement} from './world.ts';
export function facingForElement(element:WorldElement,seed:number){return element.activity==='fish'?(element.x>riverX(element.z,seed)?-Math.PI/2:Math.PI/2):element.rotation;}
export function walkingOffset(t:number){const cycle=t*.7%3.2,forward=cycle<1.6,u=forward?cycle/1.6:2-cycle/1.6;return{z:(u-.5)*1.3,facing:forward?0:Math.PI};}
