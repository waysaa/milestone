/** Retired exploration bookmarks return to the confirmed town without touching saves. */
export function canonicalTownLink(url:URL):string|null{
 const retiredPath=['/character','/character/','/original-3d.html'].includes(url.pathname);
 const retiredQuery=url.searchParams.get('product')==='character'||url.searchParams.get('style')==='original'||url.searchParams.get('worlds')==='retained';
 if(!retiredPath&&!retiredQuery)return null;
 const target=new URL(url);target.pathname='/';
 for(const key of ['product','style','worlds'])target.searchParams.delete(key);
 return target.href;
}
