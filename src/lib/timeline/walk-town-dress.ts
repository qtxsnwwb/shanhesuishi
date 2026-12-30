/** 街市衣装沿用各朝底衣，外层来自 npc_drape.py 和 npc_coats.py。所有变形都在绑姿完成，近景、远景、影子共用。 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Kit } from './walk-kit';
import type { Figure } from './walk-people';

const patterns = { han: 10, jin: 20, tang: 30, song: 40, yuan: 50, ming: 60, ao: 70, qi: 80 };
type Pattern = keyof typeof patterns;

export function dresses(original: Figure, era: Pattern, layers: Kit | null): Figure[] {
  const options: Figure[] = [];
  const count = 3;
  for (let i=0; i<count; i++) {
    const outer = layers?.parts[String(i)], light = layers?.parts[i+'~far'];
    if (!outer || !light) continue;
    const parts = { ...original.kit.parts, outer, 'outer~far': light };
    const extra = { ...original.kit.extra, gown: patterns[era]+i };
    options.push({ ...original, name: original.name+'#'+i, kit:{parts, extra} });
  }
  return options.length ? options : [original];
}

// npc_coats.py 中每个包的 0、1 号裁片贴本朝衣身，2 号贴劳动短衣。
// 清代长衫、马褂、劳动短衣已经分开，每件各有两种搭配。
const coats = { han:110, jin:120, tang:130, song:140, yuan:150, ming:160, pao:170, ma:180, duan:190 };
type Coat = keyof typeof coats;
export function menswear(original: Figure, era: Coat, layers: Kit | null, short?: Figure | null): Figure[] {
  const code = coats[era];
  const suits: Figure[] = [];
  for (let i=0; i<(code>=170 ? 2 : 3); i++) {
    const body = i===2 ? short : original;
    const outer = layers?.parts[String(i)], light = layers?.parts[i+'~far'];
    if (!body || !outer || !light) continue;
    const parts: Kit['parts'] = { ...body.kit.parts, outer, 'outer~far': light };
    // 披衫和便服露出发髻。短衣保留布巾，冠帽从自己的衣身贴图取色。
    if ((i===1 && code<170 && era!=='tang') || (i===2 && (era==='jin' || era==='tang' || era==='ming'))) {
      delete parts.hat;
      delete parts['hat~far'];
    }
    const extra = { ...body.kit.extra, gown: code+i };
    suits.push({ ...body, name:original.name+'#'+i, kit:{parts,extra} });
  }
  return suits.length ? suits : [original];
}

// 分别调下摆放量、垂袖长度。袖口以手腕为轴，手掌和下身走路的关节不移位。
const tailoring: Record<number, [number, number]> = {
  110:[.08,.94], 111:[.15,.74], 120:[.11,1.14], 121:[.18,1.23],
  130:[.065,1], 131:[-.045,1], 140:[.025,.81], 141:[.092,1.11],
  150:[.156,1], 151:[.048,1], 160:[.118,1.16], 161:[.17,.83],
};
function fitCoat(g: THREE.BufferGeometry, style: number, shoes?: Uint8Array) {
  const p=g.getAttribute('position'), bone=g.getAttribute('bone'), uv=g.getAttribute('uv');
  const smooth=THREE.MathUtils.smoothstep;
  const short=style%10===2 || style>=190;
  const [hem, cuff]=tailoring[style] ?? [0,1];
  const pleats=style===150 || style===152 || style===162;
  for (let i=0;i<p.count;i++) {
    let x=p.getX(i), y=p.getY(i), z=p.getZ(i);
    if (shoes?.[i]) continue;
    // 清代大襟往穿衣人的右侧走，马褂纽扣沿 people_qing.py 的旧扣眼排布。
    if (style===170 && uv.getX(i)>1.5) {
      const row=Math.round((1.382-y)/.047);
      const t=-.48-.219*row+.285*((uv.getX(i)-9.04)/.92-.5);
      const radius=1/Math.hypot(Math.sin(t)/.169,Math.cos(t)/.126);
      x=radius*Math.sin(t);
      z=radius*Math.cos(t);
    }
    if (style===180 && uv.getX(i)>1.5) {
      const row=Math.round((1.342-y)/.118);
      y+=.07+.008*row;
      z-=.013+.019*(row===0 ? 1 : 0);
    }
    if (style===190 && uv.getX(i)>1.5) y+=.034;
    // 元、明短袍侧衩给迈步的膝盖让位，后摆也放出同样的松量。
    if ((style===152 || style===162) && uv.getX(i)>1.5 && y<.85) {
      const k=1-smooth(y,.49,.85);
      z+=.05*k*Math.tanh(19*z);
      x*=1+.088*k;
    }
    // 晋衫的中带系在两襟里面，腰绦在外面，避免细褶上露出断续的腰带。
    if (style===121 && Math.floor(uv.getX(i))===3) {
      const tuck=.136*smooth(Math.abs(x),.012,.043);
      x*=1-tuck;
      z*=1-tuck;
    }
    if (style===122 && Math.floor(uv.getX(i))===5) {
      // 披巾在喉口收短，领角落在肩上。
      const top=smooth(y,1.23,1.44);
      y+=.094*(1-top)*(1-smooth(Math.abs(x),.015,.115));
      z*=.97;
    }
    const arm=bone.getX(i)>=3 && bone.getX(i)<=6;
    if (arm) {
      const drop=Math.max(0,.993-.3*(.18-z)-y);
      const weight=smooth(drop,.018,.13)*(cuff-1);
      y-=drop*weight;
      x*=1+.33*weight;
    } else if (y<.956 && style<170) {
      // 短衣不牵扯裤腿，长袍不挪鞋底。元代和明代的褶从腰下放出。
      const outer = uv.getX(i)>1.5;
      const reach = short ? Number(outer) : smooth(Math.hypot(x,z),.124,.174)*smooth(y,.046,.105);
      const spread = 1-smooth(y,.18,.956);
      const angle = Math.atan2(x,z);
      const side = style===162 ? smooth(Math.abs(x),.073,.14) : 1;
      const fold = pleats ? .027*Math.cos(22*angle)*side*smooth(y,.21,.38) : 0;
      x*=1+reach*(hem*spread+fold);
      z*=1+reach*(hem*spread*.75+fold);
      if (style===120 || style===121) {
        // 鞋头与下摆相交的地方略微提起。脚踝与鞋的骨骼不参与。
        const lower=1-smooth(y,.085,.31);
        y+=.047*lower;
      }
    }
    p.setXYZ(i,x,y,z);
  }
  return g;
}

const sweep: Record<number, number> = {
  10:.03, 11:.17, 12:-.07, 20:.10, 21:.18, 22:.02, 30:.10, 31:-.05, 32:.21,
  40:-.07, 41:.005, 42:.14, 50:-.06, 51:-.08, 52:.12, 60:.14, 61:.03, 62:.19, 71:.06, 72:.09, 81:.06,
};
const sleeves: Record<number, number> = {
  10:.87, 11:.68, 12:1.11, 20:1.09, 21:1.17, 22:.72, 40:.78, 41:.62, 42:1.09,
  50:.65, 51:.84, 52:1.28, 60:1.11, 61:.68, 62:.88,
};

/** 原衣另缝的飘带与唐装披帛是独立的布片。按共用位置连起 UV 接缝，
 *  只去掉由新衣带取代的整片，近远两级都不在袖子上裁洞。 */
