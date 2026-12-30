/** 市集的围裙、腰包。用一个独立批次画近处的随身物，不为每个行人分配材质。 */
import * as THREE from 'three';
import { coat } from './walk-skin';
import { TOWN } from './walk-town';
import type { Stroller } from './walk-people';

function marketGear() {
  const xyz: number[] = [], indices: number[] = [], rgb: number[] = [], panel: number[] = [];
  const c = new THREE.Color();
  function vertex(x:number, y:number, z:number, part:number, tint:number) {
    xyz.push(x,y,z); c.setHex(tint); rgb.push(c.r,c.g,c.b); panel.push(part);
  }
  // 围裙上端绑在腰上，两道细滚边沿着下缘走，向下逐渐放宽。
  const levels = [1.043,1.022,1.014,.94,.85,.74,.63,.549,.541,.531,.523,.5];
  const across = 14;
  for (const [j,y] of levels.entries()) {
    const length = 1.04-y;
    for (let k=0;k<=across;k++) {
      const u = k/across*2-1;
      const fold = Math.cos(u*12)*(.003+length*.014);
      const rim = k===0 || k===across || j===0 || j===1 || j===8 || j===10;
      vertex(u*(.128+.064*length), y+length*.006*Math.cos(u*9), .139+.099*length-.046*u*u+fold, 0, rim ? 0xd8ba83 : 0x536975);
      const i=j*(across+1)+k;
      if (j && k) indices.push(i-across-2,i-1,i, i-across-2,i,i-across-1);
    }
  }
  // 荷包的收口、包身、珠扣和流苏。半径在结处收窄，背面压平贴衣。
  const rings = [[1.034,.006,0x6e4526],[.985,.004,0xc79c5e],[.977,.024,0xa06443],
    [.967,.017,0xe4ba6c],[.945,.042,0x993d30],[.91,.045,0x8e3829],[.893,.032,0x752c26],
    [.889,.029,0xf3c47e],[.877,.006,0x7c3430],[.868,.009,0x6b977e],[.858,.004,0xeeb46b],
    [.806,.011,0x902e23]];
  const first=panel.length;
  for (const [j,[y,r,tint]] of rings.entries()) {
    for (let k=0;k<10;k++) {
      const a=k*Math.PI/5;
      vertex(.106+r*Math.cos(a), y, .108+(1.04-y)*.15+r*.51*Math.sin(a), 1, tint);
      const i=first+j*10+k, next=first+j*10+(k+1)%10;
      if (j) indices.push(i-10,next-10,i, next-10,next,i);
    }
  }
  const geo=new THREE.InstancedBufferGeometry();
  geo.setIndex(indices); geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  geo.setAttribute('panel',new THREE.Float32BufferAttribute(panel,1));
  geo.computeVertexNormals();
  return geo;
}

export function makeTownGear(group: THREE.Group, most: number) {
  const geometry=marketGear();
  const town=new THREE.InstancedBufferAttribute(new Float32Array(most*4),4).setUsage(THREE.DynamicDrawUsage);
  const gait=new THREE.InstancedBufferAttribute(new Float32Array(most*4),4).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('town',town); geometry.setAttribute('gait',gait);
  const material=coat(new THREE.MeshStandardMaterial({side:THREE.DoubleSide,vertexColors:true,roughness:.86}), 'town-gear', {
    head:`varying float vPalette; attribute float panel; attribute vec4 gait; ${TOWN}`,
    pixel:'varying float vPalette;',
    vertex:[['#include <begin_vertex>',`
      vPalette = panel<.5 ? fract(town.z) : town.w;
      vec3 transformed = vec3(0.);
      bool apron = cutOf()==3.;
      if (apron == (panel<.5)) {
        vec3 p=position;
        if (apron) {
          float style = fract(town.z);
          float bottom = 1.-smoothstep(.49,1.042,p.y);
          float side = abs(p.x)/.16;
          p.x *= .86+.23*style;
          p.y += bottom*((style-.54)*.24 + (style<.36 ? .072*side*side : 0.));
          p.z += bottom*.014;
        } else {
          float drop = max(0.,1.029-p.y);
          p.x = .105 + (p.x-.105)*.77 + sin(gait.x)*drop*.10*gait.y;
          p.y += drop*.16;
          p.x *= town.w<.5 ? -1. : 1.;
          p.z += abs(sin(gait.x))*drop*.18*gait.y;
        }
        p.z += gait.z;
        p.y += gait.w;
        transformed = townShape(tailor(p));
        transformed.y += (abs(cos(gait.x))-.5)*.03*gait.y;
      }`]],
    paint:[['#include <color_fragment>', `#include <color_fragment>
      float shade = dot(diffuseColor.rgb,vec3(.30,.52,.18));
      if (vPalette<.25) diffuseColor.rgb=shade*vec3(1.33,.74,.48);
      else if (vPalette<.52) diffuseColor.rgb=shade*vec3(.55,.87,.72);
      else if (vPalette>.79) diffuseColor.rgb=shade*vec3(1.37,1.17,.80);`]],
  });
  const mesh=new THREE.InstancedMesh(geometry,material,most);
  mesh.frustumCulled=false; mesh.receiveShadow=true; mesh.count=0;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(mesh);
  return {
    begin() { mesh.count=0; },
    place(one: Stroller, traits: Float32Array, matrix: THREE.Matrix4, body: string, stride: number) {
      const cut=Math.floor(traits[2]);
      if (mesh.count>=most || (cut!==3 && (cut>1 || traits[2]-cut<.69))) return;
      const i=mesh.count++;
      mesh.setMatrixAt(i,matrix);
      town.set(traits,i*4);
      const ease = body.includes('tang') || body.includes('han') ? .013 : body.startsWith('qing/ao') || body.startsWith('qing/qi') ? -.008 : 0;
      const high = body.startsWith('people/woman-tang');
      const extra = body.includes('woman-') ? .019 : body.includes('#') ? .016 : 0;
      gait.setXYZW(i,one.phase,stride,ease+extra,high ? .142 : 0);
    },
    end() {
      mesh.visible=mesh.count>0;
      if (!mesh.visible) return;
      mesh.instanceMatrix.needsUpdate=town.needsUpdate=gait.needsUpdate=true;
    },
    dispose() { mesh.removeFromParent(); mesh.dispose(); geometry.dispose(); material.dispose(); },
  };
}
