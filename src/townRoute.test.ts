import test from 'node:test';
import assert from 'node:assert/strict';
import {canonicalTownLink} from './townRoute.ts';

test('exploration bookmarks return to the pixel town and retain unrelated URL state',()=>{
 for(const path of ['/character','/character/','/original-3d.html','/?product=character','/?style=original','/?worlds=retained']){
  const url=new URL(path,'http://127.0.0.1:41831');url.searchParams.set('sample','main-village');url.hash='view';
  assert.equal(canonicalTownLink(url),'http://127.0.0.1:41831/?sample=main-village#view');
 }
 assert.equal(canonicalTownLink(new URL('http://127.0.0.1:41831/')),null);
});
