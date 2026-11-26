import * as valley from './valley.js';
import * as river from './medieval/river.js';
export const ground=(t,x,z)=>t.kind==='medieval'?river.ground(t,x,z):valley.ground(t,x,z);
export const bankDistance=(t,x,z)=>t.kind==='medieval'?river.bankDistance(t,x,z):valley.bankDistance(t,x,z);
export const bankWidth=(t,x)=>t.kind==='medieval'?river.bankWidth(t,x):valley.bankWidth(t,x);
export const stream=(t,x)=>t.kind==='medieval'?river.stream(t,x):valley.stream(t,x);
