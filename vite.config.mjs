import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import {watchConfirmedPublic} from "./scripts/dev-confirmed-public.mjs";
import {fileURLToPath} from "node:url";
import {cpSync,mkdirSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {resolve} from "node:path";

const root=fileURLToPath(new URL('.',import.meta.url));
function confirmedPublic(){
  const target=resolve(root,'.vite/confirmed-public');rmSync(target,{recursive:true,force:true});mkdirSync(target,{recursive:true});
  for(const folder of ['pixel','illustrated','fonts','ui'])cpSync(resolve(root,'public',folder),resolve(target,folder),{recursive:true});
  const original=JSON.parse(readFileSync(resolve(root,'public/image-assets.json'),'utf8'));
  const images=original.images.filter(record=>(record.image.startsWith('/pixel/')||record.image.startsWith('/illustrated/medieval/')));
  const manifest={...original,images,bytesBefore:images.reduce((n,r)=>n+r.beforeBytes,0),bytesAfter:images.reduce((n,r)=>n+r.afterBytes,0)};
  writeFileSync(resolve(target,'image-assets.json'),JSON.stringify(manifest));return target;
}
function confirmedTown(){return {
  name:'confirmed-town-only',
  apply:'build',
  generateBundle(_options,bundle){
    const forbidden=/(?:\/src\/(?:Village|Atmosphere|CharacterDemo|ProductDemo|App)\.tsx$|\/node_modules\/(?:three|@react-three)\/)/;
    for(const chunk of Object.values(bundle))if(chunk.type==='chunk')for(const id of Object.keys(chunk.modules))if(forbidden.test(id))throw Error('探索内容进入了正式构建：'+id);
  }
};}

export default defineConfig(()=>{
 const publicDir=confirmedPublic();
 return {
  publicDir,
  build: {
    outDir: "dist/client",
    rollupOptions: {
      input: {
        town: fileURLToPath(new URL("./index.html", import.meta.url)),
      },
    },
  },
  optimizeDeps: {
    include: ["react", "react-dom/client"],
  },
  server: {
    host: "0.0.0.0",
    allowedHosts: ["terminal.local"],
    warmup: {
      clientFiles: ["./src/main.jsx"],
    },
  },
  plugins: [react(),confirmedTown(),watchConfirmedPublic(root,publicDir)],
 };
});
