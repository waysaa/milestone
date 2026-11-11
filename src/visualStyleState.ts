export type VisualStyle='pixel'|'original';
export const ORIGINAL_3D_PATH='/original-3d.html';

/** Old explicit 3D bookmarks open the independent page. Saved preferences are retired. */
export function legacyOriginal3DLink(url:URL):string|null{
 if(!['/','/index.html'].includes(url.pathname)||url.searchParams.get('style')!=='original'||url.searchParams.get('product')==='character')return null;
 const target=new URL(ORIGINAL_3D_PATH,url);target.search=url.search;target.searchParams.delete('style');target.hash=url.hash;return target.href;
}
