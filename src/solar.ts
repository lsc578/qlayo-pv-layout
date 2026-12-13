// Winter-solstice declination by hemisphere, true solar time; default is legacy Beijing.
// Coordinates: X east, Y up, Z south. Geometric sun (no refraction).
const radians = (v: number) => v * Math.PI / 180;
export function winterSun(hour: number, latitude=39.9) {
  const lat = radians(latitude), dec = radians(latitude<0?23.44:-23.44), h = radians((hour - 12) * 15);
  return {
    x: -Math.cos(dec) * Math.sin(h),
    y: Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(h),
    z: Math.sin(lat) * Math.cos(dec) * Math.cos(h) - Math.cos(lat) * Math.sin(dec),
  };
}
const endpoint = winterSun(9);
// For this fixed latitude/date and interval, |east/up| and south/up are
// bounded by their endpoint values. The rectangular bound also covers noon.
export const shadowRatios = { east: Math.abs(endpoint.x / endpoint.y), north: endpoint.z / endpoint.y };
export type SunRay={x:number;y:number;z:number};
export type ShadowRays=readonly SunRay[]&{readonly envelopes?:readonly (readonly SunRay[])[];readonly custom?:boolean};
const winterRayCache=new Map<number,ShadowRays>();
const winterEnvelopeMinutes=10;
/** True solar time 09:00–15:00 sampled every 1 minute, grouped into tight projective envelopes. */
export function winterRays(latitude=39.9):ShadowRays{
  const key=Math.round(latitude*1e6);
  const cached=winterRayCache.get(key);
  if(cached)return cached;
  const raw=Array.from({length:361},(_,i)=>winterSun(9+i/60,latitude)).filter(s=>s.y>1e-6);
  const envelopes:SunRay[][]=[];
  for(let i=0;i<raw.length;i+=winterEnvelopeMinutes){
    const end=Math.min(raw.length-1,i+winterEnvelopeMinutes);
    const slice=raw.slice(i,end+1);
    if(slice.length===1&&envelopes.length)continue;
    envelopes.push(slice.map(s=>({x:s.x/s.y,y:1,z:s.z/s.y})));
    if(end===raw.length-1)break;
  }
  const rays:ShadowRays=envelopes.length?Object.assign(raw,{envelopes}):raw;
  if(winterRayCache.size>=32)winterRayCache.delete(winterRayCache.keys().next().value!);
  winterRayCache.set(key,rays);
  return rays;
}
export function recommendedGap(length: number, tilt: number, azimuth: number, latitude?:number,customRays?:ShadowRays) {
  const yaw = radians(180 - azimuth);
  const rays=customRays??(latitude===undefined?undefined:winterRays(latitude));
  const ratio = rays?Math.max(0,...rays.map(s=>Math.abs((Math.sin(yaw)*s.x+Math.cos(yaw)*s.z)/s.y))):Math.abs(Math.sin(yaw))*shadowRatios.east+Math.abs(Math.cos(yaw))*shadowRatios.north;
  // Conservative for any azimuth; round upwards to centimetres.
  return Math.ceil(length * Math.sin(radians(tilt)) * ratio * 100) / 100;
}
