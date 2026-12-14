import {MAX_PROJECT_PANELS} from './project-limits';
import {corners,initial,overlaps,validModule,defaultModule,type Obstacle,type Params,type PVArray} from './domain';
import {gableSpans,roofGradient,roofHeight,spanRidge,validPitch} from './pitched-roof';
import {polygonContains,type Footprint} from './polygon';
import type {LayoutOptions} from './auto-layout';
import {tx} from './i18n';

type Band={z:number;rows:number;depth:number;direction:1|-1};
type AxisSection={start:number;end:number};

/** Only a straight keep-out strip spanning the entire cross-roof dimension sets a new section. */
function axisSections(roof:Footprint,objects:Obstacle[],turned:boolean,axis:'x'|'z'):AxisSection[]{
 const halfAlong=(axis==='x'?(turned?roof.depth:roof.width):(turned?roof.width:roof.depth))/2;
 const halfCross=(axis==='x'?(turned?roof.width:roof.depth):(turned?roof.depth:roof.width))/2;
 const start=-halfAlong,end=halfAlong,tolerance=1e-6;
 const strips=objects.filter(o=>o.kind==='keepout').flatMap(object=>{
  const points=corners(object).map(p=>turned?{x:p.z,z:-p.x}:p);
  const alongValues=points.map(p=>p[axis]),crossValues=points.map(p=>p[axis==='x'?'z':'x']);
  const lo=Math.min(...alongValues),hi=Math.max(...alongValues);
  const cLo=Math.min(...crossValues),cHi=Math.max(...crossValues);
  if(cLo>-halfCross+tolerance||cHi<halfCross-tolerance)return [];
  if(!points.every(p=>(Math.abs(p[axis]-lo)<=tolerance||Math.abs(p[axis]-hi)<=tolerance)
   &&(Math.abs(p[axis==='x'?'z':'x']-cLo)<=tolerance||Math.abs(p[axis==='x'?'z':'x']-cHi)<=tolerance)))return [];
  return [{start:Math.max(start,lo),end:Math.min(end,hi)}];
 }).filter(strip=>strip.end-strip.start>tolerance).sort((a,b)=>a.start-b.start);
 const sections:AxisSection[]=[];
 let cursor=start;
 for(const strip of strips){
  if(strip.start>cursor+tolerance)sections.push({start:cursor,end:strip.start});
  cursor=Math.max(cursor,strip.end);
 }
 if(end>cursor+tolerance)sections.push({start:cursor,end});
 return sections;
}

