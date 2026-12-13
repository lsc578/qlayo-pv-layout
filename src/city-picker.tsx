import {useEffect,useMemo,useRef,useState,type KeyboardEvent} from 'react';
import {searchRadiationCities,type CityRadiation} from './city-radiation';
import {tx} from './i18n';

type Props={
  value:string;
  onChange:(value:string)=>void;
  onSelect:(city:CityRadiation)=>void;
  disabled?:boolean;
  placeholder?:string;
};

/** Province/city search box. Accepts Chinese names, English names, pinyin and initials. */
export function CityPicker({value,onChange,onSelect,disabled,placeholder}:Props){
  const [open,setOpen]=useState(false);
  const [active,setActive]=useState(0);
  const root=useRef<HTMLDivElement>(null);
  const results=useMemo(()=>searchRadiationCities(value,8),[value]);

  useEffect(()=>{
    const close=(event:MouseEvent)=>{
      if(root.current&&!root.current.contains(event.target as Node))setOpen(false);
    };
    document.addEventListener('mousedown',close);
    return()=>document.removeEventListener('mousedown',close);
  },[]);

  const choose=(city:CityRadiation)=>{
    onChange(city.name);
    onSelect(city);
    setOpen(false);
  };

  const onKeyDown=(event:KeyboardEvent<HTMLInputElement>)=>{
    if(event.key==='Escape'){setOpen(false);return;}
    if(!open||results.length===0)return;
    if(event.key==='ArrowDown'){event.preventDefault();setActive(i=>(i+1)%results.length);}
    else if(event.key==='ArrowUp'){event.preventDefault();setActive(i=>(i-1+results.length)%results.length);}
    else if(event.key==='Enter'){event.preventDefault();choose(results[active]??results[0]);}
  };

  return <div className="city-picker" ref={root}>
    <input
      data-1p-ignore
      aria-label={tx('项目地点')}
      aria-autocomplete="list"
      aria-expanded={open&&results.length>0}
      autoComplete="off"
      placeholder={placeholder??tx('省 / 市名称、拼音或英文，例如：江苏南京 / jiangsu / nanjing')}
      value={value}
      disabled={disabled}
      onChange={e=>{onChange(e.target.value);setOpen(true);setActive(0);}}
      onFocus={()=>setOpen(true)}
      onKeyDown={onKeyDown}
    />
    {open&&results.length>0&&<ul className="city-picker-list" role="listbox" aria-label={tx('城市检索结果')}>
      {results.map((city,index)=><li key={city.adcode} role="option" aria-selected={index===active}>
        <button
          type="button"
          className={index===active?'is-active':''}
          onMouseEnter={()=>setActive(index)}
          onMouseDown={e=>e.preventDefault()}
          onClick={()=>choose(city)}
        >
          <span className="city-picker-name">{city.shortName}<small>{city.pinyin}</small></span>
          <span className="city-picker-meta">{city.province} · {tx('年均辐照')} {city.ghiYear.toFixed(0)} kWh/m²</span>
        </button>
      </li>)}
    </ul>}
  </div>;
}
