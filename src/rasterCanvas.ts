/** The same static artwork compositor runs in a document or a worker. */
export function rasterCanvas():HTMLCanvasElement{
 return typeof document==='undefined'?new OffscreenCanvas(1,1) as unknown as HTMLCanvasElement:document.createElement('canvas');
}
