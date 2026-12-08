import {gunzipSync} from 'three/addons/libs/fflate.module.js';

export async function readModelBytes(url){
  const response=await fetch(url,{headers:{Accept:'model/gltf-binary'}});
  if(!response.ok)throw Error('模型读取失败');
  const bytes=new Uint8Array(await response.arrayBuffer());
  // HTTP servers may supply Content-Encoding: gzip. Browsers already decode that response.
  return bytes[0]===0x1f&&bytes[1]===0x8b?gunzipSync(bytes):bytes;
}
