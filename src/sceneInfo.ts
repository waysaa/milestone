import type {SceneryItem} from './woodland';
import {FLOWER_NAMES} from './garden.ts';
const TREE_NAMES=['阔叶乔木','层冠乔木','白桦','圆冠乔木','青叶乔木','垂柳','高松','圆冠松','矮冠乔木','细叶乔木','粉樱','海棠','玉兰','金桂'];
export function sceneryName(item:SceneryItem){return item.botany==='flower'?FLOWER_NAMES[item.species]??'林间野花':TREE_NAMES[item.species]??'林间乔木';}
