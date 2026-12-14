import {newId} from './ids';
import {invalidateRoofLayoutForElements} from './drawing-object';
import {useDialog} from './use-dialog';
import {shadowNotice,LocationMismatchNotice} from './shadow-notice';
import {locationFromAddress,locationResolved,ignoresShadows} from './location-presets';
import {initialLayoutDefaults} from './project-layout-defaults';
import type {WorkspaceSaveTarget} from './workspace-file';
import {directionMarkerColors,type DirectionMarkerStyle} from './direction-marker-style';
import {TopBar} from './top-bar';
import {parseCanvasId,targetRoofId} from './canvas-target';
import {blankDocument,documentFromWorkspace,useProjectDocument,workspaceFromDocument} from './project-document';
import type {ProjectExtras} from './project-extras';
import {workbenchAddons,type AddonContext} from './workbench-addons';
import './photo-tool';
import {currentProjectId,listRecent,newProjectId,readRecent,removeRecent,resolveProjectName,saveRecent,setCurrentProjectId,type RecentProject} from './recent-projects';
import {activeRoofIssues,worldIssues,winterCheckLines} from './roof-shadows';
import {layoutShadowSources,neighborShadowCasters} from './neighbor-shadows';
import {activeLayoutAreas,definedLayoutAreas,layoutAreaProblem} from './layout-area';
import {polygonRect} from './polygon';
import {LayoutStatus} from './layout-status';
import {CanvasLegend} from './canvas-overlay';
import {SelectBox} from './canvas-selection';
import {PatternButton} from './area-arrange';
import {usePhone} from './use-phone';
import {RegionBar} from './region-bar';
import {useWorkspaceMenus} from './use-workspace-menus';
import {ViewportTools,CanvasHistory,CanvasOverview} from './viewport-tools';
import { GlobalSettingsDialog, type GlobalSettingsTab } from './system-settings';
import type {ElementArrayPreview,ElementArraySpec,ElementPatch} from './element-list';
import { MAX_FLAT_TABLE_ROWS, MAX_PROJECT_PANELS } from './project-limits';
import {carportPitch,flipCarportSlope} from './roof-direction';
import {ImageOverlayPanel} from './image-overlay-panel';
import {ElectricalPanel} from './electrical-panel';
import {YieldPanel} from './yield-panel';
import {YieldDashboard} from './yield-dashboard';
import {initialElectricalConfig} from './electrical-config';
import {hasIrradiation,initialYieldConfig,yieldFromProjectRadiation} from './yield-config';
import {validRadiation} from './city-radiation';
import './project-radiation';
import {ArrayEditor} from './array-editor';
import {resizeOverlay} from './image-overlays';
import {containsRect} from './drawing-geometry';
import {snapDrawingMove} from './drawing-snap';
import {geographicYaw} from './roof-project';
import {gableSpans} from './pitched-roof';
import {rotateRidge} from './ridge-angle';
import {CanvasCompass,createNorthStore} from './north-compass';
import type {MeasureTool} from './measure';
import {arrayPitch,findArrayAt,snapToArrayGrid} from './array-snap';
import {arraySlopeIndex,fixedArrayObstacles,mergeSlopeRefill,nudgeArray,offsetArray,slopeArrayIds,type NudgeDirection} from './array-nudge';
import {layoutMarker} from './layout-direction';
import {DEFAULT_WORKBENCH_ALIGNMENT,autoLayout,layoutDirection,normalizeAzimuth,resolvedRoofEdge} from './auto-layout';
import {isTextEditing,useProjectHistory} from './use-project-history';

