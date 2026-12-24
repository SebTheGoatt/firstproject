// Loads every model, texture and sound with real progress, in parallel.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
export const MODELS='raptor dilo allo trex trike stego anky bronto rockA rockB rockC'.split(' ');
const IMG='rock bark leather s_leaf dino_scales_n dino_hide_n'.split(' ');
export async function loadAssets(tick,aniso=4){
 const A={glb:{},img:{},tex:{}},L=new GLTFLoader();const cib=self.createImageBitmap;self.createImageBitmap=undefined;/* embedded textures load through <img>: hosted pages may not fetch blob: addresses */let n=0;const N=MODELS.length+IMG.length,t=()=>tick(++n/N);
 await Promise.all([...MODELS.map(async k=>{A.glb[k]=await L.loadAsync('assets/models/'+(k.startsWith('rock')?'':'dino_')+k+'.glb');t()}),
  ...IMG.map(k=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>{A.img[k]=i;t();ok()};i.onerror=()=>no(new Error('image '+k));i.src='assets/tex/'+k+'.webp'}))]);
 self.createImageBitmap=cib;
 for(const k of IMG){if(k.startsWith('s_'))continue;const x=A.tex[k]=new T.Texture(A.img[k]);x.wrapS=x.wrapT=T.RepeatWrapping;x.anisotropy=aniso;if(!k.endsWith('_n'))x.colorSpace=T.SRGBColorSpace;if(k.startsWith('sky')){x.wrapT=T.ClampToEdgeWrapping}x.needsUpdate=true}
 return A}
export {PROFILES as TIERS} from './platform.js';
