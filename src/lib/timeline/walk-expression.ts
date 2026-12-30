// 与 heads.py 的 EYE_AT 和 portrait_form 对齐。绑定姿势为米，局部计算用毫米。
type Lead = 'girl' | 'swords';
type Patch = [string, string];

export function glance(id: Lead): Patch {
  const sweet = id === 'girl';
  return ['#include <uv_vertex>', `#include <uv_vertex>
    if (min(uv.x, uv.y) > .905) {
      float t = mod(uTime * ${sweet ? '.93' : '1.06'}, 11.6);
      float side = smoothstep(1.40,1.49,t) - smoothstep(2.30,2.46,t);
      float down = smoothstep(4.8,4.92,t) - smoothstep(5.46,5.6,t);
      float back = smoothstep(8.21,8.34,t) - smoothstep(9.5,9.64,t);
      vec2 shift = vec2(1.38,-.12)*side + vec2(.37,-.68)*down + vec2(-1.07,.25)*back;
      shift.x *= ${sweet ? '-1.0' : '1.0'};
      vMapUv = clamp(vMapUv - shift*(.09/26.), vec2(.906), vec2(.994));
    }`];
}

// 角膜、上下眼皮和独立的睫毛共用一条闭眼曲线。时钟为零时保持睁眼。
export function blink(id: Lead, lash: boolean): Patch {
  const sweet = id === 'girl';
  const move = lash ? `
      float tip = clamp((uv.y-.752)/.243, 0., 1.);
      transformed.y += .001*(seam - y - 3.9*tip)*closeEye;
      transformed.z += .0026*closeEye;` : `
      if (min(uv.x, uv.y) > .905) {
        transformed.z -= .005*closeEye;
        transformed.y += .001*(seam-y)*closeEye;
      } else {
        // 上眼皮沿眼球滑下。只平移睑缘，保留睫根纹理，眉毛及眼下不动。
        float arch = pow(max(0., sin(3.14159*a)), .69);
        float top = seam + ${sweet ? '10.05' : '8.85'}*arch;
        float bottom = seam - ${sweet ? '1.55' : '1.28'}*arch;
        float upper = smoothstep(bottom, max(bottom+.01,top), y);
        float shift = mix(max(seam-y,0.), min(seam-y,0.), upper);
        shift = clamp(shift, seam-top-.9, seam-bottom+.7);
        float fade = (1.-smoothstep(1.,10.,max(y-top,bottom-y)))
                   * smoothstep(.046,.061,position.z)
                   * smoothstep(10.,15.,x)*(1.-smoothstep(43.,48.,x));
        transformed.y += .001*shift*fade*closeEye;
        transformed.z += .0012*fade*closeEye;
      }`;
  return ['#include <begin_vertex>', `#include <begin_vertex>
    float phase = mod(uTime, ${sweet ? '9.56' : '8.48'});
    float dt = min(abs(phase - ${sweet ? '3.16' : '2.34'}), abs(phase - ${sweet ? '7.2' : '6.88'}));
    if (dt < .14 ${lash ? '&& min(uv.x,uv.y) > .75' : ''}) {
      float closeEye = 1. - smoothstep(.021,.14,dt);
      float x = abs(position.x)*1000., y = position.y*1000. - 1592.;
      float a = clamp(${sweet ? '(x-15.2)/28.1' : '(x-13.2)/29.2'},0.,1.);
      float seam = ${sweet ? 'mix(-8.72,-7.38,a) - 1.55' : 'mix(-6.25,-2.91,a) - 1.25'}*sin(3.14159*a);
      ${move}
    }`];
}