import {ProjectStart} from './project-start';
import {reportReadiness} from './report-readiness';
import {LayoutReport} from './layout-report';
import {layoutSignatureFor,roofLayoutEdges} from './layout-state';
import {applyRegionForm,initialRegionForm,type RegionForm} from './region-form';
import {DisplayPopover,SunPopover} from './display-popover';
import {isSolarCanopy,type CarportOptions} from './carport';
import {CanopyLayoutFields} from './canopy-properties';
import {RoofCanopyPanel} from './roof-canopy-panel';
import {canHostCanopies,newRoofCanopy,roofCanopyProblem,roofCanopyRect,type RoofCanopy} from './roof-canopy';
import {layoutRoof} from './roof-canopy-layout';
import {canopyDirections} from './solar-canopy';
import {RegionPanel} from './region-panel';
import {logout} from './account';
import {turnPitch} from './roof-direction';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  corners,
  defaultModule, validModule, DEFAULT_FRONT_HEIGHT, annexParapetHeight, DEFAULT_ANNEX_PARAPET_HEIGHT,
  overlaps,
  footprint,
  copyArray,
  nextArrayName,
  arrayStep,
  type Point,
  type Mode,
  type LayoutImageOptions,
  type Obstacle,
  type PVArray,
  type CopySnapControl,
  type SlopePickControl,
} from "./domain";
import "./style.css";
import "./design-system.css";
import "./panel.css";
import "./region-panel.css";
import "./brand.css";
import "./theme/install";
import {ModulePicker} from './module-library-panel';
import {NewProjectDialog,CanvasObjectMenu} from './workspace-dialogs';
import {VentilatorDialog} from './ventilator-dialog';
import {VentilatorLayoutPanel} from './ventilator-layout-panel';
import {newVentilator, validVentilator, ventilatorTopArrays, type RoofVentilator} from './roof-ventilator';
import {effectiveObstacles, worldVentilator} from './roof-project';
import {defaultSharedModule,projectDefaultModule,sameModule,type ModuleCatalogItem} from './module-library';
import {readModuleLibrary} from './saved-module-library';
import { ImageEditor } from './image-editor';
import {CalibrationWorkspace} from './calibration-workspace';
import {recalibrateDrawing} from './drawing-calibration';
import {blankDrawing,blankDrawingInitialView,type BaseImage} from './base-image';
import { desktopProjectFiles, parseWorkspace, downloadWorkspace, type ProjectFileLocation, type WorkspaceFile } from './workspace-file';
import { carportFromPrevious, roofFromPrevious, type RoofDesign, roofRect, toLocal, toWorld, worldArray, worldObstacle, projectBounds, totals, siteGeometry } from './roof-project';
import { loadDrawing } from './drawing-import';
import { Icon } from "./workbench-ui";
import {layoutShadowRays,projectShadowWindow} from './shadow-check';
import type { LayoutOptions } from "./auto-layout";
import { AutoPanel } from "./auto-panel";
import type { PerformanceReport } from "./render-options";
import {coreEdition,tx,startsWithText,setLanguage} from './i18n';
import {otherLanguage} from './language-switch';
import {alignRect,alignRoof,cleanupBrokenArrayGroups,createOrUpdateObstacleArrayGroup,pasteObstacle,pasteObstaclesAt,pasteRoof,patternObstacle,patternRoof,ungroupObstacleArray,type AlignEdge,type PatternOptions} from './area-tools';
const Three = lazy(() => import("./three"));
function prepareElementArray(roof:RoofDesign,targetId:string,spec:ElementArraySpec,idFor?:(index:number)=>string){
  const {properties,...arraySpec}=spec;
  const source=properties?{...roof,obstacles:roof.obstacles.map(object=>object.id!==targetId?object:{
    ...object,...properties,height:object.kind==='keepout'?0:properties.height??object.height,
    topLayout:object.topLayout&&properties.topLayout?properties.topLayout:object.topLayout,
  })}:roof;
  return createOrUpdateObstacleArrayGroup(source,targetId,arraySpec,idFor);
}
function useAnimatedAngle(target:number,resetEpoch:number){
  const [angle,setAngle]=useState(target);
  const currentRef=useRef(angle);currentRef.current=angle;
  const epochRef=useRef(resetEpoch);
  useEffect(()=>{
    if(epochRef.current!==resetEpoch){epochRef.current=resetEpoch;setAngle(target);return;}
    const start=currentRef.current;
    let delta=((target-start+540)%360)-180;
    if(Math.abs(delta)<.02||typeof window==='undefined'||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
      setAngle(target);return;
    }
    const duration=220,t0=performance.now();
    let raf=0;
    const step=(now:number)=>{
      const t=Math.min(1,(now-t0)/duration),eased=1-(1-t)**3;
      if(t>=1){setAngle(target);return;}
      const next=start+delta*eased;
      setAngle(((next+180)%360+360)%360-180);
      raf=requestAnimationFrame(step);
    };
    raf=requestAnimationFrame(step);
    return()=>cancelAnimationFrame(raf);
  },[target,resetEpoch]);
  return angle;
}
function App() {
  const engine = "three";
  const [historyEpoch,setHistoryEpoch]=useState(0);
  const {roofs,setRoofs,active,setActiveId,roof,moduleSpec,layoutOptions,setLayoutOptions,wallHeight,obstacles,setObstacles,arrays,setArrays,layoutSignature,setLayoutSignature,layoutMessage,setLayoutMessage,setPrevious,
    projectDocument,loadDocument,projectName,setProjectName,projectAddress,setProjectAddress,hasSelection,setHasSelection,globalEdge,setGlobalEdge,globalRidgeEdge,setGlobalRidgeEdge,globalSlopeEdge,setGlobalSlopeEdge,globalRidgeDirectionEdge,setGlobalRidgeDirectionEdge,sunSettings,setSunSettings,moduleCatalog,setModuleCatalog,baseImage,setBaseImage,imageOverlays,setImageOverlays,setExtra,clearForNewBase,solarHour,backgroundColor,setBackgroundColor,groundColor,setGroundColor,viewRotation,setViewRotation,annexHeight,setAnnexHeight}=useProjectDocument(()=>readModuleLibrary().items);
  const animatedRotation=useAnimatedAngle(viewRotation,historyEpoch);
  const inspector=useRef<HTMLDivElement>(null);

  const [canvasMenu,setCanvasMenu]=useState<{id:string;x:number;y:number;point?:Point}|null>(null);
  const pastePointer=useRef<Point|null>(null);
  const [deletedRoof,setDeletedRoof]=useState<{roof:RoofDesign;index:number;placeholder?:RoofDesign}>();
  const [importing,setImporting]=useState(false);
  const [showGrid,setShowGrid]=useState(true);
  const [displayOpen,setDisplayOpen]=useState(false),[sunOpen,setSunOpen]=useState(false);
  const [navigationMode,setNavigationMode]=useState<'select'|'pan'>('select');
  const [viewCommand,setViewCommand]=useState<{id:number;factor:number}>({id:0,factor:1});
  const [directionMarkerStyle,setDirectionMarkerStyle]=useState<DirectionMarkerStyle>(()=>{try{const v=localStorage.getItem('pv.directionMarkerStyle');return v==='light'||v==='hidden'?v:'dark';}catch{return 'dark';}});
  const changeDirectionMarkerStyle=(value:DirectionMarkerStyle)=>{setDirectionMarkerStyle(value);try{localStorage.setItem('pv.directionMarkerStyle',value);}catch{/* Browser storage may be unavailable. */}};
  const [planFill,setPlanFill]=useState<import('./render-options').PlanFill>(()=>{try{return localStorage.getItem('pv.planFill')==='opaque'?'opaque':'translucent';}catch{return 'translucent';}});
  const [roofDimensions,setRoofDimensions]=useState(()=>{try{return localStorage.getItem('pv.roofDimensions')==='true';}catch{return false;}});
  const changeRoofDimensions=(enabled:boolean)=>{setRoofDimensions(enabled);try{localStorage.setItem('pv.roofDimensions',String(enabled));}catch{/* Browser storage may be unavailable. */}};
  const changePlanFill=(value:typeof planFill)=>{setPlanFill(value);try{localStorage.setItem('pv.planFill',value);}catch{/* Browser storage may be unavailable. */}};

  useWorkspaceMenus(()=>{setDisplayOpen(false);setSunOpen(false);});
  const [saving,setSaving]=useState(false),[newProjectOpen,setNewProjectOpen]=useState(false);
  const [overlayOpen,setOverlayOpen]=useState(false),[selectedOverlay,setSelectedOverlay]=useState<string|null>(null);
  const drawingView=useRef<{x:number;y:number;width:number;height:number;viewportHeight?:number}|undefined>(undefined);
  const [restoredDrawingView,setRestoredDrawingView]=useState<{x:number;y:number;width:number;height:number;viewportHeight?:number}>();
  const [creating,setCreating]=useState(false);
  const [obstacleHeight,setObstacleHeight]=useState(1);
  const [creatingBuilding,setCreatingBuilding]=useState(false);
  const [drawingForm,setDrawingForm]=useState<RegionForm>();
  const [drawingDraft,setDrawingDraft]=useState<RoofDesign|null>(null);
  const [objectDraft,setObjectDraft]=useState<Obstacle|null>(null);
  const [elementEditRequest,setElementEditRequest]=useState<{roofId:string;objectId:string;serial:number;mode?:'properties'|'array'}|null>(null);
  const [arrayEditorId,setArrayEditorId]=useState<string|null>(null);
  const arrayDragRef=useRef<{roofId:string;arrayId:string;start:Point}|null>(null);
  const [elementArrayPreview,setElementArrayPreview]=useState<ElementArrayPreview|null>(null);
  const [drawingFitSignal,setDrawingFitSignal]=useState(0);
  const [settingsTab,setSettingsTab]=useState<GlobalSettingsTab|null>(null);
  const [activeSelected,setActiveSelected]=useState(true);
  useDialog('[aria-labelledby="new-project-title"]',newProjectOpen,()=>{if(!saving)setNewProjectOpen(false);});
  const captureScene=useRef<((options?:LayoutImageOptions)=>string)|null>(null);
  const setSceneCapture=useCallback((capture:typeof captureScene.current)=>{captureScene.current=capture;},[]);
  const [captureError,setCaptureError]=useState('');
  useEffect(()=>{
    if(!captureError)return;
    const timer=setTimeout(()=>setCaptureError(''),5000);
    return()=>clearTimeout(timer);
  },[captureError]);

  /** The add-on panel shown over the workbench (scheme, drawing sheet, rendering, photo match, electrical…). */
  const [addonOpen,setAddonOpen]=useState<string|null>(null);
  const [drawingTool,setDrawingTool]=useState<'roof'|'carport'|'obstacle'|'keepout'>('roof');
  const [drawingIntent,setDrawingIntent]=useState<'crop'|'create'|'reshape'|'reshape-object'|'obstacle'|'keepout'|'horizon'|'cut-spans'|'ridge'|'ventilator'>('create');
  /** Ventilator parameter dialog draft (null when closed). */
  const [ventilatorDraft,setVentilatorDraft]=useState<{vent:RoofVentilator;editing:boolean}|null>(null);
  const [highlightedSpan,setHighlightedSpan]=useState<number|null>(null);
  const [calibration,setCalibration]=useState<{mode:'import'|'rescale';base:BaseImage}|null>(null);
  const cancelCalibration=useCallback(()=>setCalibration(null),[]);
  const [imageOpen,setImageOpen] = useState(false);
  const areaDrawing=imageOpen&&!!baseImage&&((drawingIntent==='create'&&(drawingTool==='roof'||drawingTool==='carport'))||drawingIntent==='reshape');
  const horizonDrawing=imageOpen&&!!baseImage&&drawingIntent==='horizon';
  const cuttingSpans=imageOpen&&!!baseImage&&drawingIntent==='cut-spans';
  const ridgeDrawing=imageOpen&&!!baseImage&&(drawingIntent==='ridge'||drawingIntent==='ventilator');
  const [layoutAreaOpen,setLayoutAreaOpen]=useState(false);
  const [limitDrawingIndex,setLimitDrawingIndex]=useState<number>();
  const [selectedLimit,setSelectedLimit]=useState<{roofId:string;index:number}>();
  const activeLimitIndex=selectedLimit?.roofId===active.id?selectedLimit.index:undefined;
  const [canopyDrawing,setCanopyDrawing]=useState<{id:string;edit?:RoofCanopy}>();
  const [selectedCanopy,setSelectedCanopy]=useState<{roofId:string;id:string}>();
  const activeCanopyId=selectedCanopy?.roofId===active.id?selectedCanopy.id:undefined;
  const objectDrawing=imageOpen&&!!baseImage&&!!objectDraft&&(drawingIntent==='obstacle'||drawingIntent==='keepout'||drawingIntent==='reshape-object');
  const inlineDrawing=areaDrawing||objectDrawing||layoutAreaOpen||horizonDrawing||cuttingSpans;
  const [fileMessage,setFileMessage] = useState('');
  // Save result next to the save button: shown on every tab and with the panel folded. A new id per save restarts the timer.
  const [saveNotice,setSaveNotice]=useState<{text:string;error?:boolean;id:number}|null>(null);
  useEffect(()=>{if(!saveNotice||saveNotice.error)return;const timer=setTimeout(()=>setSaveNotice(null),3000);return()=>clearTimeout(timer);},[saveNotice]);
  const [autosaveError,setAutosaveError]=useState('');
  const fileInput=useRef<HTMLInputElement>(null);
  const [panel, setPanel] = useState('roof');
  const [layoutReportOpen,setLayoutReportOpen]=useState(false);
  const [reportAerial,setReportAerial]=useState<string>('');
  const [showAerialBase,setShowAerialBase]=useState(true);
  const [entry,setEntry]=useState<'welcome'|'new'|'workspace'>('welcome');
  const metersPerPixel=useRef(0),northStore=useMemo(createNorthStore,[]);
  // 2D measuring: on screen only, never saved. A new or opened project clears it.
  const [measureTool,setMeasureTool]=useState<MeasureTool|null>(null),[measureClear,setMeasureClear]=useState(0),[measureCount,setMeasureCount]=useState(0);
  // 2D panel copy: a session lives in a ref so pointer callbacks always see the latest ghost, while React state drives the overlay.
  const [copyTool,setCopyTool]=useState(false),[copyGhost,setCopyGhost]=useState<PVArray|null>(null),[copyCount,setCopyCount]=useState(0);
  type CopySession={roofId:string;source:PVArray;pitch:ReturnType<typeof arrayPitch>;ids:Set<string>;names:Set<string>;ghostName:string;last?:Point;count:number};
  const copyRef=useRef<CopySession|null>(null),ghostRef=useRef<PVArray|null>(null);
  const setGhost=(g:PVArray|null)=>{ghostRef.current=g;setCopyGhost(g);};
  useEffect(()=>{if(!measureTool)return;const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!e.defaultPrevented&&!isTextEditing(e.target)){e.preventDefault();setMeasureTool(null);}};window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key);},[measureTool]);
  useEffect(()=>{if(!overlayOpen)return;const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!e.defaultPrevented&&!isTextEditing(e.target)&&!inlineDrawing&&!measureTool&&!settingsTab&&!newProjectOpen&&!layoutReportOpen&&!addonOpen){e.preventDefault();setOverlayOpen(false);}};window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key);},[overlayOpen,inlineDrawing,measureTool,settingsTab,newProjectOpen,layoutReportOpen,addonOpen]);
  useEffect(()=>{setMeasureTool(null);setMeasureClear(n=>n+1);copyRef.current=null;setGhost(null);setCopyTool(false);setCopyCount(0);setArrayEditorId(null);},[historyEpoch]);
  // Phones are view-only: only ③ 交付 in the panel, nothing on the canvas can be moved or edited.
  const phone=usePhone(),viewOnly=phone&&entry==='workspace';
  // Auto-save: the open project is kept in this browser, so F5 reopens it and the home page lists it.
  const projectId=useRef<string>(undefined);
  const [restoreId]=useState(()=>/[?&]from=ai/.test(window.location.search)?undefined:currentProjectId());
  const [restoring,setRestoring]=useState(!!restoreId);
  const [recent,setRecent]=useState<RecentProject[]>([]);
  const [selectedObstacleId, setSelectedObstacle] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  // Phones: start with the panel folded so the drawing is visible; tapping a roof opens it.
  useEffect(() => { if (viewOnly) {setCollapsed(true);setOverlayOpen(false);} }, [viewOnly]);
  const [showShadows, setShowShadows] = useState(true);
  const [showSpanLabels,setShowSpanLabels]=useState(true);
  const [sunPreviewTime,setSunPreviewTime]=useState<string|null>(null);
  const [showWinterCheck,setShowWinterCheck]=useState(true);
  const {latitude,longitude,utcOffset,timeZone,shadowCheck}=sunSettings;
  const shadowWindow=useMemo(()=>projectShadowWindow(sunSettings),[latitude,longitude,utcOffset,timeZone,shadowCheck]);
  const shadowsIgnored=ignoresShadows(sunSettings),shadowWindowKey=JSON.stringify(shadowWindow);
  const designRays=useMemo(()=>shadowsIgnored?[]:layoutShadowRays({shadowLatitude:latitude,shadowWindow}),[latitude,shadowWindow,shadowsIgnored]);
  useEffect(()=>{
   const needsSync=(r:RoofDesign)=>r.layoutOptions.shadowLatitude!==latitude||!!r.layoutOptions.shadowIgnored!==shadowsIgnored||JSON.stringify(r.layoutOptions.shadowWindow)!==shadowWindowKey;
   if(roofs.some(needsSync))setRoofs(rs=>rs.map(r=>needsSync(r)?{...r,layoutOptions:{...r.layoutOptions,shadowLatitude:latitude,shadowIgnored:shadowsIgnored,shadowWindow}}:r));
  },[latitude,shadowsIgnored,shadowWindow,shadowWindowKey,roofs]);

  const [arrayDimensions,setArrayDimensions]=useState(false);
  const activeRef=useRef(active);activeRef.current=active;
  const [selectedId, setSelected] = useState<string | null>(null),
    [mode, setMode] = useState<Mode>("top"),
    [eyeLevel, setEyeLevel] = useState(false),
    [reset, setReset] = useState(0);
  const [fitSignal,setFitSignal]=useState(0);
  const [stressCount,setStressCount]=useState<3000|5000|10000|16000>(3000);
  const [quality, setQuality] = useState<import('./render-options').RenderQuality>(coreEdition?'fine':'standard'),
    [guides, setGuides] = useState(false),
    [stress, setStress] = useState(false),
    [run, setRun] = useState(0),
    [progress, setProgress] = useState(""),
    [report, setReport] = useState<PerformanceReport | null>(() => {
      try {
        return JSON.parse(
          localStorage.getItem("pv.visual.performance") ?? "null",
        );
      } catch {
        return null;
      }
    });
  // Undo covers the saved project except the 3D view settings (sun hour, colours and 2D working view rotation).
  const workspaceKeys=entry==='workspace'&&!layoutReportOpen&&!addonOpen&&!layoutAreaOpen&&!imageOpen&&!calibration&&!importing&&!saving&&!newProjectOpen&&!stress;
  // Existing projects created before radiation capture keep working: seed the simulation once from the saved start-page data.
  useEffect(()=>{
   const radiation=projectDocument.radiation;
   if(!validRadiation(radiation))return;
   const config=projectDocument.yieldSimulation??initialYieldConfig;
   if(hasIrradiation(config))return;
   const seeded=yieldFromProjectRadiation(config,radiation,projectAddress);
   if(seeded)setExtra('yieldSimulation',seeded);
  },[projectDocument.radiation,projectDocument.yieldSimulation,projectAddress,setExtra]);

  const historyValue=useMemo(()=>{const {solarHour:_,backgroundColor:__,groundColor:___,viewRotation:____,...value}=projectDocument;return value;},[projectDocument]);
  const history=useProjectHistory(historyValue,(a,b)=>{if(a===b)return true;
    // Pictures (every `url`: base drawing, overlays, add-on photos) are compared by identity, the rest by content.
    const signature=(v:typeof historyValue)=>{const urls:unknown[]=[v.baseImage?.url];
      const text=JSON.stringify({...v,baseImage:v.baseImage?{name:v.baseImage.name,width:v.baseImage.width,height:v.baseImage.height,northAngle:v.baseImage.northAngle,metersPerPixel:v.baseImage.metersPerPixel,frame:v.baseImage.frame,crop:v.baseImage.crop,opacity:v.baseImage.opacity,visible:v.baseImage.visible}:null,activeId:undefined},(key,value)=>{if(key==='previous'||key==='layoutMessage')return undefined;if(key==='url'){urls.push(value);return undefined;}return value;});
      return {text,urls};};
    const x=signature(a),y=signature(b);
    return x.urls.length===y.urls.length&&x.urls.every((u,i)=>u===y.urls[i])&&x.text===y.text;
  },v=>{loadDocument({...projectDocument,...v});setSelected(null);setSelectedObstacle(null);setDeletedRoof(undefined);setFileMessage('');},historyEpoch,workspaceKeys);
  useEffect(()=>{if(!['已保存：{0}','已取消保存','全部屋面已布置','全部屋面已布置 · {0}','布置完成 · {0}'].some(text=>startsWithText(fileMessage,text)))return;const timer=setTimeout(()=>setFileMessage(''),5000);return()=>clearTimeout(timer);},[fileMessage]);
  const [layoutBusy,setLayoutBusy]=useState(false);
  const layoutInFlight=useRef(false);
  const running = layoutBusy||progress.startsWith("第")||progress.startsWith("Round");
  const startLayout=(action:()=>void)=>{
    if(layoutInFlight.current)return;
    layoutInFlight.current=true;setLayoutBusy(true);setFileMessage(tx('布置中…'));
    requestAnimationFrame(()=>window.setTimeout(()=>{
      try{action();}finally{layoutInFlight.current=false;setLayoutBusy(false);}
    },0));
  };
  const edges={edge:globalEdge,ridge:globalRidgeEdge,slope:globalSlopeEdge,ridgeDirection:globalRidgeDirectionEdge};
  const activeEdges=roofLayoutEdges(active,edges);
  const shadowSources=useMemo(()=>layoutShadowSources(roofs,true),[roofs]);
  const currentSignature = layoutSignatureFor(active,edges,shadowSources);
  const layoutStale = layoutSignature !== currentSignature;
  const needsOutline=!!baseImage&&(!baseImage.metersPerPixel||!hasSelection);
  const overlappingRoofs=useMemo(()=>roofs.filter(r=>r.id!==active.id&&overlaps(roofRect(active),roofRect(r))),[roofs,active]);
  const changeAddress=(address:string)=>{setProjectAddress(address);setSunSettings(s=>locationFromAddress(s,address));};
  // The next step lives on the Layout tab: open it and put focus on its main button.
  const checkLocation=()=>{if(!locationResolved(sunSettings)){setSettingsTab('project');setFileMessage(tx('必须填写可识别地点或完整经纬度，才能进行阴影校核和布置。'));return false;}if(!designRays.length){setSettingsTab('advanced');setFileMessage(tx('选定校核时段没有有效日照，请调整阴影校核设置'));return false;}return true;};
  /** Re-run layout for an explicit region (used after changing its ridge). Returns the new arrays/signature or null. */
  const relayoutForRidge=(region:RoofDesign,all:RoofDesign[])=>{
   if(!locationResolved(sunSettings)||!designRays.length||region.shadingOnly)return null;
   try{
    const sources=layoutShadowSources(all,true),regionEdges=roofLayoutEdges(region,edges);
    const result=layoutRoof(region,{...region.layoutOptions,removeIsolated:true,alignment:region.layoutOptions.alignment??DEFAULT_WORKBENCH_ALIGNMENT,...regionEdges,carport:region.carport,pitch:region.pitch,wallHeight:region.wallHeight,module:region.moduleSpec,roofYaw:geographicYaw(region),limit:MAX_PROJECT_PANELS-totals(all.filter(r=>r.id!==region.id)).count},neighborShadowCasters(region,sources));
    return {arrays:result.arrays,signature:layoutSignatureFor(region,edges,sources),count:result.count};
   }catch{return null;}
  };
  const runLayout = (options: LayoutOptions) => {
    if(!checkLocation())return;
    try {
      if(active.shadingOnly)throw new Error(tx('障碍建筑仅作遮挡，不参与光伏布置'));
      if(needsOutline)throw new Error(tx('请先标定并圈屋面'));
      if(overlappingRoofs.length)throw new Error(tx('当前屋面与其他屋面重叠，请先调整轮廓'));
      const result = layoutRoof(active, { ...options, removeIsolated:true, alignment:options.alignment??DEFAULT_WORKBENCH_ALIGNMENT,...activeEdges, carport:active.carport, pitch:active.pitch, wallHeight, module: moduleSpec, roofYaw:geographicYaw(active), limit:MAX_PROJECT_PANELS-totals(roofs.filter(r=>r.id!==active.id)).count },neighborShadowCasters(active,shadowSources));
      const installed=totals([{...active,arrays:result.arrays}]).capacity.toFixed(1);
      setFileMessage(tx('布置完成 · {0} 块 · {1} kWp',result.count,installed));
      setLayoutSignature(currentSignature);
      setSelectedObstacle(null);
      setPrevious(arrays);
      setArrays(result.arrays);
      setSelected(null);
      setLayoutMessage(active.carport?.canopy
       ?tx('光伏棚已排布 {0} 块 / {1} kWp{2}',result.count,installed,result.capped?tx(' · 已达数量上限'):'')
       :tx('已排布 {0} 块 / {1} kWp · 前后净距 {2} m{3}{4}',result.count,installed,result.rowGap.toFixed(2),result.shortened ? tx(' · 允许部分遮挡') : "",result.capped ? tx(' · 已达完整连排数量上限') : ""));
    } catch(e) {
      const message=e instanceof Error?e.message:tx('排布失败');
      setFileMessage('');
      setLayoutMessage(active.carport?.canopy||active.canopyZones?.length?tx('请检查光伏棚参数：{0}',message):tx('请检查参数：{0}。组件长宽 0.2–5m，功率 1–2000Wp，平屋面连排 1–{1}，坡屋面 1–6、列数 1–100，间距不得为负。',message,MAX_FLAT_TABLE_ROWS));
    }
  };
  const issues = useMemo(()=>activeRoofIssues(active,designRays,overlappingRoofs,shadowSources),[active,designRays,overlappingRoofs,shadowSources]),
    count = arrays.reduce((sum, a) => sum + a.rows * a.columns, 0);
  const selectedObstacle = obstacles.find(o => o.id === selectedObstacleId);
  useEffect(()=>{inspector.current?.scrollTo({top:0});},[active.id,selectedObstacleId,selectedId,panel]);
  const capacity = arrays.reduce((sum,a)=>sum+a.rows*a.columns*(a.module??defaultModule).power/1000,0);
  const total=totals(roofs);
  const usesProjectModule=(r:RoofDesign)=>r.useProjectDefaultModule??(r.moduleId===projectDefaultModule(moduleCatalog,!!r.carport)?.id);
  const applyRegionModule=(r:RoofDesign,item:ModuleCatalogItem,inherit:boolean)=>({
    ...r,moduleId:item.id,moduleSpec:{...item.spec},useProjectDefaultModule:inherit,
    layoutOptions:item.spec.kind==='lightweight'&&activeLayoutAreas(r.layoutOptions).length?{...r.layoutOptions,layoutAreaEnabled:false}:r.layoutOptions,
  });
  const updateModuleCatalog=(next:ModuleCatalogItem[])=>{
    if(!next.length||next.length>50||next.some(item=>!item.name.trim()||!validModule(item.spec)))return tx('组件名称和规格无效，未应用修改');
    if(roofs.some(r=>r.carport&&next.find(item=>item.id===r.moduleId)?.spec.kind==='lightweight'))return tx('车棚正在使用该组件，不能改为轻质组件');
    if(roofs.some(r=>r.moduleId&&!next.some(item=>item.id===r.moduleId)))return tx('组件正在被区域使用，不能删除');
    setModuleCatalog(next);
    setRoofs(current=>current.map(r=>{
      const inherit=usesProjectModule(r);
      const item=inherit?projectDefaultModule(next,!!r.carport):next.find(candidate=>candidate.id===r.moduleId);
      return item?applyRegionModule(r,item,inherit):r;
    }));
    return null;
  };
  const bindModule=(r:RoofDesign):RoofDesign=>{
    const allowed=moduleCatalog.filter(item=>!r.carport||item.spec.kind!=='lightweight');
    let item=allowed.find(item=>item.id===r.moduleId&&sameModule(item.spec,r.moduleSpec))??allowed.find(item=>sameModule(item.spec,r.moduleSpec))??allowed[0];
    if(!item){item={id:newId(),name:tx('标准组件 {0} Wp',defaultSharedModule.power),spec:{...defaultSharedModule}};const added=item;setModuleCatalog(items=>[...items,added]);}
    return {...r,moduleId:item.id,moduleSpec:{...item.spec}};
  };
  const defaults=projectDocument.layoutDefaults??initialLayoutDefaults;
  function newRegionDefaults(r:RoofDesign):RoofDesign{
    const item=projectDefaultModule(moduleCatalog,!!r.carport);
    return bindModule({...r,useProjectDefaultModule:true,moduleId:item?.id,moduleSpec:item?.spec??r.moduleSpec,layoutOptions:{
      portrait:true,...defaults,tableRows:r.pitch?Math.min(defaults.tableRows,6):defaults.tableRows,
      edge:globalEdge,spacingMode:'solar',rowGap:0,direction:0,azimuth:r.pitch||r.carport?undefined:180
    }});
  }
  const removeActiveRoof=()=>{
    const index=roofs.findIndex(r=>r.id===active.id),remaining=roofs.filter(r=>r.id!==active.id);
    const placeholder=remaining.length?undefined:roofFromPrevious(active,tx('屋面 1'));
    setHasSelection(!placeholder);setActiveSelected(!placeholder);setDeletedRoof({roof:active,index,placeholder});setRoofs(placeholder?[placeholder]:remaining);
    setActiveId(placeholder?.id??remaining[Math.min(index,remaining.length-1)].id);setSelected(null);setSelectedObstacle(null);
    if(placeholder&&baseImage)setBaseImage({...baseImage,frame:undefined});
    setFileMessage(tx('已删除 {0}，可撤回',active.name));
  };
  const undoRoofRemoval=()=>{
    if(!deletedRoof)return;
    const next=roofs.filter(r=>r!==deletedRoof.placeholder);
    const restored={...deletedRoof.roof};
    const item=moduleCatalog.find(item=>item.id===restored.moduleId&&(!restored.carport||item.spec.kind!=='lightweight'));
    if(item)restored.moduleSpec={...item.spec};
    else {
      if(moduleCatalog.length>=50){setFileMessage(tx('组件库已满，请先腾出一个组件位置再恢复区域'));return;}
      const recovered={id:newId(),name:tx('{0}组件 {1} Wp',restored.moduleSpec.kind==='lightweight'?tx('轻质'):tx('标准'),restored.moduleSpec.power),spec:{...restored.moduleSpec}};
      restored.moduleId=recovered.id;setModuleCatalog(items=>[...items,recovered]);
    }
    next.splice(Math.min(deletedRoof.index,next.length),0,restored);
    if(totals(next).count>MAX_PROJECT_PANELS||next.length>50){setFileMessage(tx('撤回后超过项目数量上限，请先移除新增内容'));return;}
    setHasSelection(true);setActiveSelected(true);setRoofs(next);setActiveId(deletedRoof.roof.id);setSelected(null);setSelectedObstacle(null);
    if(baseImage&&!baseImage.frame)setBaseImage({...baseImage,frame:{x:0,y:0,width:baseImage.width,height:baseImage.height}});
    setDeletedRoof(undefined);setFileMessage(tx('已恢复删除的屋面'));
  };
  const chooseRoof=(id:string)=>{setHasSelection(true);setActiveSelected(true);setActiveId(id);setSelected(null);setSelectedObstacle(null);setPicked([]);setPickedObjects([]);setHighlightedSpan(null);};
  /** Areas picked together on the 2D canvas (Shift / Ctrl click, drag box). The current area comes first: it is the key the others align to. */
  const [picked,setPicked]=useState<string[]>([]);
  const selection=hasSelection&&activeSelected?[active.id,...picked.filter((id,i)=>id!==active.id&&picked.indexOf(id)===i&&roofs.some(r=>r.id===id))]:[];
  const [selectBox,setSelectBox]=useState<{left:number;top:number;width:number;height:number}|null>(null);
  /** Objects (buildings, obstacles, keep-out zones) picked together in the current area; the selected one is the key. */
  const [pickedObjects,setPickedObjects]=useState<string[]>([]);
  const objectSelection=selectedObstacle?[selectedObstacle.id,...pickedObjects.filter((id,i)=>id!==selectedObstacle.id&&pickedObjects.indexOf(id)===i&&obstacles.some(o=>o.id===id))]:[];
  const pickAreas=(ids:string[])=>{if(!ids.length)return;chooseRoof(ids[0]);setPicked(ids.slice(1));setCollapsed(false);};
  const togglePicked=(id:string)=>{if(!selection.includes(id))pickAreas([...selection,id]);else if(selection.length>1)pickAreas(selection.filter(v=>v!==id));};
  /** Clicking one of several picked areas keeps them all and makes it the key. */
  const pickKey=(id:string)=>{if(selection.length>1&&selection.includes(id))pickAreas([id,...selection.filter(v=>v!==id)]);else chooseRoof(id);};
  const boxSelect=(a:Point,b:Point,add:boolean)=>{
    if(!hasSelection||overlayOpen)return;
    const rad=viewRotation*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad);
    const proj=(p:Point)=>({u:p.x*c-p.z*s,v:p.x*s+p.z*c});
    const pa=proj(a),pb=proj(b);
    const u0=Math.min(pa.u,pb.u),u1=Math.max(pa.u,pb.u),v0=Math.min(pa.v,pb.v),v1=Math.max(pa.v,pb.v);
    const inside=roofs.filter(r=>corners(roofRect(r)).every(p=>{const q=proj(p);return q.u>=u0&&q.u<=u1&&q.v>=v0&&q.v<=v1;})).map(r=>r.id);
    if(inside.length)pickAreas(add?[...selection,...inside.filter(id=>!selection.includes(id))]:inside);
  };
  /** Align and pattern on the Area tab. A pattern shows live while its popover is open; `patternBase` holds the design to go back to. */
  const patternBase=useRef<RoofDesign[]|null>(null);
  const patternActions=(make:(base:RoofDesign[],o:PatternOptions)=>{roofs:RoofDesign[];warning:string|null})=>({
    preview:(o:PatternOptions)=>{const base=patternBase.current??roofs;patternBase.current=base;try{const r=make(base,o);setRoofs(r.roofs);return r.warning;}catch(e){setRoofs(base);return (e as Error).message;}},
    cancel:()=>{if(patternBase.current)setRoofs(patternBase.current);patternBase.current=null;},
    apply:()=>{patternBase.current=null;},
  });
  const areaPattern=patternActions((base,o)=>{const r=patternRoof(base,active.id,o,edges);return {roofs:r.roofs,warning:r.overlap?tx('有副本与其他区域重叠，请检查'):null};});
  const objectPattern=(id:string)=>patternActions((base,o)=>{const r=base.find(v=>v.id===active.id)!,p=patternObstacle(r,id,o);return {roofs:base.map(v=>v===r?{...v,obstacles:p.obstacles}:v),warning:p.skipped?tx('{0} 个超出区域，已略过',p.skipped):null};});
  /** Line the other picked areas up with the key area; overlaps only warn. */
  const alignSelection=(edge:AlignEdge)=>{
    const ids=new Set(selection.slice(1));if(!ids.size)return;
    const next=roofs.map(r=>ids.has(r.id)?{...r,...alignRoof(r,active,edge,viewRotation)}:r);
    const clash=next.some(r=>ids.has(r.id)&&next.some(o=>o.id!==r.id&&overlaps(roofRect(o),roofRect(r))));
    setRoofs(next);setFileMessage(clash?tx('对齐后有区域重叠，请检查'):tx('已对齐到 {0}',active.name));
  };
  /** Objects line up with the key object on the screen's sides; panels on a rooftop building ride along. */
  const alignObjects=(edge:AlignEdge)=>{
    const key=selectedObstacle,ids=new Set(objectSelection.slice(1));if(!key||!ids.size)return;
    const world=(o:Obstacle)=>({...o,...toWorld(o,active),yaw:o.yaw+active.yaw}),target=world(key),shift=new Map<string,{x:number;z:number}>();
    const next=obstacles.map(o=>{if(!ids.has(o.id))return o;const n=alignRect(world(o),target,edge,viewRotation),p=toLocal(n,active);shift.set(o.id,{x:p.x-o.x,z:p.z-o.z});return {...o,...p,yaw:n.yaw-active.yaw};});
    setRoofs(rs=>rs.map(r=>r.id!==active.id?r:{...r,obstacles:next,arrays:r.arrays.map(a=>{const d=a.hostObstacleId?shift.get(a.hostObstacleId):undefined;return d?{...a,x:a.x+d.x,z:a.z+d.z}:a;})}));
    setFileMessage(tx('已对齐到 {0}',key.name));
  };
  const deleteObjects=(ids:string[])=>{
    const gone=new Set(ids);
    setRoofs(rs=>rs.map(r=>r.id!==active.id?r:{...r,obstacles:cleanupBrokenArrayGroups(r.obstacles.filter(o=>!gone.has(o.id))),arrays:r.arrays.filter(a=>!a.hostObstacleId||!gone.has(a.hostObstacleId))}));
    if(selectedObstacleId&&gone.has(selectedObstacleId))setSelectedObstacle(null);
    setPickedObjects(prev=>prev.filter(id=>!gone.has(id)));

    if(ids.length>1)setFileMessage(tx('已删除 {0} 个对象，可按 Ctrl+Z 撤回',ids.length));
  };
  const duplicateObjects=(ids:string[])=>{
    let list=active.obstacles;const made:string[]=[];
    for(const id of ids){
      const src=list.find(o=>o.id===id);if(!src)continue;
      const next=pasteObstacle({...active,obstacles:list},src);
      if(!next)break;
      list=next;made.push(next[next.length-1].id);
    }
    if(!made.length){setFileMessage(tx('当前区域没有空位放置副本'));return;}
    setRoofs(rs=>rs.map(r=>r.id!==active.id?r:{...r,obstacles:list}));
    setSelected(null);setSelectedObstacle(made[0]);setPickedObjects(made.slice(1));
    setFileMessage(tx('已复制 {0} 个对象',made.length));
  };
  const applyObjectEdit=(ids:string[],patch:ElementPatch)=>{
    const targetSet=new Set(ids);
    if(patch.height!==undefined&&obstacles.some(o=>o.topLayout&&targetSet.has(o.id)))setAnnexHeight(patch.height);
    setRoofs(rs=>rs.map(r=>{
      if(r.id!==active.id)return r;
      let affectsLayout=false;
      const nextObstacles=r.obstacles.map(o=>{
        if(!targetSet.has(o.id))return o;
        const nextName=ids.length===1&&patch.name!==undefined?patch.name:o.name;
        const nextHeight=o.kind==='keepout'||patch.height===undefined?o.height:Math.max(0.2,patch.height);
        const nextWidth=patch.width!==undefined?Math.max(0.2,patch.width):o.width;
        const nextDepth=patch.depth!==undefined?Math.max(0.2,patch.depth):o.depth;
        const sizeChanged=Math.abs(nextWidth-o.width)>1e-6||Math.abs(nextDepth-o.depth)>1e-6;
        const nextTop=o.topLayout&&patch.topLayout?patch.topLayout:o.topLayout;
        const topChanged=o.topLayout&&nextTop&&(o.topLayout.enabled!==nextTop.enabled||o.topLayout.tilt!==nextTop.tilt||o.topLayout.edge!==nextTop.edge||annexParapetHeight(o.topLayout)!==annexParapetHeight(nextTop));
        if(sizeChanged||nextHeight!==o.height||topChanged)affectsLayout=true;
        return {...o,name:nextName,height:nextHeight,width:nextWidth,depth:nextDepth,...(nextTop?{topLayout:nextTop}:{})};
      });
      if(affectsLayout)return invalidateRoofLayoutForElements(r,nextObstacles);
      const next={...r,obstacles:nextObstacles};
      return {...next,layoutSignature:r.layoutSignature===layoutSignatureFor(r,edges,layoutShadowSources(rs,true))?layoutSignatureFor(next,edges,layoutShadowSources(rs,true)):r.layoutSignature};
    }));

  };
  const applyObjectArray=(targetId:string,spec:ElementArraySpec)=>{
    try{
      const res=prepareElementArray(active,targetId,spec);
      if(res.skipped>0&&res.memberIds.length<2){setFileMessage(tx('区域空间不足，未能生成阵列'));return false;}
      setRoofs(rs=>rs.map(r=>r.id!==active.id?r:invalidateRoofLayoutForElements(r,res.obstacles)));
      if(spec.properties?.height!==undefined&&obstacles.some(o=>o.id===targetId&&o.topLayout))setAnnexHeight(spec.properties.height);
      setSelected(null);setSelectedObstacle(res.memberIds[0]??null);setPickedObjects(res.memberIds.slice(1));
      setFileMessage(res.skipped>0?tx('{0} 个超出区域，已略过',res.skipped):res.memberIds.length>1?tx('已生成 {0} 个阵列要素',res.memberIds.length):'');
      return true;
    }catch(e){setFileMessage((e as Error).message);return false;}
  };
  const ungroupArray=(groupId:string)=>{
    setRoofs(rs=>rs.map(r=>{if(r.id!==active.id)return r;const next={...r,obstacles:ungroupObstacleArray(r.obstacles,groupId)};return {...next,layoutSignature:r.layoutSignature===layoutSignatureFor(r,edges,layoutShadowSources(rs,true))?layoutSignatureFor(next,edges,layoutShadowSources(rs,true)):r.layoutSignature};}));
    setFileMessage(tx('已解散阵列组'));
  };
  const duplicateActiveRoof=()=>{
    try{
      const r=pasteRoof(roofs,active,edges),created=r.roofs[r.roofs.length-1];
      setRoofs(r.roofs);chooseRoof(created.id);
      setFileMessage(r.overlap?tx('{0} 与其他区域重叠，请检查',created.name):tx('已复制 {0}',created.name));
    }catch(e){setFileMessage((e as Error).message);}
  };
  const changeActiveRoofType=(kind:'flat'|'gable'|'single')=>{
    try{
      const nextRoof=bindModule(applyRegionForm(active,kind));
      setRoofs(rs=>rs.map(r=>r.id!==active.id?r:{...nextRoof,arrays:[],previous:null,layoutSignature:'',layoutMessage:''}));
      setSelected(null);
    }catch(e){setFileMessage((e as Error).message);}
  };
  const toggleActiveShadingOnly=()=>{
    if(active.carport)return;
    if(active.canopyZones?.length){setFileMessage(tx('请先删除屋面上的光伏棚，再更改屋面类型'));return;}
    const nextShading=!active.shadingOnly;
    setRoofs(rs=>rs.map(r=>r.id!==active.id?r:{...r,shadingOnly:nextShading||undefined,...(nextShading?{arrays:[],previous:null,layoutSignature:'',layoutMessage:''}:{})}));
    setSelected(null);
    setFileMessage(nextShading?tx('{0} 已设为仅作遮挡（不参与布置）',active.name):tx('{0} 已恢复为可布置屋面',active.name));
  };
  const deleteSelection=()=>{
    if(selection.length<2){removeActiveRoof();return;}
    const gone=new Set(selection),remaining=roofs.filter(r=>!gone.has(r.id)),placeholder=remaining.length?undefined:roofFromPrevious(active,tx('屋面 1'));
    setHasSelection(!placeholder);setActiveSelected(!placeholder);setRoofs(placeholder?[placeholder]:remaining);setActiveId(placeholder?.id??remaining[0].id);setPicked([]);setSelected(null);setSelectedObstacle(null);
    if(placeholder&&baseImage)setBaseImage({...baseImage,frame:undefined});
    setDeletedRoof(undefined);setFileMessage(tx('已删除 {0} 个区域，可按 Ctrl+Z 撤回',selection.length));
  };
  /** Manual edits to one or more module arrays inside the active area. */
  const withArrays=(change:(arrays:PVArray[])=>PVArray[],nextSelected?:string|null)=>{
   setRoofs(rs=>rs.map(r=>r.id!==active.id?r:{...r,arrays:change(r.arrays),previous:null}));
   if(nextSelected!==undefined)setSelected(nextSelected);
  };
  /**
   * Re-run layout for ONLY the slope containing `anchorId`: the moved array stays pinned at its new
   * spot, every other slope keeps its arrays, and the rest of the anchor's slope is regenerated so
   * the vacated space is filled. Returns the original list on any layout error.
   */
  const refillSlope=(current:PVArray[],anchorId:string):PVArray[]=>{
   const anchor=current.find(a=>a.id===anchorId);
   if(!anchor||!locationResolved(sunSettings)||!designRays.length||active.shadingOnly)return current;
   const slopeIds=slopeArrayIds(current,anchorId,roof,active.pitch);
   // Pin only the moved array; all other arrays on that slope are regenerated. Arrays on other
   // slopes become keep-outs so the regenerated slope cannot intrude on them.
   const keepouts=fixedArrayObstacles(current.filter(a=>!slopeIds.has(a.id)||a.id===anchorId),a=>a.name);
   try{
    const neighbors=neighborShadowCasters(active,shadowSources);
    const opts={
     ...layoutOptions,removeIsolated:true,alignment:layoutOptions.alignment??DEFAULT_WORKBENCH_ALIGNMENT,
     ...activeEdges,carport:active.carport,pitch:active.pitch,wallHeight,module:moduleSpec,
     roofYaw:geographicYaw(active),
     limit:MAX_PROJECT_PANELS-totals(roofs.filter(r=>r.id!==active.id)).count,
    };
    // A custom ridge needs the frame transform; layoutRoof applies it and returns arrays in roof-local coords.
    const fresh=active.pitch?.ridge
     ? layoutRoof({...active,obstacles:[...obstacles,...keepouts]},opts,neighbors).arrays
     : autoLayout(roof,[...obstacles,...keepouts],opts,neighbors).arrays;
    return mergeSlopeRefill(current,fresh,new Set([anchorId]),roof,active.pitch);
   }catch{return current;}
  };
  /** Move one array (nudge / numeric offset) and refresh only its slope. */
  const moveArrayAndRefill=(id:string,next:PVArray)=>{
   withArrays(current=>refillSlope(current.map(a=>a.id===id?next:a),id),id);
  };
  /* Keyboard nudges move instantly and defer the layout re-run until typing pauses. */
  const moveArrayOnly=(id:string,next:PVArray)=>withArrays(current=>current.map(a=>a.id===id?next:a),id);
  const refillLatest=useRef(refillSlope);refillLatest.current=refillSlope;
  const refillTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const scheduleRefill=(id:string)=>{
   if(refillTimer.current)clearTimeout(refillTimer.current);
   refillTimer.current=setTimeout(()=>{
    refillTimer.current=null;
    setRoofs(rs=>rs.map(r=>r.id!==active.id?r:{...r,arrays:refillLatest.current(r.arrays,id),previous:null}));
    setFileMessage(tx('已刷新本坡面'));
   },350);
  };
  useEffect(()=>()=>{if(refillTimer.current)clearTimeout(refillTimer.current);},[]);
  const updateArray=(id:string,next:PVArray)=>{
   const old=arrays.find(a=>a.id===id);
   const moved=!!old&&(Math.abs(old.x-next.x)>1e-9||Math.abs(old.z-next.z)>1e-9);
   withArrays(current=>{
    const updated=current.map(a=>a.id===id?next:a);
    return moved?refillSlope(updated,id):updated;
   },id);
   setArrayEditorId(null);
   setFileMessage(moved?tx('已移动阵列 {0} 并刷新本坡面',next.name):tx('已更新阵列 {0}',next.name));
  };
  const deleteArrays=(ids:string[])=>{
   const gone=new Set(ids);if(!gone.size)return;
   withArrays(arrays=>arrays.filter(a=>!gone.has(a.id)),null);
   setFileMessage(tx('已删除 {0} 个阵列，可按 Ctrl+Z 撤回',gone.size));
  };
  const duplicateArrays=(ids:string[])=>{
   const source=active.arrays.filter(a=>ids.includes(a.id));if(!source.length)return;
   if(active.arrays.reduce((n,a)=>n+a.rows*a.columns,0)+source.reduce((n,a)=>n+a.rows*a.columns,0)>MAX_PROJECT_PANELS){setFileMessage(tx('已达项目组件数量上限'));return;}
   const used=new Set(active.arrays.map(a=>a.id)),made:string[]=[];
   const copies=source.map(a=>{
    const base=copyArray(a,newId(),nextArrayName(a.name,used));used.add(base.id);made.push(base.id);
    const shift=arrayStep(a);
    return {...base,x:a.x+shift.x,z:a.z+shift.z};
   });
   withArrays(arrays=>[...arrays,...copies],made[0]??null);
   setFileMessage(tx('已复制 {0} 个阵列，拖动可移动到整齐位置',made.length));
  };
  const alignArrays=(ids:string[],edge:AlignEdge)=>{
   const key=active.arrays.find(a=>a.id===ids[0]),others=active.arrays.filter(a=>ids.slice(1).includes(a.id));
   if(!key||!others.length)return;
   const target=footprint(key),moved=others.map(a=>{
    const rect=footprint(a),next=alignRect(rect,target,edge,viewRotation);
    return {...a,x:a.x+(next.x-rect.x),z:a.z+(next.z-rect.z)};
   });
   const byId=new Map(moved.map(a=>[a.id,a]));
   withArrays(arrays=>arrays.map(a=>byId.get(a.id)??a),key.id);
   setFileMessage(tx('已对齐 {0} 个阵列',moved.length));
  };
  /** Continuous copy: pick a module array, snap its duplicate to the panel seam grid, place with left click, right click to finish. */
  const copyPanel=panel==='roof'||panel==='layout';
  const copyActive=copyTool&&entry==='workspace'&&copyPanel&&mode==='top'&&!viewOnly&&!inlineDrawing&&!overlayOpen&&!running&&!stress&&navigationMode!=='pan'&&!measureTool;
  const placeGhost=(point:Point|null)=>{
   const session=copyRef.current;if(!session||!point)return;
   const local=toLocal(point,activeRef.current);
   let snapped=snapToArrayGrid(local,{x:session.source.x,z:session.source.z},session.pitch);
   // Clicking the source leaves the ghost exactly on it. Show the first copy on the next seam instead,
   // so the user can see it immediately and a right-click without moving still produces a copy.
   if(!session.last&&Math.abs(snapped.x-session.source.x)<1e-6&&Math.abs(snapped.z-session.source.z)<1e-6){
    const yaw=session.pitch.yaw;
    snapped={x:session.source.x+session.pitch.z*Math.sin(yaw),z:session.source.z+session.pitch.z*Math.cos(yaw)};
   }
   setGhost({...session.source,id:'copy-ghost',name:session.ghostName,x:snapped.x,z:snapped.z});
  };
  const commitGhost=()=>{
   const session=copyRef.current,g=ghostRef.current;if(!session||!g)return;
   if(session.last&&Math.abs(session.last.x-g.x)<1e-6&&Math.abs(session.last.z-g.z)<1e-6)return;
   // A click that never left the source only selects it; the first real placement must be on another seam.
   if(!session.last&&Math.abs(session.source.x-g.x)<1e-6&&Math.abs(session.source.z-g.z)<1e-6)return;
   const roofNow=activeRef.current;
   const used=roofNow.arrays.reduce((n,a)=>n+a.rows*a.columns,0)+g.rows*g.columns;
   if(used>MAX_PROJECT_PANELS){
     copyRef.current=null;setGhost(null);setCopyTool(false);setCopyCount(0);
     setFileMessage(tx('已达项目组件数量上限，连续复制结束'));return;
   }
   const id=newId(),name=nextArrayName(session.source.name,session.names);
   session.ids.add(id);session.names.add(name);session.last={x:g.x,z:g.z};session.count++;
   const placed:PVArray={...g,id,name};
   setRoofs(rs=>rs.map(r=>r.id!==session.roofId?r:{...r,arrays:[...r.arrays,placed],previous:null}));
   setSelected(id);
   setCopyCount(session.count);
   session.ghostName=nextArrayName(session.source.name,session.names);
   setGhost({...session.source,id:'copy-ghost',name:session.ghostName,x:g.x,z:g.z});
   setFileMessage(tx('已放置 {0}，继续左键放置，右键结束',name));
  };
  const cancelCopy=()=>{const wasActive=!!copyRef.current||copyTool;copyRef.current=null;setGhost(null);setCopyTool(false);setCopyCount(0);if(wasActive)setFileMessage(tx('已退出连续复制'));};
  const finishCopy=()=>{
   const session=copyRef.current;if(!session){setCopyTool(false);return;}
   commitGhost();
   const count=copyRef.current?.count??session.count;
   copyRef.current=null;setGhost(null);setCopyTool(false);setCopyCount(0);
   setFileMessage(tx('连续复制结束，共放置 {0} 个阵列',count));
  };
  const startCopy=()=>{
   if(entry!=='workspace'||viewOnly||inlineDrawing||!copyPanel||mode!=='top'||!hasSelection||!activeSelected)return;
   setMeasureTool(null);setNavigationMode('select');setOverlayOpen(false);setSunOpen(false);setDisplayOpen(false);setCanvasMenu(null);setPatternAt(null);
   copyRef.current=null;setGhost(null);setCopyCount(0);setCopyTool(true);
   setFileMessage(tx('拼缝连续复制：点击要复制的组件，移动鼠标按拼缝吸附，左键放置，右键结束'));
  };
  const copyApi:CopySnapControl={
   active:()=>copyActive,
   pick:(point,hitId)=>{
    if(!point){setFileMessage(tx('请点击屋面内的组件'));return;}
    const session=copyRef.current,current=activeRef.current;
    if(!session){
     const t=hitId?parseCanvasId(hitId):undefined;
     const picked=t?.kind==='array'&&t.roofId===current.id?current.arrays.find(a=>a.id===t.arrayId):undefined;
     const source=picked??findArrayAt(point,current.arrays,current);
     if(!source){setFileMessage(tx('请点击要复制的组件阵列，而不是屋面空白区域'));return;}
     const names=new Set(current.arrays.map(a=>a.name));
     copyRef.current={roofId:current.id,source,pitch:arrayPitch(source),ids:new Set(current.arrays.map(a=>a.id)),names,ghostName:nextArrayName(source.name,names),count:0};
     setFileMessage(tx('已选择 {0}：移动鼠标按拼缝吸附，左键放置，右键结束',source.name));
     placeGhost(point);return;
    }
    commitGhost();placeGhost(point);
   },
   move:point=>{if(copyRef.current)placeGhost(point);},
   finish:finishCopy,
   cancel:cancelCopy,
  };
  const copyApiRef=useRef(copyApi);copyApiRef.current=copyApi;
  useEffect(()=>{
   if(!copyTool)return;
   const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!e.defaultPrevented&&!isTextEditing(e.target)){e.preventDefault();copyApiRef.current.cancel();}};
   window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
  },[copyTool]);
  useEffect(()=>{if(measureTool&&copyTool)cancelCopy();},[measureTool]);
  /** Arrow keys nudge the selected array by a fine free step along its own axes; Shift moves 5 steps. */
  const nudgeKeys=useRef({selectedId,copyPanel,entry,mode,viewOnly,inlineDrawing,overlayOpen,running,stress,navigationMode,copyTool,measureTool,arrays,blocked:false,nudge:moveArrayOnly,refill:scheduleRefill});
  nudgeKeys.current={selectedId,copyPanel,entry,mode,viewOnly,inlineDrawing,overlayOpen,running,stress,navigationMode,copyTool,measureTool,arrays,blocked:!!arrayEditorId||!!settingsTab||newProjectOpen||layoutReportOpen||!!addonOpen||imageOpen||!!canvasMenu,nudge:moveArrayOnly,refill:scheduleRefill};
  useEffect(()=>{
   const dirs:Record<string,NudgeDirection>={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down'};
   const key=(e:KeyboardEvent)=>{
    const k=nudgeKeys.current,dir=dirs[e.key];if(!dir)return;
    if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||isTextEditing(e.target))return;
    if(k.blocked||k.entry!=='workspace'||k.viewOnly||k.inlineDrawing||k.overlayOpen||k.running||k.stress||k.copyTool||k.measureTool||k.navigationMode==='pan'||k.mode!=='top'||!k.copyPanel||!k.selectedId)return;
    const a=k.arrays.find(v=>v.id===k.selectedId);if(!a)return;
    e.preventDefault();
    const moved=nudgeArray(a,dir,e.shiftKey?5:1);
    if(moved.x===a.x&&moved.z===a.z)return;
    k.nudge(a.id,moved);k.refill(a.id);
   };
   window.addEventListener('keydown',key);
   return()=>window.removeEventListener('keydown',key);
  },[]);
  /** Per-slope layout start: pick a point on the 2D canvas to move that slope's first band. */
  const [slopePick,setSlopePick]=useState<number|null>(null);
  const slopePickActive=slopePick!==null&&panel==='layout'&&mode==='top'&&!viewOnly&&!inlineDrawing&&!overlayOpen&&!running&&!stress&&navigationMode!=='pan'&&!copyTool&&!measureTool;
  const pickSlopeStart=(side:number)=>{
   if(viewOnly||inlineDrawing||panel!=='layout'||mode!=='top')return;
   setCopyTool(false);setMeasureTool(null);setNavigationMode('select');setOverlayOpen(false);setSunOpen(false);setDisplayOpen(false);setCanvasMenu(null);
   setSlopePick(side);
   setFileMessage(tx('请在 2D 画布上点击坡面，设定该坡面的组件起始位置；右键取消'));
  };
  const slopePickApi:SlopePickControl={
   active:()=>slopePickActive,
   pick:point=>{
    const side=slopePick;if(side===null||!point)return;
    const current=activeRef.current,pitchNow=current.pitch;
    if(!pitchNow||pitchNow.kind!=='gable'){setSlopePick(null);return;}
    const local=toLocal(point,current);
    let value=Number((local[pitchNow.axis]).toFixed(4));
    // With a ventilator the bands run from the eaves toward the ridge, so the stored
    // start is a distance from that slope's eave instead of an absolute coordinate.
    if((current.ventilators??[]).length){
     const span=gableSpans(current.roof,pitchNow)[Math.floor(side/2)];
     if(span){
      const flipWork=!layoutOptions.portrait&&pitchNow.axis==='x';
      const workValue=flipWork?-value:value;
      const workEave=side%2===0?(flipWork?-span.end:span.start)+activeEdges.edge:(flipWork?-span.start:span.end)-activeEdges.edge;
      value=Number(Math.max(0,side%2===0?workValue-workEave:workEave-workValue).toFixed(4));
     }
    }
    setLayoutOptions(o=>{
     const current=o.sideStarts??[];const next=Array.from({length:Math.max(side+1,current.length)},(_,i)=>current[i]??null);next[side]=value;
     return {...o,sideStarts:next};
    });
    setSlopePick(null);
    setFileMessage(tx('已设置坡面起点 {0} m，请重新运行布置',value));
   },
   cancel:()=>{if(slopePick!==null){setSlopePick(null);setFileMessage(tx('已取消坡面起点设置'));}},
  };
  const slopePickApiRef=useRef(slopePickApi);slopePickApiRef.current=slopePickApi;
  useEffect(()=>{
   if(slopePick===null)return;
   const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!e.defaultPrevented&&!isTextEditing(e.target)){e.preventDefault();slopePickApiRef.current.cancel();}};
   window.addEventListener('keydown',key);return ()=>window.removeEventListener('keydown',key);
  },[slopePick]);
  useEffect(()=>{setSlopePick(null);},[historyEpoch]);
  /** Ctrl+C / Ctrl+V on the Area tab: the selected obstacle or keep-out, otherwise the current area. */
  const clipboard=useRef<{area:RoofDesign}|{areas:RoofDesign[]}|{object:Obstacle}|{objects:Obstacle[]}|null>(null);
  const [hasClip,setHasClip]=useState(false);
  /** The pattern popover opened from the right-click menu, at the click. */
  const [patternAt,setPatternAt]=useState<{x:number;y:number;objectId?:string;n:number}|null>(null);
  useEffect(()=>{setPatternAt(null);},[panel,hasSelection,entry,active.id]);
  const copySelection=()=>{setHasClip(true);if(selectedObstacle&&objectSelection.length>1){clipboard.current={objects:objectSelection.map(id=>structuredClone(obstacles.find(o=>o.id===id)!))};setFileMessage(tx('已复制 {0} 个对象，Ctrl+V 粘贴',objectSelection.length));}else if(selectedObstacle){clipboard.current={object:structuredClone(selectedObstacle)};setFileMessage(tx('已复制 {0}，Ctrl+V 粘贴',selectedObstacle.name));}else if(selection.length>1){clipboard.current={areas:selection.map(id=>structuredClone(roofs.find(r=>r.id===id)!))};setFileMessage(tx('已复制 {0} 个区域，Ctrl+V 粘贴',selection.length));}else{clipboard.current={area:structuredClone(active)};setFileMessage(tx('已复制 {0}，Ctrl+V 粘贴',active.name));}};
  const pasteSelection=(point=mode==='top'?pastePointer.current:undefined)=>{
    const clip=clipboard.current;if(!clip)return;
    if(point&&('objects' in clip||'object' in clip)){
      const clips='objects' in clip?clip.objects:[clip.object];
      const list=pasteObstaclesAt(active,clips,toLocal(point,active));
      if(!list){setFileMessage(tx('当前区域没有空位放置 {0}',clips[0].name));return;}
      const made=list.slice(active.obstacles.length);
      setRoofs(rs=>rs.map(r=>r.id===active.id?invalidateRoofLayoutForElements(r,list):r));
      setSelected(null);setSelectedObstacle(made[0].id);setPickedObjects(made.slice(1).map(o=>o.id));
      setFileMessage(made.length===1?tx('已粘贴 {0}',made[0].name):tx('已粘贴 {0} 个对象',made.length));return;
    }
    if('objects' in clip){let list=active.obstacles;const made:string[]=[];for(const o of clip.objects){const next=pasteObstacle({...active,obstacles:list},o);if(!next)break;list=next;made.push(next[next.length-1].id);}if(!made.length){setFileMessage(tx('当前区域没有空位放置 {0}',clip.objects[0].name));return;}setRoofs(rs=>rs.map(r=>r.id===active.id?{...r,obstacles:list}:r));setSelected(null);setSelectedObstacle(made[0]);setPickedObjects(made.slice(1));setFileMessage(tx('已粘贴 {0} 个对象',made.length));return;}
    if('object' in clip){const next=pasteObstacle(active,clip.object);if(!next){setFileMessage(tx('当前区域没有空位放置 {0}',clip.object.name));return;}setRoofs(rs=>rs.map(r=>r.id===active.id?{...r,obstacles:next}:r));setSelected(null);setSelectedObstacle(next[next.length-1].id);setFileMessage(tx('已粘贴 {0}',next[next.length-1].name));return;}
    if('areas' in clip){try{let next=roofs,overlap=false;const made:string[]=[];for(const area of clip.areas){const r=pasteRoof(next,area,edges);next=r.roofs;overlap||=r.overlap;made.push(next[next.length-1].id);}setRoofs(next);pickAreas(made);setFileMessage(overlap?tx('粘贴的区域与其他区域重叠，请检查'):tx('已粘贴 {0} 个区域',made.length));}catch(e){setFileMessage((e as Error).message);}return;}
    try{const r=pasteRoof(roofs,clip.area,edges),created=r.roofs[r.roofs.length-1];setRoofs(r.roofs);chooseRoof(created.id);setFileMessage(r.overlap?tx('{0} 与其他区域重叠，请检查',created.name):tx('已粘贴 {0}',created.name));}catch(e){setFileMessage((e as Error).message);}
  };
  const clipboardKeys=useRef({copy:copySelection,paste:pasteSelection,save:()=>{void save();},copyPasteEnabled:false,saveEnabled:false});
  clipboardKeys.current={copy:copySelection,paste:pasteSelection,save:()=>{void save();},copyPasteEnabled:workspaceKeys&&!viewOnly&&panel==='roof'&&hasSelection&&activeSelected,saveEnabled:entry==='workspace'&&!addonOpen&&!layoutAreaOpen&&!imageOpen&&!calibration&&!newProjectOpen&&!viewOnly};
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{const k=clipboardKeys.current;if(e.defaultPrevented||!(e.ctrlKey||e.metaKey)||e.altKey||e.shiftKey)return;const c=e.key.toLowerCase();if(c==='s'&&k.saveEnabled){e.preventDefault();k.save();return;}if(!k.copyPasteEnabled||isTextEditing(e.target))return;
      if(c==='c'&&!window.getSelection()?.toString()){e.preventDefault();k.copy();}else if(c==='v'&&clipboard.current){e.preventDefault();k.paste();}};
    window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);
  },[]);
  /** Stage every roof element on the existing canvas; no object is written until confirmation. */
  const addRegionObject=(requested:'obstacle'|'keepout'|'building'|'ventilator')=>{
    if(requested==='ventilator'){
      if(!active.pitch||active.pitch.kind!=='gable'){setFileMessage(tx('气楼需先创建双坡或连坡屋面'));return;}
      if(!baseImage){const blank=blankDrawing();setBaseImage(blank);drawingView.current??=blankDrawingInitialView(blank);}
      setDrawingDraft(null);setObjectDraft(null);setLayoutAreaOpen(false);setDrawingIntent('ventilator');setImageOpen(true);
      setMode('top');setNavigationMode('select');setMeasureTool(null);setCanvasMenu(null);setDisplayOpen(false);setSunOpen(false);setOverlayOpen(false);
      return;
    }
    const kind=requested==='building'?'obstacle':requested;
    const prefix=requested==='building'?tx('附属建筑'):kind==='keepout'?tx('禁布区'):tx('障碍物');
    let n=1;while(obstacles.some(object=>object.name===`${prefix} ${n}`))n++;
    setObjectDraft({id:newId(),kind,name:`${prefix} ${n}`,x:0,z:0,width:2,depth:2,yaw:0,height:kind==='keepout'?0:requested==='building'?annexHeight:obstacleHeight,...(requested==='building'?{topLayout:{enabled:false,tilt:10,edge:.5,parapetHeight:DEFAULT_ANNEX_PARAPET_HEIGHT}}:{})});
    setDrawingDraft(null);setCreatingBuilding(requested==='building');setDrawingIntent(kind);setDrawingTool(kind);setDrawingForm(undefined);
    setPanel('roof');setCollapsed(false);setMode('top');setNavigationMode('select');setSelected(null);setSelectedObstacle(null);setPickedObjects([]);setCanvasMenu(null);setDisplayOpen(false);setSunOpen(false);setOverlayOpen(false);setMeasureTool(null);
    if(!baseImage){const blank=blankDrawing();setBaseImage(blank);drawingView.current??=blankDrawingInitialView(blank);}
    setImageOpen(true);
  };
  const requestElementAction=(roofId:string,objectId:string,mode:'properties'|'array'='properties')=>{
    chooseRoof(roofId);setPanel('roof');setCollapsed(false);setCanvasMenu(null);setSelectedObstacle(objectId);
    setElementEditRequest(previous=>({roofId,objectId,mode,serial:(previous?.serial??0)+1}));
  };
  const startLayoutDrawing=(target:RoofDesign)=>{
    if(!canHostCanopies(target)||inlineDrawing||running||stress||baseImage&&!baseImage.metersPerPixel)return false;
    if(!baseImage){const blank=blankDrawing();setBaseImage(blank);drawingView.current??=blankDrawingInitialView(blank);}
    chooseRoof(target.id);setPanel('layout');setCollapsed(false);
    setMode('top');setNavigationMode('select');setMeasureTool(null);setCanvasMenu(null);setDisplayOpen(false);setSunOpen(false);setOverlayOpen(false);
    setDrawingIntent('keepout');setDrawingTool('keepout');setDrawingForm(undefined);
    setLayoutAreaOpen(true);setImageOpen(true);
    return true;
  };
  const openCanopyDrawing=(target:RoofDesign,id?:string)=>{
    const edit=id?target.canopyZones?.find(zone=>zone.id===id):undefined;
    if(id&&!edit||!startLayoutDrawing(target))return;
    setLimitDrawingIndex(undefined);setSelectedLimit(undefined);
    setCanopyDrawing({id:id??newId(),edit});
    if(id)setSelectedCanopy({roofId:target.id,id});
  };
  const openLimitedArea=(target:RoofDesign,index?:number)=>{
    const areas=definedLayoutAreas(target.layoutOptions);
    if(target.moduleSpec.kind==='lightweight'||index!==undefined&&!areas[index]||!startLayoutDrawing(target))return;
    setCanopyDrawing(undefined);setSelectedCanopy(undefined);
    setLimitDrawingIndex(index);setSelectedLimit(index===undefined?undefined:{roofId:target.id,index});
  };
  const deleteLimitedArea=(index:number)=>{
    setLayoutOptions(options=>{
      const layoutAreas=definedLayoutAreas(options).filter((_,i)=>i!==index);
      return {...options,layoutArea:undefined,layoutAreas:layoutAreas.length?layoutAreas:undefined,layoutAreaEnabled:layoutAreas.length>0};
    });
    setSelectedLimit(undefined);
  };
  const updateCanopyZone=(id:string,patch:Partial<RoofCanopy>)=>setRoofs(rs=>rs.map(r=>r.id===active.id
    ?{...r,canopyZones:r.canopyZones?.map(zone=>zone.id===id?{...zone,...patch}:zone)}:r));
  const deleteCanopyZone=(id:string)=>{
    setRoofs(rs=>rs.map(r=>r.id===active.id?{...r,canopyZones:r.canopyZones?.filter(zone=>zone.id!==id),
      arrays:r.arrays.filter(a=>a.canopyZoneId!==id),previous:null}:r));
    setSelectedCanopy(undefined);
  };
  // Canvas hits arrive as ids from the 3D view; see canvas-target.ts.
  function editCanvasObject(id:string){
    if(inlineDrawing||running||stress||baseImage&&!baseImage.metersPerPixel)return;
    const t=parseCanvasId(id),rid=targetRoofId(t),target=roofs.find(r=>r.id===rid);
    if(!rid||!target)return;
    if(t.kind==='canopy'){openCanopyDrawing(target,t.zoneId);return;}
    if(t.kind==='limit'){openLimitedArea(target,t.index);return;}
    const object=t.kind==='object'?target.obstacles.find(o=>o.id===t.objectId):undefined;
    if(t.kind==='object'&&!object)return;
    chooseRoof(rid);setPanel('roof');setMode('top');setCollapsed(false);setCanvasMenu(null);
    setNavigationMode('select');setMeasureTool(null);setOverlayOpen(false);setDisplayOpen(false);setSunOpen(false);
    setDrawingForm(undefined);cancelCopy();
    if(t.kind==='array'){
      const a=target.arrays.find(v=>v.id===t.arrayId);
      if(a){setSelected(a.id);setArrayEditorId(a.id);}
      return;
    }
    if(object){
      setDrawingDraft(null);setObjectDraft({...object});setSelectedObstacle(object.id);
      setDrawingIntent('reshape-object');setDrawingTool(object.kind==='keepout'?'keepout':'obstacle');
    }else{
      setObjectDraft(null);setDrawingDraft(structuredClone(target));
      setDrawingIntent('reshape');setDrawingTool(target.carport&&!target.carport.canopy?'carport':'roof');
    }
    if(!baseImage){
      const blank=blankDrawing();setBaseImage(blank);drawingView.current=undefined;
    }
    setImageOpen(true);
  }
  const openCanvasMenu=(id:string,x:number,y:number,point?:Point)=>{
    const t=parseCanvasId(id);
    if(t.kind==='overlay'){setSelectedOverlay(t.overlayId);return;}
    if(t.kind==='canopy'){pickKey(t.roofId);setSelectedCanopy({roofId:t.roofId,id:t.zoneId});return;}
    if(t.kind==='limit'){pickKey(t.roofId);setSelectedLimit({roofId:t.roofId,index:t.index});return;}
    if(t.kind==='object'){if(!(t.roofId===active.id&&objectSelection.includes(t.objectId))){chooseRoof(t.roofId);setSelectedObstacle(t.objectId);}}else pickKey(t.roofId);
    setCanvasMenu({id,x,y,point});
  };
  const selectOnCanvas=(id?:string|null,add=false)=>{
    const t=id?parseCanvasId(id):undefined;
    // A plain click on empty canvas clears the entire selection in one step,
    // on every workflow page. Preserve modifier-drag additive box selection.
    if(!t){
      if(add)return;
      setActiveSelected(false);setSelected(null);setSelectedObstacle(null);
      setPicked([]);setPickedObjects([]);setSelectedOverlay(null);
      setSelectedCanopy(undefined);
      setSelectedLimit(undefined);
      setCanvasMenu(null);setPatternAt(null);
      return;
    }
    if(t?.kind==='overlay'){setSelectedOverlay(t.overlayId);return;}
    if(overlayOpen){setSelectedOverlay(null);return;}
    // The direction marker always belongs to the active roof.
    if(t?.kind==='direction'){
      if(active.carport?.canopy){
        const c=active.carport.canopy,index=canopyDirections.indexOf(c.direction);
        updateCarport({...active.carport,canopy:{...c,direction:canopyDirections[(index+1)%canopyDirections.length]}});
      }else if(active.carport)updateCarport({...active.carport,startEnd:active.carport.startEnd==='end'?'start':'end'});
      else if(layoutOptions.azimuth!==undefined)setLayoutOptions({...layoutOptions,azimuth:normalizeAzimuth(layoutOptions.azimuth+90)});
      else{
        const currentEdge=resolvedRoofEdge(layoutOptions,active.roof)??(layoutDirection(layoutOptions)+2)%4;
        setLayoutOptions({...layoutOptions,roofEdge:(currentEdge+1)%(active.roof.outline?.length??4)});
      }
      return;
    }
    if(t?.kind==='pitch'){setRoofs(rs=>rs.map(r=>r.id===t.roofId?r.carport?flipCarportSlope(r):r.pitch?{...r,pitch:turnPitch(r.pitch,r.roof)}:r:r));return;}
    if(t.kind==='canopy'){pickKey(t.roofId);setSelectedLimit(undefined);setSelectedCanopy({roofId:t.roofId,id:t.zoneId});setCollapsed(false);return;}
    if(t.kind==='limit'){pickKey(t.roofId);setSelectedCanopy(undefined);setSelectedLimit({roofId:t.roofId,index:t.index});setCollapsed(false);return;}
    setSelectedCanopy(undefined);
    setSelectedLimit(undefined);
    if(add&&(t.kind==='site'||t.kind==='array')){togglePicked(t.roofId);return;}
    if(t.kind==='site'){pickKey(t.roofId);setCollapsed(false);return;}
    if(t.kind==='object'){
      const same=t.roofId===active.id;
      if(add&&same&&selectedObstacle){const ids=objectSelection.includes(t.objectId)?objectSelection.filter(v=>v!==t.objectId):[...objectSelection,t.objectId];if(ids.length){setSelectedObstacle(ids[0]);setPickedObjects(ids.slice(1));}return;}
      if(same&&objectSelection.length>1&&objectSelection.includes(t.objectId)){setSelectedObstacle(t.objectId);setPickedObjects(objectSelection.filter(v=>v!==t.objectId));return;}
      if(!same)chooseRoof(t.roofId);else setActiveSelected(true);setSelected(null);setSelectedObstacle(t.objectId);setPickedObjects([]);setCollapsed(false);return;
    }
    if(t.kind!=='array')return;
    const a=roofs.find(r=>r.id===t.roofId)?.arrays.find(v=>v.id===t.arrayId);
    if(a)arrayDragRef.current={roofId:t.roofId,arrayId:a.id,start:{x:a.x,z:a.z}};
    pickKey(t.roofId);setSelected(t.arrayId);setCollapsed(false);setPanel('roof');
  };
  /** Drag whole areas and elements on the Area tab. Edit handles belong to the drawing overlay. */
  const moveOnCanvas=(id:string,x:number,z:number)=>{
    const t=parseCanvasId(id);
    if(t.kind==='overlay'){setImageOverlays(items=>items.map(o=>o.id!==t.overlayId?o:t.corner===undefined?{...o,x,z}:resizeOverlay(o,{x,z},t.corner)));return;}
    const unit=metersPerPixel.current;
    // Drag a single array: only its own x/z change, following the pointer freely (no seam snapping).
    // The slope is refilled on pointer release via onMoveEnd.
    if(t.kind==='array'&&copyPanel&&!running&&!stress){
      setRoofs(rs=>{const r=rs.find(v=>v.id===t.roofId);if(!r)return rs;
        const a=r.arrays.find(v=>v.id===t.arrayId);if(!a)return rs;
        const local=toLocal({x,z},r);
        if(Math.abs(local.x-a.x)<1e-6&&Math.abs(local.z-a.z)<1e-6)return rs;
        return rs.map(v=>v.id!==r.id?v:{...v,arrays:v.arrays.map(item=>item.id!==a.id?item:{...item,x:local.x,z:local.z}),previous:null});});
      return;
    }
    if(t.kind!=='object'&&panel==='roof'&&!running&&!stress){
      const ids=new Set(selection.includes(t.roofId)?selection:[t.roofId]);
      setRoofs(rs=>{const r=rs.find(v=>v.id===t.roofId);if(!r)return rs;
        const from=r;
        let dx=x-from.x,dz=z-from.z;
        const moving=rs.filter(v=>ids.has(v.id)).map(v=>roofRect({...v,x:v.x+dx,z:v.z+dz}));
        const targets=rs.filter(v=>!ids.has(v.id)).map(roofRect);
        const snap=unit?snapDrawingMove(moving.map(corners),targets.map(corners),unit):undefined;
        if(snap&&!moving.some(m=>targets.some(target=>overlaps({...m,x:m.x+snap.x,z:m.z+snap.z},target)))){
          dx+=snap.x;dz+=snap.z;
        }
        return Math.abs(dx)+Math.abs(dz)<1e-9?rs:rs.map(v=>ids.has(v.id)?{...v,x:v.x+dx,z:v.z+dz}:v);});
      return;
    }
    if(t.kind!=='object')return;
    if(panel==='roof'&&!running&&!stress){
      const ids=new Set(t.roofId===active.id&&objectSelection.includes(t.objectId)?objectSelection:[t.objectId]);
      setRoofs(rs=>rs.map(r=>{const o=r.id===t.roofId?r.obstacles.find(v=>v.id===t.objectId):undefined;if(!o)return r;
        const p=toLocal({x,z},r);
        let dx=p.x-o.x,dz=p.z-o.z;
        const boundary={x:0,z:0,yaw:0,...r.roof};
        const moving=r.obstacles.filter(v=>ids.has(v.id)).map(v=>({...v,x:v.x+dx,z:v.z+dz}));
        const targets=[boundary,...r.obstacles.filter(v=>!ids.has(v.id))];
        const snap=unit?snapDrawingMove(moving.map(corners),targets.map(corners),unit):undefined;
        if(snap&&moving.every(m=>containsRect(boundary,{...m,x:m.x+snap.x,z:m.z+snap.z}))){
          dx+=snap.x;dz+=snap.z;
        }
        if(Math.abs(dx)+Math.abs(dz)<1e-9)return r;
        return invalidateRoofLayoutForElements(r,r.obstacles.map(v=>ids.has(v.id)?{...v,x:v.x+dx,z:v.z+dz}:v));}));
      return;
    }
  };

  const createBlankProject=()=>{
    saveTarget.current={};setProjectFile({});projectId.current=undefined;
    setHistoryEpoch(n=>n+1);loadDocument(blankDocument(readModuleLibrary()));setAddonOpen(null);setOverlayOpen(false);setSelectedOverlay(null);setPatternAt(null);setCanvasMenu(null);drawingView.current=undefined;setRestoredDrawingView(undefined);setDeletedRoof(undefined);
    setSelected(null);setSelectedObstacle(null);setActiveSelected(true);setSettingsTab(null);setImageOpen(false);setFileMessage('');
    setShowShadows(true);
    setStress(false);setRun(0);setProgress('');setReport(null);setMode('top');setPanel('roof');setCollapsed(false);setReset(n=>n+1);setNewProjectOpen(false);setEntry('new');
  };
  const saveTarget=useRef<WorkspaceSaveTarget>({});
  const [projectFile,setProjectFile]=useState<ProjectFileLocation>({});
  const workspaceSnapshot=(changes:Partial<ProjectExtras>={}):WorkspaceFile=>workspaceFromDocument({...projectDocument,...changes});
  const save = async(changes:Partial<ProjectExtras>={}):Promise<boolean> => {
    if(saving)return false;
    setSaving(true);
    try {const project=workspaceSnapshot(changes),target=saveTarget.current;
      parseWorkspace(JSON.stringify(project));const name=await downloadWorkspace(project,target);
      if(name&&target===saveTarget.current&&(target.name!==projectFile.name||target.path!==projectFile.path))setProjectFile({name:target.name,path:target.path});
      setSaveNotice({text:name?tx('已保存：{0}',name):tx('已取消保存'),id:Date.now()});return name!==null;
    }catch(e){const text=tx('保存失败：{0}',(e as Error).message);if(newProjectOpen)setFileMessage(text);setSaveNotice({text,error:true,id:Date.now()});return false;}finally{setSaving(false);}
  };
  const openingProject=useRef(false);
  /** `recent`: the file comes from the browser's recent projects, so it keeps that id. */
  const openFile = async(file?:File,recent?:{id:string;fileName?:string;filePath?:string})=>{
    if(!file||openingProject.current)return;
    openingProject.current=true;setImporting(true);setFileMessage(tx('正在打开项目…'));
    try{
      const d=documentFromWorkspace(parseWorkspace(await file.text()));
      const fileName=recent?recent.fileName:file.name;
      const desktop=desktopProjectFiles();
      const path=desktop?(recent?recent.filePath:desktop.getProjectPath?.(file)||undefined):undefined;
      saveTarget.current={name:fileName,path};setProjectFile({name:fileName,path});projectId.current=recent?.id;setHistoryEpoch(n=>n+1);
      loadDocument({...d,name:resolveProjectName(d.name,fileName)});
      setEntry('workspace');setDeletedRoof(undefined);setPanel('roof');setAddonOpen(null);setOverlayOpen(false);setSelectedOverlay(null);setPatternAt(null);setCanvasMenu(null);
      drawingView.current=undefined;setRestoredDrawingView(undefined);
      setSelected(null);setSelectedObstacle(null);setImageOpen(false);setMode('top');
      setCalibration(d.baseImage&&!d.baseImage.metersPerPixel?{mode:'rescale',base:d.baseImage}:null);
      setSettingsTab(locationResolved(d.sunSettings)?null:'project');setActiveSelected(true);setNewProjectOpen(false);setFileMessage('');setReset(n=>n+1);
    }catch(e){setFileMessage(tx('打开失败：')+(e as Error).message);}
    finally{openingProject.current=false;setImporting(false);}
  };
  const show3D=useCallback(()=>{setMode('3d');setOverlayOpen(false);setMeasureTool(null);copyRef.current=null;setGhost(null);setCopyTool(false);setCopyCount(0);},[]);
  const openReport=useCallback(()=>{
    setOverlayOpen(false);setMeasureTool(null);cancelCopy();setSlopePick(null);setAddonOpen(null);
    setLayoutReportOpen(true);
  },[cancelCopy]);
  // Capture the current 3D view as the report's aerial image. Keeps the user's chosen angle (scope:screen)
  // and includes the satellite base only when the 3D base toggle is on.
  const captureForReport=useCallback(()=>{
    if(mode!=='3d')return;
    try{
      const image=captureScene.current?.({scope:'screen',includeBase:showAerialBase&&!!(baseImage?.metersPerPixel&&!baseImage.blank),includeLabels:false,includeGrid:false,orientation:'current'});
      if(image){setReportAerial(image);setSaveNotice({text:tx('已更新报告鸟瞰图'),id:Date.now()});}
      else setSaveNotice({text:tx('截图失败，请稍后重试'),error:true,id:Date.now()});
    }catch{setSaveNotice({text:tx('截图失败，请稍后重试'),error:true,id:Date.now()});}
  },[mode,showAerialBase,baseImage]);
  const addonContext:AddonContext={project:projectDocument,active,running,setExtra,save,capture3D:mode==='3d'?()=>captureScene.current?.():undefined,show3D,close:()=>setAddonOpen(null)};
  function downloadLayoutImage(options:LayoutImageOptions){
    setCaptureError('');
    try{
      if(!captureScene.current)throw new Error(tx('画布正在加载，请稍后再试'));
      const link=document.createElement('a');
      link.href=captureScene.current(options);
      const site=options.scope==='site'?active.name.trim():undefined;
      const name=[projectName.trim()||tx('屋面方案'),site,mode==='top'?tx('2D 布置图'):tx('3D 布置图')].filter(Boolean).join(' - ');
      link.download=name.replace(/[\\/:*?"<>|\x00-\x1f]/g,'_')+'.png';
      link.click();
    }catch(error){
      setCaptureError(error instanceof Error&&error.name==='Error'?error.message:tx('图片导出失败'));
    }
  }
  const openAddon=workbenchAddons().find(a=>a.id===addonOpen);
  const recentFile=(r:NonNullable<Awaited<ReturnType<typeof readRecent>>>)=>new File([r.text],r.summary.fileName??`${r.summary.name}.json`,{type:'application/json'});
  // After F5: reopen the project this tab had open, on the same step.
  useEffect(()=>{
    if(!restoreId)return;
    let step:string|null=null;try{step=sessionStorage.getItem('pvlane.current-step');}catch{/* Storage may be unavailable. */}
    void readRecent(restoreId).then(async r=>{if(r){await openFile(recentFile(r),r.summary);if(step)setPanel(step);}}).catch(()=>{}).finally(()=>setRestoring(false));
  },[]);
  useEffect(()=>{try{sessionStorage.setItem('pvlane.current-step',panel);}catch{/* Storage may be unavailable. */}},[panel]);
  const flushAutosave=useRef<()=>Promise<void>>(undefined);
  const pendingAutosave=useRef<Promise<void>>(undefined);
  useEffect(()=>{
    if(entry!=='workspace'){if(!restoring)setCurrentProjectId();return;}
    if(baseImage&&!baseImage.metersPerPixel)return; // still calibrating a new drawing
    const id=projectId.current??=newProjectId(),project=workspaceFromDocument(projectDocument);setCurrentProjectId(id);
    const save=()=>{
      flushAutosave.current=undefined;
      const pending=(pendingAutosave.current??Promise.resolve())
        .then(()=>saveRecent(id,project,projectFile.name,projectFile.path))
        .then(()=>setAutosaveError(''),e=>setAutosaveError((e as Error).message));
      pendingAutosave.current=pending;
      return pending;
    };
    flushAutosave.current=save;const t=setTimeout(save,500);
    return ()=>clearTimeout(t);
  },[entry,projectDocument,projectFile]);
  useEffect(()=>{const flush=()=>flushAutosave.current?.();window.addEventListener('pagehide',flush);return ()=>window.removeEventListener('pagehide',flush);},[]);
  useEffect(()=>{
    if(entry!=='welcome'||restoring)return;
    let active=true;
    void (pendingAutosave.current??Promise.resolve()).then(listRecent)
      .then(items=>{if(active)setRecent(items);})
      .catch(()=>{if(active)setRecent([]);});
    return ()=>{active=false;};
  },[entry,restoring]);
  const openRecent=async(id:string)=>{
    let r:Awaited<ReturnType<typeof readRecent>>;
    try{r=await readRecent(id);}catch(e){setFileMessage(tx('打开失败：')+(e as Error).message);return;}
    if(!r){setFileMessage(tx('打开失败：这个项目已不存在'));setRecent(await listRecent().catch(()=>[]));return;}
    await openFile(recentFile(r),r.summary);
  };
  /** The logo goes home. Save now so the last half second of edits is not lost. */
  const goHome=()=>{flushAutosave.current?.();setFileMessage('');setAddonOpen(null);setImageOpen(false);setPatternAt(null);setCanvasMenu(null);setEntry('welcome');};
  useEffect(()=>{if(viewOnly&&panel!=='report')setPanel('report');},[viewOnly,panel]);
  const deleteRecent=async(id:string)=>{await removeRecent(id).catch(e=>setFileMessage(tx('删除失败：')+(e as Error).message));setRecent(await listRecent().catch(()=>[]));};
  /** Keep the imported drawing separate from the project until calibration is confirmed. */
  const loadImage=async(file?:File)=>{
    if(!file||importing)return;
    setImporting(true);setFileMessage(tx('正在读取底图…'));
    try{
      const base=await loadDrawing(file);
      setCalibration({mode:'import',base});setFileMessage('');
    }catch(e){setFileMessage((e as Error).message);}
    finally{setImporting(false);}
  };
  function confirmCalibration(base:BaseImage,straightenAngle=0){
    if(calibration?.mode==='rescale'){
      const next=recalibrateDrawing(projectDocument,base);
      loadDocument({...next,viewRotation:straightenAngle});
      setRestoredDrawingView(drawingView.current?{...drawingView.current}:undefined);
    }else{
      saveTarget.current={};setProjectFile({});projectId.current=undefined;setHistoryEpoch(n=>n+1);
      setBaseImage(base);clearForNewBase();setViewRotation(straightenAngle);setAddonOpen(null);setImageOverlays([]);setOverlayOpen(false);setSelectedOverlay(null);setDeletedRoof(undefined);
      drawingView.current=undefined;setRestoredDrawingView(undefined);setGlobalEdge(.5);setGlobalRidgeEdge(.5);
      const first={...newRegionDefaults(roofFromPrevious(active,tx('屋面 1'))),northAngle:base.northAngle};
      setRoofs([first]);setActiveId(first.id);setSelected(null);setSelectedObstacle(null);setPicked([]);setPickedObjects([]);
      setHasSelection(false);setActiveSelected(false);setPanel('roof');setCollapsed(false);setMode('top');setReset(n=>n+1);
    }
    setImageOpen(false);setSettingsTab(null);setCalibration(null);setFileMessage('');setEntry('workspace');
  }
  const runAll=()=>{
    if(!checkLocation())return;
    try{
      if(roofs.some((r,i)=>roofs.slice(i+1).some(s=>overlaps(roofRect(r),roofRect(s)))))throw new Error(tx('屋面之间存在重叠，请先调整轮廓'));
      let remaining=MAX_PROJECT_PANELS;
      const next=roofs.map(r=>{
        if(r.shadingOnly)return r;
        const result=layoutRoof(r,{...r.layoutOptions,removeIsolated:true,alignment:r.layoutOptions.alignment??DEFAULT_WORKBENCH_ALIGNMENT,...roofLayoutEdges(r,edges),carport:r.carport,pitch:r.pitch,module:r.moduleSpec,wallHeight:r.wallHeight,roofYaw:geographicYaw(r),limit:remaining},neighborShadowCasters(r,shadowSources));
        remaining-=result.count;
        return {...r,previous:r.arrays,arrays:result.arrays,layoutSignature:layoutSignatureFor(r,edges,shadowSources),layoutMessage:''};
      });
      const total=totals(next);
      setRoofs(next);setSelected(null);setFileMessage(tx('全部屋面已布置 · {0} 块 · {1} kWp',total.count,total.capacity.toFixed(1)));
    }catch(e){setFileMessage((e as Error).message);}
  };
  const updateCarport=(carport:CarportOptions)=>setRoofs(prev=>prev.map(r=>r.id===active.id?{...r,carport,previous:null}:r));
  const createRegion=(form:RegionForm)=>{
    setCreating(false);setDrawingIntent('create');setDrawingForm(form);
    if(baseImage&&!baseImage.metersPerPixel){setCalibration({mode:'rescale',base:baseImage});return;}
    const carport=form.endsWith('carport'),canopy=form==='solar-canopy',obstacleBuilding=form==='obstacle-building';
    const prefix=canopy?tx('光伏棚'):carport?tx('车棚'):obstacleBuilding?tx('障碍建筑'):form==='multi-gable'?tx('连坡屋面'):tx('屋面');
    let n=1;
    while(hasSelection&&roofs.some(r=>r.name===`${prefix} ${n}`))n++;
    const name=`${prefix} ${n}`;
    const r=newRegionDefaults(initialRegionForm(carport?carportFromPrevious(active,name):roofFromPrevious(active,name),form));
    if(baseImage||coreEdition&&(carport||canopy)){
      if(!baseImage){const blank=blankDrawing();setBaseImage(blank);drawingView.current=blankDrawingInitialView(blank);}
      setDrawingDraft(r);
      setPanel('roof');setCollapsed(false);setMode('top');setNavigationMode('select');setCanvasMenu(null);setDisplayOpen(false);setSunOpen(false);setOverlayOpen(false);setMeasureTool(null);
      setDrawingTool(carport?'carport':'roof');setImageOpen(true);return;
    }
    const empty=!hasSelection&&roofs.length===1&&!active.arrays.length&&!active.obstacles.length;
    if(!empty){const b=projectBounds(roofs);r.x=b.x+b.width/2+r.roof.width/2+2;}else r.name=`${prefix} 1`;
    setRoofs(empty?[r]:[...roofs,r]);chooseRoof(r.id);setPanel('roof');setMode('top');setReset(n=>n+1);
  };
  const bounds=projectBounds(roofs);
  const arrayPreview=useMemo(()=>{
    if(!elementArrayPreview||elementArrayPreview.roofId!==active.id||inlineDrawing)return;
    const {targetId,spec}=elementArrayPreview;
    try{
      const preview=prepareElementArray(active,targetId,spec,i=>'array-preview-'+targetId+'-'+i);
      if(!preview.skipped||preview.memberIds.length>=2)return preview;
    }catch{/* An invalid draft leaves the canvas on the last saved geometry. */}
  },[elementArrayPreview,active,inlineDrawing]);
  // layoutRoof() already writes ventilator top panels into r.arrays; deriving them
  // again here would duplicate both the geometry and the capacity count.
  const worldArrays=useMemo(()=>(hasSelection?roofs:[]).flatMap(r=>(objectDrawing||layoutAreaOpen||cuttingSpans||(areaDrawing&&drawingIntent==='reshape'))&&r.id===active.id?[]:r.arrays.map(a=>worldArray(a,r))),[hasSelection,roofs,objectDrawing,layoutAreaOpen,cuttingSpans,areaDrawing,drawingIntent,active.id]);
  const worldVentilators=useMemo(()=>(hasSelection?roofs:[]).flatMap(r=>(r.ventilators??[]).map(v=>worldVentilator(v,r))),[hasSelection,roofs]);
  const ghostWorld=useMemo(()=>copyGhost&&hasSelection?worldArray({...copyGhost,id:active.id+'/'+copyGhost.id},active):undefined,[copyGhost,hasSelection,active]);
  const worldObjects=useMemo(()=>(hasSelection?roofs:[]).flatMap(r=>(r.id===active.id&&arrayPreview?arrayPreview.obstacles:effectiveObstacles(r))
   .filter(o=>!(objectDrawing&&drawingIntent==='reshape-object'&&r.id===active.id&&o.id===objectDraft?.id)).map(o=>worldObstacle(o,r))),[hasSelection,roofs,active.id,arrayPreview,objectDrawing,drawingIntent,objectDraft?.id]);
  const sceneSites=useMemo(()=>{
    let planNum=0;
    return (hasSelection?roofs:[]).map(r=>{const geo=siteGeometry(r);return {...geo.rect,id:r.id,name:r.name,shadingOnly:r.shadingOnly,planNumber:r.shadingOnly?undefined:++planNum,capacity:panel==='layout'&&!r.shadingOnly?r.arrays.reduce((s,a)=>s+a.rows*a.columns*(a.module??defaultModule).power/1000,0):undefined,wallHeight:r.wallHeight,markerPitch:carportPitch(r),pitch:geo.pitch,carport:r.carport,flatHeight:r.flatHeight,
     layoutAreas:panel==='layout'?activeLayoutAreas(r.layoutOptions).flatMap((outline,index)=>layoutAreaOpen&&r.id===active.id&&index===limitDrawingIndex?[]:
      [{index,outline,selected:selectedLimit?.roofId===r.id&&selectedLimit.index===index}]):undefined,
     canopyZones:panel==='layout'?r.canopyZones?.flatMap((zone,i)=>canopyDrawing&&r.id===active.id&&zone.id===canopyDrawing.id?[]:
      [{id:zone.id,number:i+1,outline:zone.outline,selected:selectedCanopy?.roofId===r.id&&selectedCanopy.id===zone.id}]):undefined};});
  },[hasSelection,roofs,panel,selectedCanopy,canopyDrawing,active.id,selectedLimit,layoutAreaOpen,limitDrawingIndex]);
  const previewWorldIds=arrayPreview?.memberIds.map(id=>active.id+'/'+id);
  const resolvePreviewHit=(id:string|null)=>{
    if(!id?.startsWith('@o/')||!previewWorldIds?.includes(id.slice(3))||!elementArrayPreview)return id;
    return '@o/'+active.id+'/'+elementArrayPreview.targetId;
  };
  // An unresolved location still has default coordinates, so the overlay stays useful as a preview.
  const winterCheck=useMemo(()=>showWinterCheck&&hasSelection?winterCheckLines(roofs,designRays,true):undefined,[showWinterCheck,hasSelection,roofs,designRays]);
  // The Core canvas draws actual shaded areas separately. Red is reserved for geometry conflicts.
  const issuesOnCanvas=useMemo(()=>worldIssues(roofs,coreEdition?[]:designRays,true),[roofs,designRays]);
  const View = Three;
  const shadow=shadowNotice(sunSettings,hasSelection?roofs:[],edges,true);
  const pending=useMemo(()=>reportReadiness(roofs,{edge:globalEdge,ridge:globalRidgeEdge},true),[roofs,globalEdge,globalRidgeEdge]);
  const openHorizonCalibration=()=>{
    if(horizonDrawing){setImageOpen(false);return;}
    if(!baseImage){const blank=blankDrawing();setBaseImage(blank);drawingView.current=blankDrawingInitialView(blank);}
    setMode('top');setNavigationMode('select');setMeasureTool(null);setCanvasMenu(null);setDisplayOpen(false);setSunOpen(false);setOverlayOpen(false);
    setDrawingDraft(null);setObjectDraft(null);setLayoutAreaOpen(false);setDrawingIntent('horizon');setImageOpen(true);
  };
  const canopyEditRect=canopyDrawing?.edit?roofCanopyRect(canopyDrawing.edit):undefined;
  const limits=definedLayoutAreas(layoutOptions);
  const outline=limitDrawingIndex===undefined?undefined:limits[limitDrawingIndex];
  const limitEditRect=outline?polygonRect(outline.map(p=>toWorld(p,active)),active.yaw):undefined;
  const layoutAreasWith=(points:Point[])=>limitDrawingIndex===undefined?[...limits,points]:limits.map((area,i)=>i===limitDrawingIndex?points:area);
  const limitedAreaEditor=layoutAreaOpen&&!canopyDrawing?{
    initial:limitEditRect,
    problem:(points:Point[])=>layoutAreaProblem({layoutAreas:layoutAreasWith(points),layoutAreaEnabled:true},roof),
    apply:(points:Point[])=>{
      setLayoutOptions(options=>({...options,layoutArea:undefined,layoutAreas:layoutAreasWith(points),layoutAreaEnabled:true}));
      setSelectedLimit({roofId:active.id,index:limitDrawingIndex??limits.length});
    },
  }:undefined;
  const canopyEditor=canopyDrawing?{
    canopy:true,
    initial:canopyEditRect?{...canopyEditRect,...toWorld(canopyEditRect,active),yaw:canopyEditRect.yaw+active.yaw}:undefined,
    problem:(outline:Point[],yaw:number)=>roofCanopyProblem(active,newRoofCanopy(canopyDrawing.id,outline,yaw)),
    apply:(outline:Point[],yaw:number)=>{
      const zone=canopyDrawing.edit?{...canopyDrawing.edit,outline,yaw}:newRoofCanopy(canopyDrawing.id,outline,yaw);
      setRoofs(rs=>rs.map(r=>r.id!==active.id?r:{...r,canopyZones:canopyDrawing.edit?r.canopyZones?.map(item=>item.id===zone.id?zone:item):[...r.canopyZones??[],zone]}));
      setSelectedCanopy({roofId:active.id,id:zone.id});
    },
  }:undefined;
  const openCutSpans=()=>{
    if(!active.pitch?.spans)return;
    if(!baseImage){const blank=blankDrawing();setBaseImage(blank);drawingView.current=blankDrawingInitialView(blank);}
    setMode('top');setNavigationMode('select');setMeasureTool(null);setCanvasMenu(null);setDisplayOpen(false);setSunOpen(false);setOverlayOpen(false);
    setDrawingDraft(null);setObjectDraft(null);setLayoutAreaOpen(false);setHighlightedSpan(null);setDrawingIntent('cut-spans');setImageOpen(true);
  };
  const openRidge=()=>{
    if(!active.pitch||active.pitch.kind!=='gable')return;
    if(!baseImage){const blank=blankDrawing();setBaseImage(blank);drawingView.current=blankDrawingInitialView(blank);}
    setMode('top');setNavigationMode('select');setMeasureTool(null);setCanvasMenu(null);setDisplayOpen(false);setSunOpen(false);setOverlayOpen(false);
    setDrawingDraft(null);setObjectDraft(null);setLayoutAreaOpen(false);setDrawingIntent('ridge');setImageOpen(true);
  };
  const commitRidge=(ridge:{a:import('./domain').Point;b:import('./domain').Point})=>{
    setRoofs(rs=>{
      const next=rs.map(r=>r.id===active.id?{...r,pitch:r.pitch?{...r.pitch,ridge}:r.pitch,previous:null,layoutSignature:''}:r);
      const region=next.find(r=>r.id===active.id);
      if(!region||!region.pitch?.ridge)return next;
      const fresh=relayoutForRidge(region,next);
      return fresh?next.map(r=>r.id===active.id?{...r,arrays:fresh.arrays,layoutSignature:fresh.signature,layoutMessage:''}:r):next;
    });
    setFileMessage(tx('已设置自定义屋脊线，请重新运行布置'));
  };
  const commitVentilator=(ridge:{a:import('./domain').Point;b:import('./domain').Point})=>{
    let index=1;
    while((active.ventilators??[]).some(v=>v.name===tx('气楼 {0}',index)))index++;
    setVentilatorDraft({vent:newVentilator(ridge.a,ridge.b,index),editing:false});
  };
  const confirmVentilator=(vent:RoofVentilator)=>{
    const editing=ventilatorDraft?.editing;
    setRoofs(rs=>rs.map(r=>{
      if(r.id!==active.id)return r;
      const list=r.ventilators??[];
      const next=editing?list.map(v=>v.id===vent.id?vent:v):[...list,vent];
      return {...r,ventilators:next,previous:null,layoutSignature:''};
    }));
    // Recompute layout so arrays avoid the ventilator and top panels are included.
    setRoofs(rs=>{
      const target=rs.find(r=>r.id===active.id);
      if(!target)return rs;
      try{
        const result=layoutRoof(target,{...layoutOptions,removeIsolated:true,alignment:layoutOptions.alignment??DEFAULT_WORKBENCH_ALIGNMENT,...activeEdges,carport:target.carport,pitch:target.pitch,wallHeight,module:moduleSpec,roofYaw:geographicYaw(target),limit:MAX_PROJECT_PANELS-totals(rs.filter(r=>r.id!==active.id)).count},neighborShadowCasters(target,shadowSources));
        return rs.map(r=>r.id===active.id?{...r,arrays:result.arrays,layoutSignature:currentSignature,layoutMessage:'',previous:r.arrays}:r);
      }catch{return rs.map(r=>r.id===active.id?{...r,layoutMessage:tx('屋面要素已变化，请更新布置'),previous:null,layoutSignature:''}:r);}
    });
    setVentilatorDraft(null);
    setFileMessage(editing?tx('已更新屋面气楼'):tx('已生成屋面气楼，请检查布置'));
  };
  const editVentilator=(id:string)=>{
    const vent=(active.ventilators??[]).find(v=>v.id===id);
    if(vent)setVentilatorDraft({vent,editing:true});
  };
  /** Live-edit one ventilator's top layout: recompute only its derived arrays.
   *  Top panels do not change the ventilator footprint or shading, so the roof layout
   *  (and its signature) is intentionally left untouched. */
  const patchVentilatorTop=(id:string,patch:Partial<RoofVentilator>)=>{
    setRoofs(rs=>rs.map(r=>{
      if(r.id!==active.id)return r;
      const next=(r.ventilators??[]).map(v=>v.id===id?{...v,...patch}:v);
      const kept=r.arrays.filter(a=>!a.id.startsWith(id+'-top-'));
      let tops:import('./domain').PVArray[]=[];
      const vent=next.find(v=>v.id===id);
      if(vent?.panels)tops=ventilatorTopArrays(vent,r.pitch,r.roof,moduleSpec);
      return {...r,ventilators:next,arrays:[...kept,...tops]};
    }));
    setFileMessage(tx('已更新气楼顶面布置'));
  };
  const deleteVentilator=(ids:string[])=>{
    const removed=new Set(ids);
    setRoofs(rs=>rs.map(r=>r.id!==active.id?r:{...r,ventilators:(r.ventilators??[]).filter(v=>!removed.has(v.id)),arrays:r.arrays.filter(a=>!ids.some(id=>a.id.startsWith(id+'-top-'))),previous:null,layoutSignature:''}));
    setFileMessage(tx('已删除屋面气楼，请更新布置'));
  };
  const setRidgeAngle=(deg:number)=>{
    setRoofs(rs=>{
      const target=rs.find(r=>r.id===active.id);
      if(!target?.pitch?.ridge)return rs;
      const ridge=rotateRidge(target.pitch.ridge,deg);
      const next=rs.map(r=>r.id===active.id?{...r,pitch:{...r.pitch!,ridge},previous:null,layoutSignature:''}:r);
      const region=next.find(r=>r.id===active.id);
      if(!region)return next;
      const fresh=relayoutForRidge(region,next);
      return fresh?next.map(r=>r.id===active.id?{...r,arrays:fresh.arrays,layoutSignature:fresh.signature,layoutMessage:''}:r):next;
    });
  };
  const commitDrawingObject=(object:Obstacle,previous?:Obstacle)=>{
    if(object.topLayout&&object.height!==previous?.height)setAnnexHeight(object.height);
    if(previous)return;
    setSelectedObstacle(object.id);setPickedObjects([]);
    if(active.arrays.length)setFileMessage(tx('屋面要素已变化，请更新布置'));
  };
  const drawingEditor=imageOpen && baseImage && <ImageEditor allowRoofDimensions={roofDimensions} key={drawingIntent==='cut-spans'?`cut-${active.id}`:drawingIntent==='ridge'?`ridge-${active.id}`:undefined} viewRotation={animatedRotation} onViewRotation={setViewRotation} hasExistingRegions={hasSelection} embedded={inlineDrawing} toolbarAnchor={canopyDrawing?'roof-canopy':layoutAreaOpen?'layout-limit':objectDrawing?'elements':'roof'} layoutArea={canopyEditor??limitedAreaEditor} draftObject={objectDrawing?objectDraft??undefined:undefined} onDraftObject={setObjectDraft} onObjectCommit={commitDrawingObject} panMode={navigationMode==='pan'} fitSignal={drawingFitSignal} onViewChange={inlineDrawing?v=>setRestoredDrawingView({...v}):undefined} draftRegion={areaDrawing?drawingDraft??undefined:undefined} onDraftRegion={setDrawingDraft} building={creatingBuilding} imageOverlays={imageOverlays} obstacleHeight={obstacleHeight} onObstacleHeight={setObstacleHeight} onUndo={history.undo} onRedo={history.redo} canUndo={history.canUndo} canRedo={history.canRedo} intent={drawingIntent} onRidgeDefined={commitRidge} onVentilatorDefined={commitVentilator} initialForm={drawingForm} initialTool={drawingTool} initialView={drawingIntent==='crop'?undefined:drawingView.current??(inlineDrawing&&baseImage?.blank&&drawingIntent!=='reshape'&&drawingIntent!=='reshape-object'&&drawingIntent!=='horizon'&&drawingIntent!=='cut-spans'&&drawingIntent!=='ridge'&&drawingIntent!=='ventilator'?blankDrawingInitialView(baseImage):undefined)} onViewClose={v=>{if(drawingIntent==='crop')return;drawingView.current=v;setRestoredDrawingView({...v});}} base={baseImage} roofs={roofs} activeId={active.id} activeObjectId={selectedObstacleId} onBase={setBaseImage} onRoofs={next=>setRoofs(next.map(bindModule))} onActive={chooseRoof} onClose={()=>{setLayoutAreaOpen(false);setCanopyDrawing(undefined);setLimitDrawingIndex(undefined);setObjectDraft(null);setDrawingDraft(null);setImageOpen(false);setMode('top');if(drawingIntent==='crop'){setOverlayOpen(true);return;}if(drawingIntent==='horizon'||drawingIntent==='cut-spans'||drawingIntent==='ridge')return;setPanel(layoutAreaOpen?'layout':'roof');}}/>;
  const calibrationView=calibration&&<CalibrationWorkspace base={calibration.base} recalibrating={calibration.mode==='rescale'} roofs={hasSelection?roofs:[]} viewRotation={calibration.mode==='rescale'?viewRotation:0} onCancel={cancelCalibration} onConfirm={confirmCalibration}/>;
  if(entry!=='workspace')return calibrationView??<ProjectStart sunSettings={sunSettings} onSunSettings={setSunSettings} pendingDrawing={baseImage&&!baseImage.metersPerPixel?baseImage.name:undefined} name={projectName} address={projectAddress} onName={setProjectName} onAddress={changeAddress} phone={phone} creating={entry==='new'} busy={importing} message={fileMessage} recent={recent} restoring={restoring} onOpenRecent={id=>void openRecent(id)} onRemoveRecent={id=>void deleteRecent(id)} onNew={createBlankProject} onBack={()=>setEntry('welcome')} onOpen={openFile} onCreate={(mode,file,radiation)=>{setFileMessage(locationResolved(sunSettings)?'':tx('地点未识别，已创建项目；请在项目设置中补充经纬度后再做阴影校核。'));if(radiation){setExtra('radiation',radiation);const seeded=yieldFromProjectRadiation(projectDocument.yieldSimulation??initialYieldConfig,radiation,projectAddress);if(seeded)setExtra('yieldSimulation',seeded);}if(mode==='drawing'){if(!file&&baseImage&&!baseImage.metersPerPixel){setCalibration({mode:'rescale',base:baseImage});}else void loadImage(file);}else{const blank=blankDrawing();setBaseImage(blank);drawingView.current=blankDrawingInitialView(blank);setImageOpen(false);setHistoryEpoch(n=>n+1);setEntry('workspace');}}}/>;

  return (<>
    {calibrationView}
    <main inert={!!calibration}>
      {layoutReportOpen&&<LayoutReport name={projectName} roofs={hasSelection?roofs:[]} pending={hasSelection?pending:[]} address={projectAddress} sunSettings={sunSettings} electrical={projectDocument.electrical??initialElectricalConfig} yieldConfig={projectDocument.yieldSimulation??initialYieldConfig} aerialImage={reportAerial} onClose={()=>setLayoutReportOpen(false)}/>}
      {openAddon?.early&&openAddon.panel?.(addonContext)}

      {settingsTab&&<GlobalSettingsDialog initialTab={settingsTab} moduleItems={moduleCatalog} usedModuleIds={new Set(roofs.map(r=>r.moduleId).filter((id):id is string=>!!id))} onModuleChange={updateModuleCatalog} edge={globalEdge} ridge={globalRidgeEdge} slopeEdge={globalSlopeEdge} ridgeDirectionEdge={globalRidgeDirectionEdge} onRidge={setGlobalRidgeEdge} onEdge={setGlobalEdge} onSlopeEdge={setGlobalSlopeEdge} onRidgeDirectionEdge={setGlobalRidgeDirectionEdge} defaults={defaults} onDefaults={v=>setExtra('layoutDefaults',v)} sunSettings={sunSettings} onSunSettings={setSunSettings} name={projectName} address={projectAddress} file={projectFile} planFill={planFill} onPlanFill={changePlanFill} roofDimensions={roofDimensions} onRoofDimensions={changeRoofDimensions} base={baseImage} busy={importing||running} onName={setProjectName} onAddress={changeAddress} onScale={()=>{if(baseImage&&!baseImage.blank){setSettingsTab(null);setCalibration({mode:'rescale',base:baseImage});}}} onClose={()=>setSettingsTab(null)}/>}








      {newProjectOpen&&<NewProjectDialog saving={saving} error={startsWithText(fileMessage,'保存失败：{0}')?fileMessage:undefined} onCancel={()=>setNewProjectOpen(false)} onDiscard={createBlankProject} onSave={async()=>{if(await save())createBlankProject();}}/>}
      {ventilatorDraft&&<VentilatorDialog ventilator={ventilatorDraft.vent} editing={ventilatorDraft.editing} roofPercent={active.pitch?.spans?.[0]?.percent??active.pitch?.percent??10} onConfirm={confirmVentilator} onCancel={()=>setVentilatorDraft(null)}/>}
      {(()=>{const a=arrays.find(v=>v.id===arrayEditorId);return a?<ArrayEditor key={a.id} array={a} modules={moduleCatalog} onApply={next=>updateArray(a.id,next)} onMove={next=>{const old=arrays.find(v=>v.id===a.id),moved=!!old&&(Math.abs(old.x-next.x)>1e-9||Math.abs(old.z-next.z)>1e-9);if(moved){moveArrayAndRefill(a.id,next);setFileMessage(tx('已移动阵列 {0} 并刷新本坡面',next.name));}else{withArrays(current=>refillSlope(current,a.id),a.id);setFileMessage(tx('已刷新本坡面'));}}} onClose={()=>setArrayEditorId(null)}/>:null;})()}
      <section className={`workspace workspace-forma${inlineDrawing?' is-drawing':''}`}>
        <TopBar viewOnly={viewOnly} panel={panel} collapsed={collapsed} onSelectStep={id=>{setOverlayOpen(false);if(id==='report'&&coreEdition){openReport();return;}setMeasureTool(null);cancelCopy();setSlopePick(null);setAddonOpen(null);setPanel(id);setCollapsed(false);if(id==='layout'&&hasSelection)setActiveSelected(true);}} saveNotice={saveNotice} onDismissSaveNotice={()=>setSaveNotice(null)} onHome={goHome} onLogout={()=>void logout(()=>flushAutosave.current?.())} onLanguage={coreEdition?undefined:()=>void setLanguage(otherLanguage,()=>flushAutosave.current?.())} importing={importing} saving={saving} running={running} imageOpen={imageOpen} stress={stress}
          fileInput={fileInput} fileName={projectFile.name} onDeliver={coreEdition?undefined:()=>{setOverlayOpen(false);setPanel('report');setCollapsed(false);}} onSave={()=>void save()}

          overlayOpen={overlayOpen} onToggleOverlay={()=>{
            if(overlayOpen){setOverlayOpen(false);return;}
            setOverlayOpen(true);setDisplayOpen(false);setSunOpen(false);setMode('top');setStress(false);setMeasureTool(null);setCanvasMenu(null);setPatternAt(null);cancelCopy();
            setSelectedOverlay(id=>id??imageOverlays[0]?.id??null);
          }}
          onSettings={()=>setSettingsTab('library')} onNewProject={()=>setNewProjectOpen(true)}
          onOpenFile={file=>void openFile(file)}/>











        <aside className={`editor-float sidebar-drawer ${collapsed&&!overlayOpen ? 'is-collapsed' : ''}`} data-page={overlayOpen?'underlay':panel==='report'?'report':panel==='electrical'||panel==='yield'?'electrical':panel==='roof'||panel==='project'?'roof':'layout'} aria-label={tx('操作面板')} onKeyDown={e => {
          if(e.key==='Escape'&&!e.defaultPrevented&&!inlineDrawing&&!measureTool){
            if(overlayOpen)setOverlayOpen(false);
            else setCollapsed(true);
          }
        }}>
          {overlayOpen&&<ImageOverlayPanel
           mainBase={baseImage&&!baseImage.blank&&baseImage.metersPerPixel?baseImage:undefined}
           onMainBaseChange={patch=>setBaseImage(base=>base&&({...base,...patch}))}
           onCrop={()=>{setOverlayOpen(false);setDrawingIntent('crop');setDrawingTool('roof');setDrawingForm(undefined);setImageOpen(true);}}
           onResetCrop={baseImage?.crop?()=>setBaseImage({...baseImage,crop:undefined}):undefined}
           items={imageOverlays} selected={selectedOverlay} center={hasSelection?{x:active.x,z:active.z}:{x:0,z:0}} initialWidth={hasSelection?active.roof.width:baseImage?.metersPerPixel?baseImage.width*baseImage.metersPerPixel*.35:30} onChange={setImageOverlays} onSelect={setSelectedOverlay} onClose={()=>setOverlayOpen(false)}/>}
          <div className="sidebar-panel-stack" hidden={overlayOpen}>




          {autosaveError&&<p className="autosave-error" role="alert" title={autosaveError}><Icon name="alert"/>{tx('未能自动保存：')}{autosaveError}</p>}
          {viewOnly&&!collapsed&&<header className="region-context-header">
            <button type="button" className="icon-button header-back" title={tx('收起面板')} aria-label={tx('收起面板')} onClick={()=>setCollapsed(true)}><Icon name="chevron-left"/></button>
            <span className="region-title">{tx('报告')}</span>
          </header>}
          {viewOnly&&!collapsed&&<p className="view-only-note" role="note">{tx('仅查看 · 编辑请使用电脑或平板')}</p>}
          {!viewOnly&&!inlineDrawing&&<><LocationMismatchNotice value={sunSettings} address={projectAddress} onSettings={()=>setSettingsTab('project')}/></>}
          {areaDrawing?<header className="region-context-header drawing-context-header"><span className="region-title">{drawingIntent==='reshape'?tx('编辑区域'):drawingDraft?.carport?.canopy?tx('新建光伏棚'):drawingDraft?.carport?tx('新建车棚'):drawingDraft?.shadingOnly?tx('新建障碍建筑'):drawingDraft?.pitch?.spans?tx('新建连坡屋面'):tx('新建屋面')}</span></header>:!viewOnly&&!collapsed&&<RegionBar layoutAction={{run:()=>startLayout(()=>runLayout(layoutOptions)),busy:layoutBusy,disabled:stress||running||needsOutline||!hasSelection||!activeSelected||!!active.shadingOnly,stale:layoutStale&&(arrays.length>0||!!active.previous?.length),runAll:roofs.filter(r=>!r.shadingOnly).length>1&&hasSelection?()=>startLayout(runAll):undefined,allDisabled:stress||running}} locked={objectDrawing||layoutAreaOpen||cuttingSpans} roofs={roofs} active={active} hasSelection={hasSelection&&activeSelected} panel={panel} creating={creating} importing={importing} running={running} canReshape={!!baseImage} canUndoDelete={!!deletedRoof}
            onCollapse={()=>setCollapsed(!collapsed)} onAdd={()=>setCreating(true)} onCancelCreate={()=>setCreating(false)} onCreateRegion={createRegion} onChoose={chooseRoof} onRename={name=>setRoofs(rs=>rs.map(r=>r.id===active.id?{...r,name}:r))}
            onReshape={()=>editCanvasObject('@s/'+active.id)} onDuplicate={duplicateActiveRoof} onDelete={removeActiveRoof} onUndoDelete={undoRoofRemoval} onChangeType={changeActiveRoofType} onToggleShadingOnly={toggleActiveShadingOnly}/>}
{/* RegionBar handles add & rename */}
{/* RegionBar handles reshape & delete */}


          <div ref={inspector} className="inspector-content" hidden={collapsed}>
          {viewOnly&&<section className="report-workflow">
            <div className="deliver-overview">
              <div className="deliver-hero" aria-label={tx('装机量')}><strong>{total.capacity.toFixed(1)}</strong><span>kWp</span></div>
              <div className="deliver-sub">{hasSelection?roofs.length:0} {tx('个区域')} · {tx('{0} 块',total.count)}</div>
            </div>
            {hasSelection&&(pending.length?<div className="report-readiness pending"><Icon name="info"/><span title={pending.join('、')}>{tx('{0} 个区域待更新，请先更新布置',pending.length)}</span></div>:<div className="report-readiness ready"><Icon name="check"/><span>{tx('布置已准备')}</span></div>)}
            <button type="button" className="primary-action report-primary" disabled={stress||running||!hasSelection} onClick={openReport}>{tx('预览报告')}</button>
          </section>}




          {!inlineDrawing&&panel==='roof'&&(!hasSelection||!activeSelected)&&<div className="region-empty-state"><Icon name={hasSelection?'pointer':'region-add'}/><span>{hasSelection?tx('在画布中选择区域'):tx('新增区域')}</span></div>}
          {!hasSelection&&panel==='layout'&&<button className="empty-add-region" onClick={()=>{setPanel('roof');setCreating(true);}}><Icon name="plus"/><span>{tx('新增区域后布置')}</span></button>}


          <div className="layout-inspector" hidden={panel !== 'layout'||!hasSelection||!activeSelected}>
          {active.shadingOnly?<div className="shading-only-layout-notice">
           <p>{tx('该区域为障碍建筑（仅作遮挡），不参与光伏布置与装机统计。')}</p>
           <button type="button" className="subtle-action-row" disabled={running||stress} onClick={toggleActiveShadingOnly}><Icon name="flat-roof"/><span>{tx('转为可布置屋面')}</span></button>
          </div>:<>
          <ModulePicker items={moduleCatalog} value={active.moduleId} inherited={usesProjectModule(active)} standardOnly={!!active.carport} disabled={running||stress} onSelect={(item,inherit)=>setRoofs(rs=>rs.map(r=>r.id===active.id?applyRegionModule(r,item,inherit):r))}/>



          <section className={"layout-rules"+(active.carport&&!active.carport.canopy?" is-carport":"")}>
          {isSolarCanopy(active.carport)?
            <CanopyLayoutFields key={active.id} region={active} carport={active.carport} edge={activeEdges.edge} disabled={running||stress}
             onEdge={edgeOverride=>setRoofs(rs=>rs.map(r=>r.id===active.id?{...r,edgeOverride}:r))}
             onChange={patch=>setRoofs(rs=>rs.map(r=>r.id===active.id?{...r,...patch}:r))}/>
          :active.carport&&<div className="layout-field">
           <div className="layout-field-label"><Icon name="start-edge"/><span>{tx('车棚起排边')}</span></div>
           <div className="seg-track edge-options" role="group" aria-label={tx('车棚起排边')}>
            {(['start','end'] as const).map(startEnd=>{
             const selected=(active.carport!.startEnd??'start')===startEnd;
             const label=layoutOptions.portrait?(startEnd==='start'?tx('边 A'):tx('边 C')):(startEnd==='start'?tx('边 B'):tx('边 D'));
             return <button type="button" key={startEnd} className="seg-btn" disabled={running||stress} aria-pressed={selected}
              onClick={()=>{if(!selected)updateCarport({...active.carport!,startEnd});}}>{label}</button>;
            })}
           </div>
          </div>}
          <AutoPanel roofId={active.id} roof={active.roof} edge={activeEdges.edge} ridgeEdge={activeEdges.ridgeEdge} ridgeDirectionEdge={activeEdges.ridgeDirectionEdge} hasVentilator={!!active.ventilators?.length}
            revealExtra={activeCanopyId??(activeLimitIndex===undefined?undefined:`limit-${activeLimitIndex}`)}
            limitSettings={<div className="layout-limit-controls">
              <button type="button" className="layout-limit-action" data-drawing-anchor="layout-limit" disabled={limits.length>=50} onClick={()=>openLimitedArea(active)}>
               <Icon name="layout-limit"/><span>{tx('限定布置区域')}</span><Icon name="plus"/>
              </button>
              {limits.map((_,index)=><div className="roof-canopy-row-heading" data-open={activeLimitIndex===index} key={index}>
               <button type="button" className="layout-limit-action roof-canopy-select" onClick={()=>openLimitedArea(active,index)}><Icon name="layout-limit"/><span>{tx('限定范围 {0}',index+1)}</span><Icon name="chevron-right"/></button>
               <button type="button" className="icon-button" title={tx('删除限定范围 {0}',index+1)} aria-label={tx('删除限定范围 {0}',index+1)} onClick={()=>deleteLimitedArea(index)}><Icon name="trash"/></button>
              </div>)}
            </div>}
            extraSettings={canHostCanopies(active)&&<RoofCanopyPanel roof={active} modules={moduleCatalog} selected={activeCanopyId}
             disabled={running||stress||layoutAreaOpen} onSelect={id=>setSelectedCanopy(id?{roofId:active.id,id}:undefined)}
             onDraw={id=>openCanopyDrawing(active,id)} onChange={updateCanopyZone} onDelete={deleteCanopyZone}/>}
            onEdge={edgeOverride=>setRoofs(rs=>rs.map(r=>r.id===active.id?{...r,...(r.pitch?{slopeEdgeOverride:edgeOverride}:{edgeOverride})}:r))}
            onRidgeEdge={ridgeEdgeOverride=>setRoofs(rs=>rs.map(r=>r.id===active.id?{...r,ridgeEdgeOverride}:r))}
            onRidgeDirectionEdge={ridgeDirectionEdgeOverride=>setRoofs(rs=>rs.map(r=>r.id===active.id?{...r,ridgeDirectionEdgeOverride}:r))}
            onResetEdges={active.edgeOverride!==undefined||active.slopeEdgeOverride!==undefined||active.ridgeDirectionEdgeOverride!==undefined||active.pitch&&active.ridgeEdgeOverride!==undefined
              ?()=>setRoofs(rs=>rs.map(r=>r.id===active.id?{...r,edgeOverride:undefined,slopeEdgeOverride:undefined,ridgeDirectionEdgeOverride:undefined,...(r.pitch?{ridgeEdgeOverride:undefined}:{})}:r))
              :undefined} onEditArea={()=>{
           if(!baseImage){const blank=blankDrawing();setBaseImage(blank);drawingView.current=blankDrawingInitialView(blank);}
           setMode('top');setNavigationMode('select');setMeasureTool(null);setCanvasMenu(null);setDisplayOpen(false);setSunOpen(false);setOverlayOpen(false);
           setDrawingIntent('keepout');setDrawingTool('keepout');setDrawingForm(undefined);setLayoutAreaOpen(true);setImageOpen(true);
          }} options={{...layoutOptions,carport:active.carport,pitch:active.pitch,module:moduleSpec,roofYaw:geographicYaw(active)}} onChange={v=>{const {module,roofYaw,pitch,carport,...rules}=v;if(!active.pitch&&!active.carport&&(rules.frontHeight??DEFAULT_FRONT_HEIGHT)!==(layoutOptions.frontHeight??DEFAULT_FRONT_HEIGHT))setArrays(as=>as.map(a=>a.surface||a.mounting?a:{...a,frontHeight:rules.frontHeight??DEFAULT_FRONT_HEIGHT}));setLayoutOptions(rules);}} disabled={stress||running||layoutAreaOpen} slopePick={slopePick!==null?{side:slopePick}:null} onPickSlopeStart={pickSlopeStart} onClearSlopeStart={side=>{setLayoutOptions(o=>{const current=o.sideStarts??[];const next=Array.from({length:Math.max(side+1,current.length)},(_,i)=>current[i]??null);next[side]=null;return {...o,sideStarts:next};});setFileMessage(tx('已清除坡面起点，请重新运行布置'));}}/></section>

          </>}
          {!!active.ventilators?.length&&!active.shadingOnly&&<VentilatorLayoutPanel roof={active} module={moduleSpec} disabled={stress||running||layoutAreaOpen} onPatch={patchVentilatorTop}/>}
          </div>
          {panel==='electrical'&&<div className="electrical-inspector">
           <ElectricalPanel dcCapacity={total.capacity} config={projectDocument.electrical??initialElectricalConfig} disabled={viewOnly||running||stress} onChange={v=>setExtra('electrical',v)}/>
          </div>}
          {panel==='yield'&&<div className="electrical-inspector">
           <YieldPanel dcCapacity={total.capacity} config={projectDocument.yieldSimulation??initialYieldConfig} sunSettings={sunSettings} address={projectAddress} disabled={viewOnly||running||stress} onChange={v=>setExtra('yieldSimulation',v)}/>
          </div>}
          {((areaDrawing||objectDrawing)||panel==='roof'&&hasSelection&&activeSelected)&&<RegionPanel editRequest={elementEditRequest?.roofId===active.id?elementEditRequest:undefined} onEditRequestHandled={()=>setElementEditRequest(null)} creatingRegion={areaDrawing&&drawingIntent==='create'} geometryOnly={areaDrawing} creatingObject={objectDrawing&&objectDraft?{draft:objectDraft,onChange:setObjectDraft,editing:drawingIntent==='reshape-object'}:undefined} region={areaDrawing?drawingDraft??active:active} objectSelection={objectSelection} disabled={running||stress||objectDrawing||cuttingSpans||ridgeDrawing} onChange={patch=>{if(areaDrawing)setDrawingDraft(d=>({...d??structuredClone(active),...patch}));else setRoofs(rs=>rs.map(r=>r.id===active.id?{...r,...patch}:r));}} onCutSpans={openCutSpans} onDefineRidge={openRidge} onRidgeAngle={setRidgeAngle} onClearRidge={()=>{setRoofs(rs=>{const next=rs.map(r=>{if(r.id!==active.id||!r.pitch?.ridge)return r;const {ridge:_drop,...rest}=r.pitch;return {...r,pitch:rest,previous:null,layoutSignature:''};});const region=next.find(r=>r.id===active.id);if(!region)return next;const fresh=relayoutForRidge(region,next);return fresh?next.map(r=>r.id===active.id?{...r,arrays:fresh.arrays,layoutSignature:fresh.signature,layoutMessage:''}:r):next;});setFileMessage(tx('已恢复默认屋脊线，请重新运行布置'));}} highlightedSpan={highlightedSpan} onHighlightSpan={setHighlightedSpan} onObjectSelectionChange={ids=>{setSelected(null);setSelectedObstacle(ids[0]??null);setPickedObjects(ids.slice(1));}} onAdd={addRegionObject} onEditVentilator={editVentilator} onDeleteVentilator={deleteVentilator} onDeleteObjects={deleteObjects} onApplyObjectEdit={applyObjectEdit} onApplyObjectArray={applyObjectArray} onPreviewObjectArray={setElementArrayPreview} onUngroupArray={ungroupArray}/>}
          </div>

          {!inlineDrawing&&!collapsed&&panel==='roof'&&fileMessage&&<p role="status" className="file-message panel-toast">{fileMessage}</p>}
          <div className="design-result sidebar-footer" hidden={collapsed||!hasSelection||!activeSelected||panel!=='layout'||!!active.shadingOnly}>{fileMessage && <p role="status" className="file-message">{fileMessage}</p>}
            <LayoutStatus active={active} arrays={arrays} sunSettings={sunSettings} issues={issues} needsOutline={needsOutline} layoutStale={layoutStale} count={count} capacity={capacity} shadow={shadow}/>
            {(startsWithText(layoutMessage,'请检查光伏棚参数：{0}')||startsWithText(layoutMessage,'请检查参数：{0}。组件长宽 0.2–5m，功率 1–2000Wp，平屋面连排 1–{1}，坡屋面 1–6、列数 1–100，间距不得为负。')) && <p className="layout-message validation-error" role="status">{layoutMessage}</p>}

          </div>
          </div>
        </aside>
        <div className="viewport">
          {panel==='yield'&&<YieldDashboard dcCapacity={total.capacity} config={projectDocument.yieldSimulation??initialYieldConfig} disabled={viewOnly||running||stress} onChange={v=>setExtra('yieldSimulation',v)}/>}
          {panel!=='yield'&&<>
          {inlineDrawing&&drawingEditor}
          {collapsed&&!overlayOpen&&<button className="sidebar-expand-trigger" onClick={()=>setCollapsed(false)} aria-label={tx('展开面板')}><Icon name="chevron-right"/><span>{hasSelection&&activeSelected?active.name:hasSelection?tx('未选中区域'):projectName}</span></button>}

          <ViewportTools drawing={inlineDrawing} viewOnly={viewOnly} mode={mode} eyeLevel={eyeLevel} onToggleEyeLevel={coreEdition?undefined:()=>setEyeLevel(v=>!v)} navigationMode={navigationMode} running={running} displayOpen={displayOpen} sunOpen={sunOpen}
            viewRotation={viewRotation} horizonActive={horizonDrawing} onViewRotation={setViewRotation} onToggleHorizon={openHorizonCalibration} onResetRotation={()=>setViewRotation(0)}
            onDownload={downloadLayoutImage} downloadDisabled={stress||!hasSelection}
            downloadGridVisible={showGrid}
            aerialBaseVisible={showAerialBase} onToggleAerialBase={()=>setShowAerialBase(v=>!v)} onCaptureAerial={captureForReport} captureAerialDisabled={stress||!hasSelection}
            downloadSiteId={hasSelection&&activeSelected?active.id:undefined}
            downloadHasBase={!!(baseImage?.metersPerPixel&&!baseImage.blank)||imageOverlays.some(item=>item.visible&&item.opacity>0)}
            downloadBaseVisible={!!(baseImage?.metersPerPixel&&!baseImage.blank&&baseImage.visible!==false&&baseImage.opacity!==0)||imageOverlays.some(item=>item.visible&&item.opacity>0)}
            tools={workbenchAddons().flatMap(({id,tool:t})=>t?[{key:id,icon:t.icon,label:t.label,tooltip:t.tooltip(addonContext),disabled:t.disabled(addonContext),leading:t.leading??t.beforeOverlay,onClick:()=>{setAddonOpen(id);setOverlayOpen(false);setDisplayOpen(false);setSunOpen(false);}}]:[])}
            onTop={()=>{setSunOpen(false);setMode("top");setRun(0);setProgress("");setStress(false);cancelCopy();}} on3d={()=>{setMode("3d");setOverlayOpen(false);setMeasureTool(null);cancelCopy();}}
            onSelectMode={()=>{setNavigationMode('select');setMeasureTool(null);cancelCopy();}}
            copyAvailable={!viewOnly&&!inlineDrawing&&copyPanel&&mode==='top'&&hasSelection&&activeSelected&&active.arrays.length>0}
            copyActive={copyActive} onToggleCopy={()=>copyActive?cancelCopy():startCopy()}
            measureTool={measureTool} measureCount={measureCount} onClearMeasures={()=>setMeasureClear(n=>n+1)}
            onMeasure={t=>{setSunOpen(false);setMeasureTool(v=>v===t?null:t);setMode('top');setStress(false);setNavigationMode('select');setOverlayOpen(false);}}
            onTogglePan={()=>{setNavigationMode(v=>v==='pan'?'select':'pan');setMeasureTool(null);cancelCopy();}} onFit={()=>{if(inlineDrawing)setDrawingFitSignal(n=>n+1);else setFitSignal(n=>n+1);}}
            onToggleDisplay={coreEdition?undefined:()=>{setDisplayOpen(v=>!v);setSunOpen(false);setOverlayOpen(false);}} onToggleSun={()=>{setSunOpen(v=>!v);setDisplayOpen(false);setOverlayOpen(false);}}
            align={!viewOnly&&hasSelection&&activeSelected&&panel==='roof'?(selectedObstacle?{count:objectSelection.length,keyName:selectedObstacle.name,onAlign:alignObjects}:{count:selection.length,keyName:active.name,onAlign:alignSelection}):undefined}
            arrayEdit={!viewOnly&&copyPanel&&mode==='top'&&selectedId&&active.arrays.some(a=>a.id===selectedId)?{name:active.arrays.find(a=>a.id===selectedId)!.name,onEdit:()=>setArrayEditorId(selectedId),onDelete:()=>deleteArrays([selectedId])}:undefined}/>
          {!viewOnly&&<CanvasHistory history={history} disabled={importing||saving||running||imageOpen}/>}
          {sunOpen&&<SunPopover plan={mode==='top'} showWinterCheck={showWinterCheck} onShowWinterCheck={setShowWinterCheck} sunSettings={sunSettings} onSunSettings={setSunSettings} previewTime={sunPreviewTime} onPreviewTime={setSunPreviewTime} showShadows={showShadows} onShowShadows={setShowShadows} onClose={()=>setSunOpen(false)}/>}
          {!coreEdition&&displayOpen&&<DisplayPopover showGrid={showGrid} onShowGrid={setShowGrid} showSpanLabels={showSpanLabels} onShowSpanLabels={setShowSpanLabels} directionMarkerStyle={directionMarkerStyle} onDirectionMarkerStyle={changeDirectionMarkerStyle} arrayDimensions={arrayDimensions} onArrayDimensions={setArrayDimensions} stressCount={stressCount} onStressCount={setStressCount} backgroundColor={backgroundColor} groundColor={groundColor} quality={quality} guides={guides} stress={stress} running={running} progress={progress} report={report} count={total.count} onBackground={setBackgroundColor} onGround={setGroundColor} onQuality={value=>{setQuality(value);setRun(0);setProgress('');setReport(null);}} onGuides={setGuides} onStartTest={()=>{setMode('3d');setStress(true);setGuides(false);setReport(null);setProgress(tx('第 1/3 轮预热 · 5 秒'));setRun(n=>n+1);}} onStopTest={()=>{setRun(0);setProgress(tx('已停止'));}} onResetTest={()=>{setStress(false);setRun(0);setProgress('');setReset(n=>n+1);}} onClose={()=>setDisplayOpen(false)}/>}
          <div className="canvas-bottom-controls">
           <CanvasOverview total={total} regionCount={hasSelection?roofs.filter(r=>!r.shadingOnly).length:0}/>
           <CanvasCompass store={northStore} viewRotation={mode==='top'?viewRotation:0} onResetRotation={mode==='top'?()=>setViewRotation(0):undefined}/>
          </div>
          {measureTool&&mode==='top'&&<div className="measure-hint">
           <span role="status">{measureTool==='distance'?tx('点两点测距离 · 按住 Shift 水平/竖直 · Esc 退出'):tx('依次点各角，点回起点或双击结束 · Backspace 撤回一点 · Esc 退出')}</span>
           <button type="button" className="icon-button" title={tx('退出测量')} aria-label={tx('退出测量')} onClick={()=>setMeasureTool(null)}><Icon name="close"/></button>
          </div>}
          {copyActive&&mode==='top'&&<div className="measure-hint copy-hint">
           <span role="status">{copyRef.current?tx('已选 {0} · 移动鼠标按拼缝吸附 · 左键放置 · 右键结束',copyRef.current.source.name):tx('点击要复制的组件阵列 · 右键结束')}</span>
           <button type="button" className="icon-button" title={tx('退出连续复制')} aria-label={tx('退出连续复制')} onClick={cancelCopy}><Icon name="close"/></button>
          </div>}
          {captureError&&<div className="capture-error" role="alert">{captureError}</div>}
          {mode==='top'&&<CanvasLegend/>}
          {mode==='top'&&selectBox&&<SelectBox rect={selectBox}/>}
          {patternAt&&<div className="pattern-float" style={{left:patternAt.x,top:patternAt.y}}><PatternButton label={tx('阵列')} disabled={false} actions={patternAt.objectId?objectPattern(patternAt.objectId):areaPattern} openSignal={patternAt.n}>{null}</PatternButton></div>}
          <Suspense
            fallback={<div className="loading">{tx('正在加载')} {engine}…</div>}
          >
            <View
              viewRotation={animatedRotation}
              drawingMode={inlineDrawing&&!horizonDrawing}
              editingSiteId={(areaDrawing&&drawingIntent==='reshape')||cuttingSpans?active.id:undefined}
              highlightedSpanIndex={highlightedSpan}
              imageOverlays={imageOverlays} editingOverlay={overlayOpen} selectedOverlayId={selectedOverlay}
              baseImage={baseImage?.metersPerPixel?{...baseImage,frame:baseImage.frame??{x:0,y:0,width:baseImage.width,height:baseImage.height}}:baseImage}
              onCaptureReady={setSceneCapture}
              onScale={value=>{metersPerPixel.current=value;}} onNorth={northStore.set} measureTool={measureTool} measureClear={measureClear} onMeasureCount={setMeasureCount} copySnap={copyApi} copyPreview={copyActive?ghostWorld:undefined} slopePick={slopePickApi} showGrid={showGrid} aerialBaseVisible={showAerialBase} showSiteLabels={!inlineDrawing} showSpanLabels={showSpanLabels}
              sites={sceneSites}
              focus={bounds}
              onDrawingView={v=>{if(!imageOpen&&(hasSelection||!baseImage?.blank))drawingView.current=v;}}
              restoreDrawingView={restoredDrawingView}
              roof={bounds}
              wallHeight={wallHeight}
              solarHour={solarHour}
              winterCheck={winterCheck}
              showShadows={showShadows}
              obstacles={worldObjects}
              ventilators={worldVentilators}
              arrays={worldArrays}
              selectedObjectId={!inlineDrawing&&hasSelection&&activeSelected&&selectedObstacleId?`${active.id}/${selectedObstacleId}`:null}
              selectedSiteId={!inlineDrawing&&hasSelection&&activeSelected?active.id:undefined}
              pickedSiteIds={inlineDrawing?[]:selection.slice(1)}
              pickedObjectIds={!inlineDrawing&&hasSelection&&activeSelected?previewWorldIds??objectSelection.slice(1).map(id=>`${active.id}/${id}`):[]}
              onBoxSelect={{update:setSelectBox,finish:boxSelect}}
              selectedId={!inlineDrawing&&selectedId?`${active.id}/${selectedId}`:null}
              issues={issuesOnCanvas}
              mode={mode}
              navigationMode={navigationMode}
              viewCommand={viewCommand}
              fitSignal={fitSignal}
              eyeLevel={eyeLevel}
              reset={reset}
              visual={{
                planFill,
                backgroundColor, groundColor, sunSettings, sunPreviewTime, arrayDimensions:inlineDrawing?false:arrayDimensions,
                realistic: quality !== 'simple',
                quality,
                northAngle:baseImage?.northAngle??active.northAngle??0,
                stressCount,
                guides,
                stress,
                run,
                onProgress: setProgress,
                onReport: (result) => {
                  setReport(result);
                  try {
                    localStorage.setItem(
                      "pv.visual.performance",
                      JSON.stringify(result),
                    );
                  } catch {/* Browser storage may be unavailable. */}
                },
              }}
              onEditObject={id=>{if(!viewOnly&&mode==='top')editCanvasObject(resolvePreviewHit(id)??id);}}
              onObjectMenu={(id,x,y,point)=>{if(!viewOnly)openCanvasMenu(resolvePreviewHit(id)??id,x,y,point);}}
              onCanvasPointer={point=>{pastePointer.current=point;}}
              directionMarkerColor={inlineDrawing||overlayOpen?undefined:directionMarkerStyle==='hidden'?undefined:directionMarkerColors[directionMarkerStyle]}
              layoutMarker={(()=>{
                if(inlineDrawing||overlayOpen||panel!=='layout'||!hasSelection||!activeSelected||selectedObstacle||activeCanopyId||active.shadingOnly)return undefined;
                const marker=layoutMarker(active,coreEdition);
                if(!marker)return undefined;
                if(directionMarkerStyle==='hidden')return marker.referenceEdge?{id:marker.id,segments:[],head:[],referenceEdge:marker.referenceEdge}:undefined;
                return marker;
              })()}
              showPitchMarker={!inlineDrawing&&!overlayOpen&&directionMarkerStyle!=='hidden'&&panel==='roof'&&hasSelection&&activeSelected&&!selectedObstacle&&!active.shadingOnly}

              onSelect={(id,add)=>selectOnCanvas(resolvePreviewHit(id??null),add)}

              onMove={(id,x,z)=>{if(!viewOnly)moveOnCanvas(id,x,z);}}
              onMoveEnd={id=>{
                if(viewOnly||inlineDrawing||running||stress||copyTool)return;
                const t=parseCanvasId(id);
                if(t.kind==='array'&&t.roofId===active.id&&active.arrays.some(a=>a.id===t.arrayId))scheduleRefill(t.arrayId);
              }}

            />
          </Suspense>
          </>}
        </div>
      {canvasMenu&&<CanvasObjectMenu menu={canvasMenu} canReshape={!!baseImage} onEdit={editCanvasObject} onClose={()=>setCanvasMenu(null)}
        actions={panel==='roof'&&!running&&!stress?(parseCanvasId(canvasMenu.id).kind==='array'&&selectedId&&active.arrays.some(a=>a.id===selectedId)
          ?{count:1,keyName:active.arrays.find(a=>a.id===selectedId)!.name,canPaste:false,arrayCount:1,
            onCopy:()=>{},onPaste:()=>{},onPattern:()=>{},
            onDuplicate:startCopy,
            onEditParams:()=>{if(selectedId)setArrayEditorId(selectedId);},
            onAlign:(edge)=>alignArrays(picked.some(id=>id===selectedId)?[selectedId,...picked]:[selectedId],edge),
            onDelete:()=>deleteArrays(selectedId?[selectedId]:[])}
          :parseCanvasId(canvasMenu.id).kind==='object'&&selectedObstacle
          ?{count:objectSelection.length,keyName:selectedObstacle.name,canPaste:hasClip,
            canPattern:objectSelection.length===1||!!selectedObstacle.arrayGroup&&objectSelection.every(id=>active.obstacles.some(o=>o.id===id&&o.arrayGroup?.id===selectedObstacle.arrayGroup?.id)),
            onCopy:copySelection,onPaste:()=>pasteSelection(canvasMenu.point),onPattern:()=>requestElementAction(active.id,selectedObstacle.id,'array'),onAlign:alignObjects,onDelete:()=>deleteObjects(objectSelection)}
          :{count:selection.length,keyName:active.name,canPaste:hasClip,onCopy:copySelection,onPaste:()=>pasteSelection(canvasMenu.point),onPattern:()=>setPatternAt(p=>({x:canvasMenu.x,y:canvasMenu.y,n:(p?.n??0)+1})),onAlign:alignSelection,onDelete:deleteSelection}):undefined}/>}
      {openAddon&&!openAddon.early&&openAddon.panel?.(addonContext)}
      {!inlineDrawing&&drawingEditor}
      </section>

    </main></>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
