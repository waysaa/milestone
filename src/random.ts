export function random(seed:number){let state=seed>>>0;return()=>{state+=0x6d2b79f5;let n=state;n=Math.imul(n^(n>>>15),n|1);n^=n+Math.imul(n^(n>>>7),n|61);return((n^(n>>>14))>>>0)/4294967296;};}
export function hash(value:string){let n=2166136261;for(let i=0;i<value.length;i++){n^=value.charCodeAt(i);n=Math.imul(n,16777619);}return n>>>0;}
export function shuffled<T>(array:readonly T[],seed:number){const result=[...array],r=random(seed);for(let i=result.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[result[i],result[j]]=[result[j],result[i]];}return result;}
