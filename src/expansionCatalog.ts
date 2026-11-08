/** New uses with distinct authored structures, not palette variants. */
export const EXPANSION_GOODS={"net":"编结渔网","driedFish":"风干河鱼","shellfish":"贝蚌","kernels":"去壳果仁","oil":"坚果油","dough":"谷粉面坯","grainDrink":"谷饮","milk":"鲜乳","cheese":"凝乳酪","herbs":"药草","salve":"草药膏","sandals":"草鞋","bowls":"木碗","axeHeads":"石斧刃","axes":"装柄石斧","bamboo":"竹材","pipes":"竹水管","bark":"树皮片","containers":"树皮容器","mudBricks":"晾干泥坯","daub":"草泥","packFrame":"搬运背架"} as const;
type Zone='shore'|'craft'|'grove'|'pasture'|'fields'|'forest'|'rock';
type Role='shore'|'fiber'|'grain'|'garden'|'orchard'|'pasture'|'woodland'|'stone'|'civic';
const facility=(label:string,zone:Zone,role:Role,activity:string,radius:number,color:string,near:readonly string[],requires:readonly string[])=>({label,names:[label],zone,role,activity,radius,color,group:'building' as const,max:1,covered:true,near,requires,unlockAt:8});
export const EXPANSION_BUILDINGS={
fishingShelter:facility("岸钓棚","shore","shore","angle",1.1,"#927554",["waterSteps","fishingNet"],[]),
netMakingHut:facility("制补渔网棚","craft","fiber","net",1.1,"#9d9774",["ropeFrame","flax"],[]),
fishDryingHut:facility("通风晒鱼棚","craft","shore","prepareFish",1.05,"#ac936f",["fishingNet"],["fishingNet"]),
shellfishHut:facility("贝蚌采洗棚","shore","shore","sortShells",1.05,"#b4b49d",["waterSteps"],[]),
nutCrackingHut:facility("坚果开壳棚","craft","orchard","crack",1.05,"#9c7959",["hazel"],[]),
oilPressHut:facility("坚果榨油棚","craft","orchard","press",1.28,"#98744d",["nutCrackingHut"],["nutCrackingHut"]),
doughHut:facility("和面制坯棚","craft","grain","knead",1.12,"#b6a783",["grainMill","earthOven"],[]),
brewingHut:facility("谷饮酿制棚","craft","grain","brew",1.2,"#9e755c",["granary","pottery"],["pottery"]),
milkingHut:facility("挤乳棚","pasture","pasture","milk",1.3,"#ab9577",["cow","corral"],["cow","feeder","trough"]),
cheeseHut:facility("奶酪凝制棚","craft","pasture","strain",1.14,"#b7ae8e",["milkingHut"],["milkingHut"]),
salveHut:facility("草药膏调制棚","craft","garden","mixSalve",1.05,"#899577",["herbs","oilPressHut"],["herbs","oilPressHut"]),
sandalHut:facility("草鞋编制棚","craft","fiber","braid",1.04,"#b4a275",["flax","ropeFrame"],[]),
bowlHut:facility("木碗刻制棚","forest","woodland","carve",1.12,"#967252",["woodYard"],[]),
axeHut:facility("石斧装柄棚","rock","stone","haft",1.1,"#92927b",["toolHut","stoneQuarry"],[]),
bambooPipeHut:facility("竹管制器棚","grove","woodland","split",1.25,"#9caa72",["bamboo"],[]),
barkContainerHut:facility("树皮容器棚","forest","woodland","fold",1.08,"#bdad8d",["woodYard","ropeFrame"],[]),
brickDryingHut:facility("泥坯晾制棚","craft","stone","mold",1.3,"#b17c60",["clayPit"],[]),
daubHut:facility("草泥拌合棚","craft","stone","mixDaub",1.24,"#a88960",["clayPit","flax"],[]),
packFrameHut:facility("搬运背架棚","craft","woodland","assemble",1.15,"#9f805b",["woodYard","ropeFrame"],[]),
ferryShelter:facility("渡口候舟棚","shore","shore","waitBoat",1.22,"#a6a17a",["canoeLanding"],["canoeLanding"]),
} as const;
export type ExpansionKind=keyof typeof EXPANSION_BUILDINGS;
export const EXPANSION_KINDS=Object.keys(EXPANSION_BUILDINGS) as ExpansionKind[];
export function expansionBuilding(kind:string){return EXPANSION_BUILDINGS[kind as ExpansionKind];}
export const EXPANSION_ACTIVITY_NAMES={"angle":"抛线垂钓","net":"编结修补渔网","prepareFish":"挂晒翻理河鱼","sortShells":"采洗分拣贝蚌","crack":"敲壳分拣果仁","press":"压榨过滤果油","knead":"揉面整形","brew":"搅拌封存谷饮","milk":"蹲坐挤乳","strain":"滤乳压酪","mixSalve":"研拌草药膏","braid":"编制草鞋","carve":"刻削木碗","haft":"装柄绑扎石斧","split":"劈竹修管","fold":"折叠缝合树皮盒","mold":"压模脱坯","mixDaub":"踏拌草泥","assemble":"绑扎搬运背架","waitBoat":"候舟招呼来客"} as const;

