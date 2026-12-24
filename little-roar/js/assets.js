// Loads every model, texture and sound with real progress, in parallel.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
export const MODELS='raptor dilo allo trex trike stego anky bronto fern flower pachira rockA rockB rockC log stump'.split(' ');
const IMG='grass forest rock sand ash grass_n forest_n rock_n sand_n ash_n bark palmbark bark_n leather leather_n s_fir s_leaf s_frond s_grass s_grass2 sky_day sky_dusk'.split(' ');
export async function loadAssets(tick,aniso=4){
 const A={glb:{},img:{},tex:{}},L=new GLTFLoader();let n=0;const N=MODELS.length+IMG.length,t=()=>tick(++n/N);
 await Promise.all([...MODELS.map(async k=>{A.glb[k]=await L.loadAsync('assets/models/'+k+'.glb');t()}),
  ...IMG.map(k=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>{A.img[k]=i;t();ok()};i.onerror=()=>no(new Error('image '+k));i.src='assets/tex/'+k+'.webp'}))]);
 for(const k of IMG){if(k.startsWith('s_'))continue;const x=A.tex[k]=new T.Texture(A.img[k]);x.wrapS=x.wrapT=T.RepeatWrapping;x.anisotropy=aniso;if(!k.endsWith('_n'))x.colorSpace=T.SRGBColorSpace;if(k.startsWith('sky')){x.wrapT=T.ClampToEdgeWrapping}x.needsUpdate=true}
 return A}
export const TIERS={
 low:{name:'low',pr:.8,shadow:1024,shadowR:34,grass:3600,trees:1300,rocks:420,view:330,tex:512,aniso:2,bloom:false,msaa:0,dinos:18},
 medium:{name:'medium',pr:1,shadow:2048,shadowR:48,grass:9000,trees:2200,rocks:650,view:480,tex:1024,aniso:4,bloom:true,msaa:0,dinos:26},
 high:{name:'high',pr:1.5,shadow:2048,shadowR:58,grass:17000,trees:3000,rocks:850,view:680,tex:1024,aniso:8,bloom:true,msaa:4,dinos:32}};
