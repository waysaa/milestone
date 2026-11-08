import {EXPANSION_GOODS} from './expansionCatalog.ts';
export type Goods='grain'|'vegetables'|'fish'|'water'|'flour'|'meal'|'clay'|'pottery'|'fiber'|'cloth'|'tools'|'wood'|'stone'|'charcoal'|'pigment'|'honey'|'salt'|'drink'|'basket'|'rope'|'hide'|'mat'|'fruit'|'nuts'|'mushrooms'|keyof typeof EXPANSION_GOODS;
export type Cargo={kind:Goods;amount:number};
export const GOODS_NAMES:Record<Goods,string>={...EXPANSION_GOODS,grain:'谷物',vegetables:'蔬菜',fish:'河鱼',water:'清水',flour:'谷粉',meal:'食物',clay:'陶泥',pottery:'陶器',fiber:'草纤维',cloth:'织物',tools:'石器',wood:'柴薪',stone:'石料',charcoal:'木炭',pigment:'赭石颜料',honey:'蜂蜜',salt:'盐晶',drink:'果酿',basket:'藤篮',rope:'草绳',hide:'处理好的兽皮',mat:'芦苇席',fruit:'果实',nuts:'榛果',mushrooms:'菌菇'};