export function standardPitchedLayout(roof:Footprint,objects:Obstacle[],o:LayoutOptions,neighborBlocked?:(array:Params)=>boolean){
 // ridge: setback at the ridge (gable) or the high side (single slope); o.edge: slope-direction eaves; o.ridgeDirectionEdge: gable ends.
 const p=o.pitch!,ridge=o.ridgeEdge??o.edge,endEdge=o.ridgeDirectionEdge??o.edge,m=o.module??defaultModule,rows=o.tableRows??1,limit=o.limit??MAX_PROJECT_PANELS;
 if(!validPitch(p,roof)||!validModule(m)||![roof.width,roof.depth,o.edge,ridge,endEdge,o.gap,o.rowGap??0].every(Number.isFinite)||roof.width<=0||roof.depth<=0||o.edge<0||ridge<0||endEdge<0||o.gap<0||(o.rowGap??0)<0||!Number.isInteger(rows)||rows<1||rows>6||!Number.isInteger(o.maxColumns)||o.maxColumns<1||o.maxColumns>100||!Number.isInteger(limit)||limit<0||limit>MAX_PROJECT_PANELS)throw new Error(tx('标准组件坡面布置参数无效'));
 const spanRows=o.spanTableRows,sideRows=o.sideTableRows,sideStarts=o.sideStarts;
 const sideEaveRows=o.sideEaveRows,sideRidgeRows=o.sideRidgeRows;
 // Null holes come from sparse arrays serialized to JSON; they mean "use the global setting".
 if(spanRows!==undefined&&(!Array.isArray(spanRows)||spanRows.length>20||spanRows.some(v=>v!=null&&(!Number.isInteger(v)||v<0||v>6))))throw new Error(tx('各跨连排数量无效'));
 if(sideRows!==undefined&&(!Array.isArray(sideRows)||sideRows.length>40||sideRows.some(v=>v!=null&&(!Number.isInteger(v)||v<0||v>6))))throw new Error(tx('各坡面连排数量无效'));
 const validSegmentRows=(a:number[]|undefined)=>a===undefined||(Array.isArray(a)&&a.length<=40&&a.every(v=>v!=null&&Number.isInteger(v)&&v>=0&&v<=6));
 if(!validSegmentRows(sideEaveRows)||!validSegmentRows(sideRidgeRows))throw new Error(tx('气楼上下坡面连排数量无效'));
 if(sideStarts!==undefined&&(!Array.isArray(sideStarts)||sideStarts.length>40||sideStarts.some(v=>v!=null&&(!Number.isFinite(v)||Math.abs(v)>500))))throw new Error(tx('坡面排布起点无效'));
 const turned=!o.portrait,local=(x:number,z:number)=>turned?{x:-z,z:x}:{x,z};
 const roofW=turned?roof.depth:roof.width,roofD=turned?roof.width:roof.depth;
 const arrays:PVArray[]=[];let count=0;
 const result=(capped=false)=>({arrays,count,capped,rowGap:o.rowGap??0,actual:o.rowGap??0,recommended:0,shortened:false});
 const alignment=o.alignment==='right'?'right':o.alignment==='left'||o.alignment==='edge'?'left':'center';
 const slopeAcrossBands=(p.axis==='z')!==turned;
 const flipWork=turned&&p.axis==='x';
 const hasConstraints=!!roof.outline||objects.length>0||!!neighborBlocked;
 const spans=p.kind==='gable'?gableSpans(roof,p):[{start:-(p.axis==='x'?roof.width:roof.depth)/2,end:(p.axis==='x'?roof.width:roof.depth)/2,percent:p.percent}];

 for(let spanIndex=0;spanIndex<spans.length;spanIndex++){
  const sp=spans[spanIndex],mid=spanRidge(sp),slope=sp.percent/100;
  const sideRowsFor=(side:0|1)=>sideRows?.[spanIndex*2+side]||spanRows?.[spanIndex]||rows;
  // A picked start is stored in roof-local axis units; convert to the working axis used by bands.
  const sideStartFor=(side:0|1,fallback:number)=>{
   const s=sideStarts?.[spanIndex*2+side];
   return s===undefined||s===null?fallback:(flipWork?-s:s);
  };
  const rowTarget=spanRows?.[spanIndex]||rows;
  const fromEave=!!o.slopeFromEave;
  const kx=slopeAcrossBands?1:1/Math.sqrt(1+slope*slope);
  const kz=slopeAcrossBands?1/Math.sqrt(1+slope*slope):1;
  const w=m.width*kx,rowPitch=(m.length+m.gap)*kz,colPitch=w+m.gap*kx;
  const workLo=flipWork?-sp.end:sp.start,workHi=flipWork?-sp.start:sp.end,workMid=flipWork?-mid:mid;
  const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
  // Side 0 lies below the ridge (towards workLo), side 1 above it (towards workHi).
  // A picked start reserves space on the ridge side, but must never eat the room needed
  // by that slope's own connected-row count — otherwise changing the row count has no effect.
  const depthFor=(n:number)=>(n*m.length+(n-1)*m.gap)*kz+Math.max(0,n-1)*(o.rowGap??0)*kz;
  const lowCap=workMid-ridge,lowEdge=workLo+o.edge;
  const highCap=workMid+ridge,highEdge=workHi-o.edge;
  /** Per-slope band parameters. Normally bands start at the ridge and run to the eave;
   * with a ventilator they start at the eave and run toward the ridge, so the spare
   * row lands at the ridge instead of beside the ventilator. */
  const bandSpec=(side:0|1)=>{
   const cap=side===0?lowCap:highCap,eave=side===0?lowEdge:highEdge;
   const toward:1|-1=side===0?1:-1,forward:1|-1=side===0?-1:1;
   if(fromEave){
    // sideStarts now measures how far from the eave the first band begins.
    const s=sideStarts?.[spanIndex*2+side];
    const distance=Math.max(0,s??0),room=Math.abs(cap-eave)-depthFor(sideRowsFor(side));
    const used=room>=0?Math.min(distance,room):0;
    return {start:eave+toward*used,end:cap,direction:toward};
   }
   let start=side===0?clamp(sideStartFor(side,cap),eave,cap):clamp(sideStartFor(side,cap),cap,eave);
   // Reserve room for this slope's connected rows; if even the default ridge start
   // cannot fit them, keep the default instead of emptying the slope.
   const minimum=eave-forward*depthFor(sideRowsFor(side));
   const fits=side===0?minimum<=cap:minimum>=cap;
   if(fits)start=side===0?Math.max(start,minimum):Math.min(start,minimum);
   else start=cap;
   return {start,end:eave,direction:forward};
  };
  const lowBand=bandSpec(0),highBand=bandSpec(1);

  // A ventilator drawn across a slope splits it into an eave-side and a ridge-side
  // segment. Locate each ventilator band along the working slope axis so the two
  // segments can use independent connected-row counts.
  const ventCuts=objects.filter(o=>o.id.startsWith('vent-')).map(o=>{
   const pts=corners(o).map(pt=>turned?{x:pt.z,z:-pt.x}:pt);
   const vals=pts.map(pt=>{const v=p.axis==='x'?pt.x:pt.z;return flipWork?-v:v;});
   return (Math.min(...vals)+Math.max(...vals))/2;
  });
  const segmentRows=(side:0|1,z:number,fallback:number)=>{
   const idx=spanIndex*2+side;
   const eave=sideEaveRows?.[idx]??0,ridge=sideRidgeRows?.[idx]??0;
   if(!ventCuts.length||(!eave&&!ridge))return fallback;
   const cut=ventCuts.reduce((a,b)=>Math.abs(z-b)<Math.abs(z-a)?b:a);
   const onEave=side===0?z<=cut:z>=cut;
   return (onEave?eave:ridge)||fallback;
  };

  const makeBands=(start:number,end:number,direction:1|-1,rowsOverride?:number,rowsAt?:(z:number)=>number):Band[]=>{
   const bands:Band[]=[];let cursor=start;
   while(direction>0?cursor<end-1e-7:cursor>end+1e-7){
    const target=rowsAt?rowsAt(cursor):rowsOverride??rowTarget;
    let bandRows=target,depth=0;
    while(bandRows>0){
     depth=(bandRows*m.length+(bandRows-1)*m.gap)*kz;
     if(direction>0?cursor+depth<=end+1e-7:cursor-depth>=end-1e-7)break;
     bandRows--;
    }
    if(!bandRows)break;
    bands.push({z:cursor+direction*depth/2,rows:bandRows,depth,direction});
    cursor+=direction*(depth+(o.rowGap??0)*kz);
   }
   return bands;
  };
  const makeColumns=(start:number,end:number,direction:1|-1)=>{
   const values:number[]=[];let boundary=start,column=0;
   while(true){
    const x=boundary+direction*w/2;
    if(direction>0?x+w/2>end+1e-7:x-w/2<end-1e-7)break;
    values.push(x);column++;
    boundary+=direction*(w+(column%o.maxColumns===0?o.gap:m.gap)*kx);
   }
   return values;
  };
  const arrayAt=(x:number,z:number,r:number,cols:number)=>{
   const c=local(x,z),grad=roofGradient(p,c.x,c.z);
   return {...initial,...c,module:{...m},rows:r,columns:cols,connectedRows:true,portrait:true,azimuth:turned?270:180,tilt:0,surface:{sx:turned?grad.sz:grad.sx,sz:turned?-grad.sx:grad.sz,height:roofHeight(roof,p,c.x,c.z)}};
  };
  const cellValid=(x:number,chosenZ:number,chosen:number)=>{
   const chosenDepth=(chosen*m.length+(chosen-1)*m.gap)*kz;
   // Sliding can make a previously blocked grid cell usable. Check its
   // setback again before allowing it into the final layout.
   const freeCenter=slopeAcrossBands?x:chosenZ;
   const freeSize=slopeAcrossBands?w:chosenDepth;
   const halfExtent=(slopeAcrossBands?roofW:roofD)/2-endEdge;
   if(Math.abs(freeCenter)+freeSize/2>halfExtent+1e-7)return {ok:false,side:0};
   const c=local(x,chosenZ),rect={...c,width:w,depth:chosenDepth,yaw:turned?-Math.PI/2:0},v=corners(rect).map(t=>p.axis==='x'?t.x:t.z);
   const side=p.kind==='gable'?(spanIndex*2+(c[p.axis]<mid?0:1)):0;
   const insideOutline=!roof.outline||polygonContains(roof.outline,corners(rect),o.edge);
   const insideSpan=p.kind!=='gable'||(Math.min(...v)>=sp.start+o.edge-1e-7&&Math.max(...v)<=sp.end-o.edge+1e-7&&(Math.max(...v)<=mid-ridge+1e-7||Math.min(...v)>=mid+ridge-1e-7));
   if(insideOutline&&insideSpan&&!objects.some(t=>overlaps(rect,t))&&!neighborBlocked?.(arrayAt(x,chosenZ,chosen,1)))return {ok:true,side};
   return {ok:false,side};
  };
  const fitColumn=(x:number,{z,rows:bandRows,depth,direction}:Band)=>{
   const bandStart=z-direction*depth/2;
   for(let chosen=bandRows;chosen>0;chosen--){
    const chosenDepth=(chosen*m.length+(chosen-1)*m.gap)*kz;
    for(let offset=0;offset<=bandRows-chosen;offset++){
     const chosenZ=bandStart+direction*(offset*rowPitch+chosenDepth/2);
     const check=cellValid(x,chosenZ,chosen);
     if(check.ok)return {chosen,chosenZ,side:check.side};
    }
   }
   return {chosen:0,chosenZ:z,side:0};
  };

  // Helper: optimize columns for one section [section.start, section.end] along working x.
  const optimizeSectionColumns=(section:AxisSection,activeBands:Band[],align:'left'|'center'|'right'):number[]=>{
   const centerSection=align==='center';
   const start=Math.max(section.start,-roofW/2+endEdge),end=Math.min(section.end,roofW/2-endEdge);
   if(end-start<w-1e-7)return [];
   const fitted=makeColumns(start,end,1);
   if(!fitted.length)return [];
   const base=align==='right'?makeColumns(end,start,-1).reverse():fitted;
   const idealOffset=(end-base.at(-1)!-w/2)/2;
   if(!hasConstraints)return centerSection?base.map(x=>x+idealOffset):base;

   const candidates:number[][]=[];
   const seen=new Set<string>();
   const pushCandidate=(cols:number[])=>{
    const clipped=cols.filter(x=>x-w/2>=start-1e-7&&x+w/2<=end+1e-7);
    if(!clipped.length)return;
    const key=clipped.map(x=>x.toFixed(7)).join(',');
    if(!seen.has(key)){seen.add(key);candidates.push(clipped);}
   };
   pushCandidate(base);
   pushCandidate(base.map(x=>x+idealOffset));
   pushCandidate(align==='right'?fitted:makeColumns(end,start,-1).reverse());
   // Anchor alternatives to both section edges and inset edges for max capacity around shadows/obstacles.
   for(const direction of [1,-1] as const){
    for(let phase=0;phase<12;phase++){
     const offset=phase*colPitch/12;
     const fromLeft=direction===1?makeColumns(start+offset,end,1):makeColumns(end-offset,start,-1).reverse();
     const fromRight=direction===1?makeColumns(end-offset,start,-1).reverse():makeColumns(start+offset,end,1);
     pushCandidate(align==='right'?fromRight:fromLeft);
     if(Math.abs(start-section.start)>1e-6||Math.abs(end-section.end)>1e-6){
      const wideLeft=direction===1?makeColumns(section.start+offset,section.end,1):makeColumns(section.end-offset,section.start,-1).reverse();
      const wideRight=direction===1?makeColumns(section.end-offset,section.start,-1).reverse():makeColumns(section.start+offset,section.end,1);
      pushCandidate(align==='right'?wideRight:wideLeft);
     }
    }
   }

   let best:number[]=[],bestCount=-1,bestMetric=Infinity;
   for(const columns of candidates){
    let usable=0,first=Infinity,last=-Infinity;
    for(const x of columns){
     let colTotal=0;
     for(const band of activeBands)colTotal+=fitColumn(x,band).chosen;
     if(colTotal){usable+=colTotal;first=Math.min(first,x);last=Math.max(last,x);}
    }
    const metric=usable
     ?(centerSection?Math.abs((first-w/2-start)-(end-(last+w/2))):align==='right'?(end-(last+w/2)):(first-w/2-start))
     :Infinity;
    if(usable>bestCount||(usable===bestCount&&metric<bestMetric-1e-7)){
     best=columns;bestCount=usable;bestMetric=metric;
    }
   }
   if(!centerSection||bestCount<=0)return best;

   // Rigidly slide the winning max-capacity block toward exact visual center without losing any panel.
   const placed:{x:number;chosenZ:number;chosen:number}[]=[];
   let first=Infinity,last=-Infinity;
   for(const x of best){
    for(const band of activeBands){
     const fit=fitColumn(x,band);
     if(fit.chosen){placed.push({x,chosenZ:fit.chosenZ,chosen:fit.chosen});first=Math.min(first,x);last=Math.max(last,x);}
    }
   }
   const targetDx=((start+end)-((first-w/2)+(last+w/2)))/2;
   if(Math.abs(targetDx)<=1e-6)return best;
   const canShift=(dx:number)=>{
    if(first-w/2+dx<start-1e-7||last+w/2+dx>end+1e-7)return false;
    return placed.every(cell=>cellValid(cell.x+dx,cell.chosenZ,cell.chosen).ok);
   };
   let shift=0;
   if(canShift(targetDx))shift=targetDx;
   else{
    let lo=0,hi=1;
    for(let iter=0;iter<18;iter++){
     const midT=(lo+hi)/2;
     if(canShift(targetDx*midT))lo=midT;else hi=midT;
    }
    shift=targetDx*lo;
   }
   return Math.abs(shift)>1e-7?best.map(x=>x+shift):best;
  };

  // Helper: optimize bands for one section along working z when !slopeAcrossBands (bands parallel to ridge).
  const optimizeSectionBands=(section:AxisSection,probeColumns:number[],align:'left'|'center'|'right'):Band[]=>{
   const centerSection=align==='center';
   const start=Math.max(section.start,-roofD/2+endEdge),end=Math.min(section.end,roofD/2-endEdge);
   const base=align==='right'?makeBands(end,start,-1).reverse():makeBands(start,end,1);
   if(!base.length)return [];
   const last=base.at(-1)!;
   const idealOffset=(end-last.z-last.depth/2)/2;
   if(!hasConstraints)return centerSection?base.map(b=>({...b,z:b.z+idealOffset})):base;

   const opposite=align==='right'?makeBands(start,end,1):makeBands(end,start,-1).reverse();
   const candidates:Band[][]=[base,base.map(b=>({...b,z:b.z+idealOffset})),opposite];
   let best=base,bestCount=-1,bestMetric=Infinity;
   for(const candidate of candidates){
    let usable=0,firstLo=Infinity,lastHi=-Infinity;
    for(const band of candidate){
     let bandTotal=0;
     for(const x of probeColumns)bandTotal+=fitColumn(x,band).chosen;
     if(bandTotal){usable+=bandTotal;firstLo=Math.min(firstLo,band.z-band.depth/2);lastHi=Math.max(lastHi,band.z+band.depth/2);}
    }
    const metric=usable?(centerSection?Math.abs((firstLo-start)-(end-lastHi)):align==='right'?(end-lastHi):(firstLo-start)):Infinity;
    if(usable>bestCount||(usable===bestCount&&metric<bestMetric-1e-7)){
     best=candidate;bestCount=usable;bestMetric=metric;
    }
   }
   if(!centerSection||bestCount<=0)return best;

   const placed:{x:number;chosenZ:number;chosen:number}[]=[];
   let firstLo=Infinity,lastHi=-Infinity;
   for(const band of best){
    for(const x of probeColumns){
     const fit=fitColumn(x,band);
     if(fit.chosen){
      const d=(fit.chosen*m.length+(fit.chosen-1)*m.gap)*kz;
      placed.push({x,chosenZ:fit.chosenZ,chosen:fit.chosen});
      firstLo=Math.min(firstLo,fit.chosenZ-d/2);lastHi=Math.max(lastHi,fit.chosenZ+d/2);
     }
    }
   }
   const targetDz=((start+end)-(firstLo+lastHi))/2;
   if(Math.abs(targetDz)<=1e-6)return best;
   const canShift=(dz:number)=>{
    if(firstLo+dz<start-1e-7||lastHi+dz>end+1e-7)return false;
    return placed.every(cell=>cellValid(cell.x,cell.chosenZ+dz,cell.chosen).ok);
   };
   let shift=0;
   if(canShift(targetDz))shift=targetDz;
   else{
    let lo=0,hi=1;
    for(let iter=0;iter<18;iter++){
     const midT=(lo+hi)/2;
     if(canShift(targetDz*midT))lo=midT;else hi=midT;
    }
    shift=targetDz*lo;
   }
   return Math.abs(shift)>1e-7?best.map(b=>({...b,z:b.z+shift})):best;
  };

  let bands:Band[];
  const columnGroups:number[][]=[];
  if(slopeAcrossBands){
   if(p.kind==='gable'){
    bands=[...makeBands(lowBand.start,lowBand.end,lowBand.direction,sideRowsFor(0),z=>segmentRows(0,z,sideRowsFor(0))),
     ...makeBands(highBand.start,highBand.end,highBand.direction,sideRowsFor(1),z=>segmentRows(1,z,sideRowsFor(1)))];
   }else{
    const high=turned?-p.high:p.high;
    if(fromEave)bands=high>0?makeBands(-roofD/2+o.edge,roofD/2-ridge,1):makeBands(roofD/2-o.edge,-roofD/2+ridge,-1);
    else bands=high>0?makeBands(roofD/2-ridge,-roofD/2+o.edge,-1):makeBands(-roofD/2+ridge,roofD/2-o.edge,1);
   }
   const xSections=axisSections(roof,objects,turned,'x');
   for(const section of xSections){
    const cols=optimizeSectionColumns(section,bands,alignment);
    if(cols.length)columnGroups.push(cols);
   }
  }else{
   if(p.kind==='gable'){
    columnGroups.push(makeColumns(lowBand.start,lowBand.end,lowBand.direction),makeColumns(highBand.start,highBand.end,highBand.direction));
   }else{
    const high=turned?-p.high:p.high;
    if(fromEave)columnGroups.push(high>0?makeColumns(-roofW/2+o.edge,roofW/2-ridge,1):makeColumns(roofW/2-o.edge,-roofW/2+ridge,-1));
    else columnGroups.push(p.high>0?makeColumns(roofW/2-ridge,-roofW/2+o.edge,-1):makeColumns(-roofW/2+ridge,roofW/2-o.edge,1));
   }
   const probeCols=columnGroups.flat();
   const zSections=axisSections(roof,objects,turned,'z');
   bands=zSections.flatMap(section=>optimizeSectionBands(section,probeCols,alignment));
  }

  for(const band of bands)for(const columns of columnGroups){
   let run:number[]=[],runSide=0,runRows=band.rows,runZ=band.z,previousX:number|undefined;
   const flush=()=>{if(!run.length)return;arrays.push({...arrayAt((run[0]+run[run.length-1])/2,runZ,runRows,run.length),id:`standard-${arrays.length+1}`,name:tx('标准阵列 {0}',arrays.length+1)});run=[];previousX=undefined;};
   for(const x of columns){
    const {chosen,chosenZ,side}=fitColumn(x,band);
    const discontinuous=previousX!==undefined&&Math.abs(Math.abs(x-previousX)-colPitch)>1e-6;
    if(!chosen)flush();else{
     if(count+chosen>limit){flush();return result(true);}
     if(run.length&&(chosen!==runRows||Math.abs(chosenZ-runZ)>1e-6||(p.kind==='gable'&&side!==runSide)||discontinuous))flush();
     runRows=chosen;runZ=chosenZ;runSide=side;run.push(x);previousX=x;count+=chosen;
     if(run.length===o.maxColumns)flush();
    }
   }
   flush();
  }
 }
 return result();
}
