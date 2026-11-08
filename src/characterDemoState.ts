export const CHARACTER_STEPS=[
 {title:'家徒四壁',detail:'风从窗洞钻进来，先给他添件衣服。',next:'穿上破半袖',person:0,room:'empty'},
 {title:'有件上衣了',detail:'半袖有点旧，至少不再光着膀子。',next:'穿上破裤子',person:1,room:'empty'},
 {title:'再添一条裤子',detail:'补丁不碍事，腿也暖和一点了。',next:'穿上破鞋',person:2,room:'empty'},
 {title:'终于不用赤脚了',detail:'鞋子虽然旧，也能挡住地上的凉气。',next:'添一张破床',person:3,room:'empty'},
 {title:'有地方睡了',detail:'屋里多了一张床，不过窗洞还漏着风。',next:'装上窗户',person:3,room:'bed'},
 {title:'风，终于挡住了',detail:'衣服、鞋子、床和窗都留下了。先从这里开始。',next:null,person:3,room:'window'},
] as const;
export type CharacterAction='next'|'back'|'reset';
export function characterStep(state:number,action:CharacterAction){
 const current=Math.max(0,Math.min(CHARACTER_STEPS.length-1,Math.trunc(state)));
 return action==='reset'?0:action==='next'?Math.min(CHARACTER_STEPS.length-1,current+1):Math.max(0,current-1);
}
export function shiverStrength(step:number){return [1,.82,.64,.46,.46,0][Math.max(0,Math.min(5,step))];}