function removeTies(g: THREE.BufferGeometry, style: number, count: number, shoes?: Uint8Array) {
  const p=g.getAttribute('position'), index=g.index!;
  const parent=Int32Array.from({length:count},(_,i)=>i);
  function root(i:number) {
    while (parent[i]!==i) { parent[i]=parent[parent[i]]; i=parent[i]; }
    return i;
  }
  const at=new Map<string,number>();
  for (let i=0;i<count;i++) {
    const key=p.getX(i)+'|'+p.getY(i)+'|'+p.getZ(i);
    const same=at.get(key);
    if (same===undefined) at.set(key,i);
    else parent[i]=same;
  }
  for (let i=0;i<index.count;i+=3) {
    const a=index.getX(i);
    if (a>=count) continue;
    const r=root(a);
    parent[root(index.getX(i+1))]=r;
    parent[root(index.getX(i+2))]=r;
  }
  const groups=new Map<number, THREE.Box3>(), pt=new THREE.Vector3();
  for (let i=0;i<count;i++) {
    const r=root(i);
    if (!groups.has(r)) groups.set(r,new THREE.Box3());
    groups.get(r)!.expandByPoint(pt.fromBufferAttribute(p,i));
  }
  // 鞋头与袍摆共用腿骨。按独立连通片识别鞋，防止提起下摆时连鞋尖一起抬高。
  if (shoes) {
    for (let i=0;i<count;i++) {
      const {min,max}=groups.get(root(i))!;
      if (min.y<.25 && max.y<.8) shoes[i]=1;
    }
  }
  const discard=new Set<number>();
  for (const [r,{min,max}] of groups) {
    const shawl = (style===31 || style===32) && max.x>.245 && min.x<-.245;
    const tie = min.x>-.068 && max.x<.068 && min.z>.066 && max.y<1.24 && min.y>.42;
    if (shawl || tie) discard.add(r);
  }
  if (!discard.size) return;
  const keep:number[]=[];
  for (let i=0;i<index.count;i+=3) {
    const a=index.getX(i);
    if (a>=count || !discard.has(root(a))) keep.push(a,index.getX(i+1),index.getX(i+2));
  }
  g.setIndex(keep);
}

