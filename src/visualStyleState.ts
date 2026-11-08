export const VISUAL_STYLE_TABS=[['pixel','远古 · 像素'],['original','原版 3D']] as const;
export type VisualStyle=typeof VISUAL_STYLE_TABS[number][0];
export const VISUAL_STYLE_KEY='little-worlds.visual-style.v1';

/** Retired links open the current Pixel world, never their former independent save. */
export function resolveVisualStyle(query:string|null,saved:string|null):VisualStyle{
 if(query==='original'||query==='pixel')return query;
 if(query==='wild'||query==='slime')return'pixel';
 return saved==='original'?'original':'pixel';
}
