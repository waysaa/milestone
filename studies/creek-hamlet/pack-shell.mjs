import {readFileSync} from 'node:fs';

export function packEraScene(html,bundle){
  const shell=readFileSync(new URL('source/era-shell.js',import.meta.url),'utf8');
  const entry='<script type="module">if(!window.townEraShell)import(\'./viewer.js\');</script>';
  // Either run the shared shell or start its single active renderer, also offline.
  return html.replace(/<script src="[^"]*era-shell\.js" data-scene="(\w+)" data-home="[^"]*"><\/script>/,
    (_,era)=>'<script data-scene="'+era+'" data-home="../index.html">'+shell+'</script>')
    .replace(entry,()=>'<script>if(!window.townEraShell){'+bundle.replaceAll('</script','<\\/script')+'}</script>');
}
