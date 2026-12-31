'use client';
import {useEffect,useRef} from 'react';
import * as THREE from 'three';
export default function RotatingLogo({logo}) {
 const host=useRef(null);
 useEffect(()=>{
  const root=host.current;if(!root)return;
  let renderer,frame,observer,disposed=false;
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(34,1,.1,100);camera.position.set(0,0,7.8);
  try{renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});}catch{return;}
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  renderer.setClearColor(0x000000,0);renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
  root.appendChild(renderer.domElement);
  scene.add(new THREE.AmbientLight(0x9edcff,2.2));
  const key=new THREE.DirectionalLight(0xffffff,3.1);key.position.set(-3,4,6);scene.add(key);
  const rim=new THREE.PointLight(0x00aaff,35,12);rim.position.set(3,1,-3);scene.add(rim);
  const group=new THREE.Group();scene.add(group);
  const backing=new THREE.Mesh(new THREE.BoxGeometry(4.25,4.75,.18),new THREE.MeshPhysicalMaterial({color:0x06203d,metalness:.82,roughness:.22,clearcoat:1}));
  group.add(backing);
  const edge=new THREE.Mesh(new THREE.BoxGeometry(4.28,4.78,.045),new THREE.MeshBasicMaterial({color:0x168edc}));edge.position.z=-.105;group.add(edge);
  const loader=new THREE.TextureLoader();loader.setCrossOrigin('anonymous');
  const src=logo||'/ultimate-emblem.svg';
  const texture=loader.load(src,tex=>{tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=renderer.capabilities.getMaxAnisotropy();},undefined,()=>{});
  texture.colorSpace=THREE.SRGBColorSpace;
  const mat=new THREE.MeshBasicMaterial({map:texture,transparent:true,side:THREE.DoubleSide,depthWrite:false});
  const front=new THREE.Mesh(new THREE.PlaneGeometry(4.22,4.72),mat);front.position.z=.115;group.add(front);
  const backTexture=texture.clone();backTexture.repeat.x=-1;backTexture.offset.x=1;const backMat=new THREE.MeshBasicMaterial({map:backTexture,transparent:true,side:THREE.DoubleSide,depthWrite:false});
  const back=new THREE.Mesh(new THREE.PlaneGeometry(4.22,4.72),backMat);back.position.z=-.115;back.rotation.y=Math.PI;group.add(back);
  group.rotation.y=-.24;
  const clock=new THREE.Clock();
  const resize=()=>{const w=root.clientWidth||500,h=root.clientHeight||520;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();};
  observer=new ResizeObserver(resize);observer.observe(root);resize();
  const animate=()=>{if(disposed)return;frame=requestAnimationFrame(animate);const t=clock.getElapsedTime();group.rotation.y=t*.39-.24;group.position.y=Math.sin(t*.8)*.075;renderer.render(scene,camera);};
  animate();
  return()=>{disposed=true;cancelAnimationFrame(frame);observer?.disconnect();texture.dispose();backTexture.dispose();scene.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material.dispose();}});renderer.dispose();if(renderer.domElement.parentNode===root)root.removeChild(renderer.domElement);};
 },[logo]);
 return <div className="logo-stage" ref={host} aria-label="Ultimate 3D logo rotating through a complete 360 degree turn" role="img"/>;
}