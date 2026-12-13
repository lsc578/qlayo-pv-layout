import {describe,expect,it} from 'vitest';
import {autoLayout} from './auto-layout';
import {parseWorkspace} from './workspace-file';
import {defaultModule} from './domain';
import {newRoof} from './roof-project';
import {equalGableSpans} from './pitched-roof';
import type {WorkspaceFile} from './workspace-file';

const roof={width:20,depth:40};
const spans=equalGableSpans(roof,'z',2,15);
const base={
 portrait:true,tilt:0,edge:.2,ridgeEdge:.2,gap:.02,maxColumns:100,tableRows:3,wallHeight:0,rowGap:.6,alignment:'center' as const,
 pitch:{kind:'gable' as const,axis:'z' as const,high:-1 as const,percent:15,eave:3.5,spans},
 module:{...defaultModule,kind:'standard' as const},
};

describe('per-slope rows and start',()=>{
 it('uses a different connected-row count for the four slopes',()=>{
  const r=autoLayout(roof,[],{...base,sideTableRows:[1,3,2,1]});
  const rows=r.arrays.map(a=>a.rows);
  expect(rows).toContain(1);expect(rows).toContain(2);expect(rows).toContain(3);
  expect(rows.every(v=>[1,2,3].includes(v))).toBe(true);
 });

 it('falls back to span rows then global rows for slope entries',()=>{
  const global=autoLayout(roof,[],{...base,tableRows:3});
  const fallback=autoLayout(roof,[],{...base,tableRows:3,sideTableRows:[0,0,0,0],sideStarts:[null,null,null,null]});
  expect(fallback.arrays.map(a=>[a.x,a.z,a.rows])).toEqual(global.arrays.map(a=>[a.x,a.z,a.rows]));
  const span=autoLayout(roof,[],{...base,tableRows:3,spanTableRows:[1,4],sideTableRows:[0,0,0,0]});
  expect(span.arrays.map(a=>a.rows)).toEqual(autoLayout(roof,[],{...base,tableRows:3,spanTableRows:[1,4]}).arrays.map(a=>a.rows));
 });

 it('shifts a slope band when a start is picked',()=>{
  const before=autoLayout(roof,[],{...base,sideTableRows:[1,1,1,1]});
  const after=autoLayout(roof,[],{...base,sideTableRows:[1,1,1,1],sideStarts:[-14,null,null,null]});
  const slopeBefore=before.arrays.find(a=>a.z<-10)!;
  const slopeAfter=after.arrays.find(a=>a.z<-10)!;
  expect(slopeAfter.z).toBeLessThan(slopeBefore.z);
 });

 it('a picked start never swallows the per-slope row count',()=>{
  // The 5th slope (span 3 lower, z 8..16). With a start picked near the eave,
  // changing rows must still change the layout instead of always yielding one row.
  const roof3={width:20,depth:48},spans3=equalGableSpans(roof3,'z',3,15);
  const base3={...base,pitch:{...base.pitch,spans:spans3}};
  const rowsFor=(rows:number)=>autoLayout(roof3,[],{...base3,sideTableRows:[0,0,0,0,rows,0],sideStarts:[null,null,null,null,11,null]});
  const one=rowsFor(1),two=rowsFor(2),three=rowsFor(3);
  expect(one.arrays.some(a=>a.z>=7&&a.z<=17&&a.rows===1)).toBe(true);
  expect(two.arrays.some(a=>a.z>=7&&a.z<=17&&a.rows===2)).toBe(true);
  expect(three.arrays.some(a=>a.z>=7&&a.z<=17&&a.rows===3)).toBe(true);
  const layout=(r:typeof one)=>r.arrays.map(a=>[a.x.toFixed(3),a.z.toFixed(3),a.rows]);
  expect(layout(one)).not.toEqual(layout(two));
  expect(layout(two)).not.toEqual(layout(three));
 });

 it('rejects invalid slope settings',()=>{
  expect(()=>autoLayout(roof,[],{...base,sideTableRows:[7]})).toThrow();
  expect(()=>autoLayout(roof,[],{...base,sideStarts:['x' as never]})).toThrow();
  expect(()=>autoLayout(roof,[],{...base,sideStarts:[999]})).toThrow();
 });

 it('round-trips slope settings through the saved project file',()=>{
  const r={...newRoof(),roof,layoutOptions:{...base,sideTableRows:[1,2,3,1],sideStarts:[-12,null,5,null]}};
  const file:WorkspaceFile={version:3,name:'slope',roofs:[r],activeId:r.id,solarHour:9,backgroundColor:'#f0f1f2',groundColor:'#e4e6e7'};
  const saved=JSON.stringify(file);
  expect(parseWorkspace(saved).roofs[0].layoutOptions.sideTableRows).toEqual([1,2,3,1]);
  expect(parseWorkspace(saved).roofs[0].layoutOptions.sideStarts).toEqual([-12,null,5,null]);
  expect(()=>parseWorkspace(JSON.stringify({...file,roofs:[{...r,layoutOptions:{...base,sideTableRows:[9]}}]}))).toThrow();
 });

 it('opens projects saved with null holes from sparse per-slope arrays',()=>{
  // Writing index 4 into an empty array used to produce [,,,,2]; JSON turns the holes into null.
  const r={...newRoof(),roof,layoutOptions:{...base,sideTableRows:[null,null,null,null,2,null] as never,sideStarts:[null,null,null,null,11,null]}};
  const file:WorkspaceFile={version:3,name:'slope',roofs:[r],activeId:r.id,solarHour:9,backgroundColor:'#f0f1f2',groundColor:'#e4e6e7'};
  const reopened=parseWorkspace(JSON.stringify(file));
  expect(reopened.roofs[0].layoutOptions.sideTableRows?.[4]).toBe(2);
  expect(()=>autoLayout(roof,[],{...base,...reopened.roofs[0].layoutOptions})).not.toThrow();
  expect(()=>parseWorkspace(JSON.stringify({...file,roofs:[{...r,layoutOptions:{...base,sideTableRows:[9]}}]}))).toThrow();
 });
});
