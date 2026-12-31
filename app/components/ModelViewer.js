'use client';
import {useEffect,useRef} from 'react';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

export default function ModelViewer({src,className='model-viewer',label='Interactive 3D model'}){
 const host=useRef(null);
 useEffect(()=>{
  const root=host.current;if(!root||!src)return;
  let renderer,frame,observer,controls,modelRoot,disposed=false;
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(35,1,.01,1000);camera.position.set(0,0,6);
  try{
   renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
  }catch{return;}
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.8));
  renderer.setClearColor(0x000000,0);
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.15;
  root.appendChild(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xc9edff,0x10243a,2.1));
  const key=new THREE.DirectionalLight(0xffffff,3.2);key.position.set(-4,5,7);scene.add(key);
  const rim=new THREE.PointLight(0x14bfff,24,18);rim.position.set(4,1,-4);scene.add(rim);
  modelRoot=new THREE.Group();scene.add(modelRoot);
  controls=new OrbitControls(camera,renderer.domElement);
  controls.enableDamping=true;controls.dampingFactor=.06;controls.enablePan=false;controls.enableZoom=false;
  controls.autoRotate=true;controls.autoRotateSpeed=.85;
  const resize=()=>{const w=root.clientWidth||480,h=root.clientHeight||420;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();};
  observer=new ResizeObserver(resize);observer.observe(root);resize();
  const loader=new GLTFLoader();
  loader.load(src,gltf=>{
   if(disposed)return;
   const object=gltf.scene;
   const box=new THREE.Box3().setFromObject(object);
   const size=box.getSize(new THREE.Vector3());
   const center=box.getCenter(new THREE.Vector3());
   const longest=Math.max(size.x,size.y,size.z)||1;
   const scale=3.4/longest;
   object.scale.setScalar(scale);
   object.position.set(-center.x*scale,-center.y*scale,-center.z*scale);
   modelRoot.add(object);
   camera.position.set(0,0,Math.max(4.8,4.8));
   controls.target.set(0,0,0);controls.update();
  },undefined,error=>{console.error('3D model could not be loaded:',error);if(!disposed){const note=document.createElement('div');note.className='model-load-error';note.textContent='3D preview unavailable';root.appendChild(note);}});
  const animate=()=>{if(disposed)return;frame=requestAnimationFrame(animate);controls?.update();renderer.render(scene,camera);};
  animate();
  return()=>{
   disposed=true;cancelAnimationFrame(frame);observer?.disconnect();controls?.dispose();
   scene.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material.dispose();}});
   renderer.dispose();if(renderer.domElement.parentNode===root)root.removeChild(renderer.domElement);
   root.querySelectorAll('.model-load-error').forEach(n=>n.remove());
  };
 },[src]);
 return <div className={className} ref={host} role="img" aria-label={label}/>;
}
