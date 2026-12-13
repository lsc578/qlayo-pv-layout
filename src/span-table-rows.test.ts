import {describe,expect,it} from 'vitest';
import {autoLayout} from './auto-layout';
import {parseWorkspace} from './workspace-file';
import {defaultModule} from './domain';
import {newRoof} from './roof-project';
import {equalGableSpans} from './pitched-roof';
import type {WorkspaceFile} from './workspace-file';

const base={
 portrait:true,tilt:0,edge:.2,ridgeEdge:.2,gap:.02,maxColumns:100,tableRows:4,wallHeight:0,rowGap:0,alignment:'center' as const,
 pitch:{kind:'gable' as const,axis:'z' as const,high:-1 as const,percent:15,eave:3.5,spans:equalGableSpans({width:20,depth:40},'z',2,15)},
 module:{...defaultModule,kind:'standard' as const},
};
const roof={width:20,depth:40};

describe('per-span table rows',()=>{
 it('applies a different connected-row count to each gable span',()=>{
  const single=autoLayout(roof,[],{...base,spanTableRows:[1,1]});
  const mixed=autoLayout(roof,[],{...base,spanTableRows:[2,4]} );
  expect(single.arrays.map(a=>a.rows).every(r=>r===1)).toBe(true);
  const rows=mixed.arrays.map(a=>a.rows);
  expect(rows).toContain(2);expect(rows).toContain(4);expect(rows.every(r=>r===2||r===4)).toBe(true);
 });
 it('falls back to the global value for zero or missing entries',()=>{
  const global=autoLayout(roof,[],{...base,tableRows:3});
  const fallback=autoLayout(roof,[],{...base,tableRows:3,spanTableRows:[0]} );
  expect(fallback.arrays.map(a=>a.rows)).toEqual(global.arrays.map(a=>a.rows));
 });
 it('rejects out-of-range per-span rows',()=>{
  expect(()=>autoLayout(roof,[],{...base,spanTableRows:[7]} )).toThrow();
  expect(()=>autoLayout(roof,[],{...base,spanTableRows:[-1]} )).toThrow();
 });
 it('round-trips per-span rows through the saved project file',()=>{
  const r={...newRoof(),roof,layoutOptions:{...base,spanTableRows:[2,3]}};
  const file:WorkspaceFile={version:3,name:'span-rows',roofs:[r],activeId:r.id,solarHour:9,backgroundColor:'#f0f1f2',groundColor:'#e4e6e7'};
  const saved=JSON.stringify(file);
  expect(parseWorkspace(saved).roofs[0].layoutOptions.spanTableRows).toEqual([2,3]);
  expect(()=>parseWorkspace(JSON.stringify({...file,roofs:[{...r,layoutOptions:{...base,spanTableRows:[9]}}]}))).toThrow();
 });
});
