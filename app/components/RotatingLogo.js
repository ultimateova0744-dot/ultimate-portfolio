'use client';
import {useEffect,useRef} from 'react';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

export default function RotatingLogo({model}){
 const host=useRef(null);
 useEffect(()=>{
  const root=host.current;if(!root)return;
  let renderer,frame,observer,controls,disposed=false;
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(34,1,.1,100);camera.position.set(0,0,7.8);
  try{renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});}catch{return;}
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.8));
  renderer.setClearColor(0x000000,0);renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;
  root.appendChild(renderer.domElement);
  scene.add(new THREE.AmbientLight(0x9edcff,2.2));
  const key=new THREE.DirectionalLight(0xffffff,3.1);key.position.set(-3,4,6);scene.add(key);
  const rim=new THREE.PointLight(0x00aaff,35,12);rim.position.set(3,1,-3);scene.add(rim);
  const group=new THREE.Group();scene.add(group);
  controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.06;controls.enablePan=false;controls.enableZoom=false;controls.autoRotate=true;controls.autoRotateSpeed=.72;
  const resize=()=>{const w=root.clientWidth||500,h=root.clientHeight||520;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();};
  observer=new ResizeObserver(resize);observer.observe(root);resize();
  const modelUrl=typeof model==='string'?model:model?.url;
  if(modelUrl){
   const loader=new GLTFLoader();
   const onLoad=gltf=>{
    if(disposed)return;
    const object=gltf.scene;
    const box=new THREE.Box3().setFromObject(object);
    const size=box.getSize(new THREE.Vector3());
    const center=box.getCenter(new THREE.Vector3());
    const longest=Math.max(size.x,size.y,size.z)||1;
    const scale=4.2/longest;
    object.scale.setScalar(scale);
    object.position.set(-center.x*scale,-center.y*scale,-center.z*scale);
    group.add(object);
    camera.position.set(0,0,7.8);
    controls.update();
   };
   const onError=error=>console.error('3D logo model failed to load:',error);
   if(modelUrl.endsWith('.gz')){
    fetch(modelUrl).then(response=>{if(!response.ok)throw new Error('Logo asset request failed');return response.arrayBuffer();})
     .then(bytes=>new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
     .then(bytes=>loader.parse(bytes,'/',onLoad,onError)).catch(onError);
   }else loader.load(modelUrl,onLoad,undefined,onError);
  }
  const animate=()=>{if(disposed)return;frame=requestAnimationFrame(animate);controls?.update();renderer.render(scene,camera);};
  animate();
  return()=>{disposed=true;cancelAnimationFrame(frame);observer?.disconnect();controls?.dispose();scene.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material.dispose();}});renderer.dispose();if(renderer.domElement.parentNode===root)root.removeChild(renderer.domElement);};
 },[model]);
 return <div className="logo-stage" ref={host} aria-label="Interactive rotating Ultimate 3D logo" role="img"/>;
}