export function sew(figure: Figure, far: string) {
  const {parts,extra}=figure.kit;
  const style=Number(extra.gown);
  const base=parts['body'+far], outer=parts['outer'+far];
  if (!outer || !style) return base;
  const g=mergeGeometries([base, outer]);
  if (!g) return base;
  const count=base.getAttribute('position').count;
  const shoes=style>=110 && style<170 ? new Uint8Array(count) : undefined;
  if (style<70 || shoes) removeTies(g,style,count,shoes);
  if (style>=110) return fitCoat(g,style,shoes);
  const p=g.getAttribute('position'), bone=g.getAttribute('bone'), load=g.getAttribute('load');
  const smooth=THREE.MathUtils.smoothstep;
  const start=base.getAttribute('position').count;
  const uv=g.getAttribute('uv');
  const flare=sweep[style] ?? 0, cuff=sleeves[style] ?? 1;
  for (let i=0; i<p.count; i++) {
    let x=p.getX(i), y=p.getY(i), z=p.getZ(i);
    if (i>=start) {
      // 外衣让出袖窿。领缘沿斜肩上收，肩饰在两侧留出更多宽度。
      const part=Math.floor(uv.getX(i));
      const cloud=style===52 || style===72;
      if (y>1.08 && part!==4 && part!==6 && style!==30 && style!==32) {
        const shoulder=smooth(y,1.10,1.38), side=smooth(Math.abs(x),.045,.175);
        const upper=smooth(uv.getY(i),.69,1);
        const cap=cloud ? .14 : .27;
        x*=1-cap*shoulder*side;
        y+=upper*shoulder*(.018+.010*side);
        z*=1-.10*upper*shoulder;
      }
      // 前身留松量，腰围两侧收进手臂内缘，避免宽腰封兜住袖子。
      if (y>.925 && y<1.28) {
        const waist=smooth(y,.925,.96)*(1-smooth(y,1.21,1.28));
        x*=1-.111*waist*smooth(Math.abs(x),.082,.162);
      }
      if ((style===70 || style===72) && y<.8) {
        // 袄下摆的截面比裙褶薄，滚边贴在直身袄上。
        const a=Math.atan2(x,z);
        const r=1/Math.hypot(Math.sin(a)/.171,Math.cos(a)/.125);
        x=r*Math.sin(a); z=r*Math.cos(a); y-=.149;
      }
    }
    const arm = bone.getX(i)>=3 && bone.getX(i)<=6;
    if (arm) {
      // 沿小臂下沿改变垂袖深度，掌心、指尖与袖口的上缘保留。
      const hanging=Math.max(0, 1.032-.30*(.195-z)-y);
      const amount=smooth(hanging,.012,.13)*(load.getX(i)+load.getY(i));
      y -= hanging*(cuff-1)*amount;
      x *= 1+(cuff-1)*.46*amount;
    } else if (y<.96 && style!==72) {
      const lower = 1-smooth(y,.10,.94);
      const k=lower*smooth(Math.hypot(x,z),.12,.167);
      const fold=style>=60 && style<70 ? Math.cos(32*Math.atan2(x,z))*.024*smooth(Math.abs(x),.10,.18) : 0;
      x *= 1+k*(flare+fold);
      z *= 1+k*(flare*.69+fold);
    }
    p.setXYZ(i,x,y,z);
  }
  return g;
}
