import type {ThreeEvent} from '@react-three/fiber';

// Only objects with selection handlers expose the pointing cursor. Dragging
// remains owned by the shared camera and always takes precedence.
const hover=(event:ThreeEvent<PointerEvent>)=>{
 const canvas=event.nativeEvent.target as HTMLCanvasElement;
 canvas.dataset.sceneHover='true';
 if(canvas.style.cursor!=='grabbing')canvas.style.cursor='pointer';
};
export const scenePointer={onPointerOver:hover,onPointerMove:hover,onPointerOut:(event:ThreeEvent<PointerEvent>)=>{
 const canvas=event.nativeEvent.target as HTMLCanvasElement;
 delete canvas.dataset.sceneHover;
 if(canvas.style.cursor!=='grabbing')canvas.style.cursor='grab';
}};
