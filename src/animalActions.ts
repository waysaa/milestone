export type AnimalActionState={walking:boolean;night:boolean;feeding:boolean};
// Exporters add repeated armature prefixes. Match the complete semantic name;
// substring matching "eat" also matches "Death".
export function selectAnimalAction(names:readonly string[],state:AnimalActionState){
 const find=(allowed:readonly string[])=>allowed.flatMap(name=>names.filter(n=>n.split('|').at(-1)!.toLowerCase()===name.toLowerCase()))[0];
 const idle=find(['Idle','Idle_2','Idle_Headlow','Idle_2_HeadLow']);
 if(state.walking)return find(['Walk','WalkSlow','Run','Gallop'])??idle;
 if(state.night)return find(['Sleep','Sleeping','Sit','Rest'])??idle;
 if(state.feeding)return find(['Eating','Idle_Eating','Graze','Grazing','Drink','Drinking','Idle_Peck','Peck'])??idle;
 return idle;
}
