import { useState } from 'react';

export default function LayoutSelector({onChange}) {
  const layouts=[
    {id:'single', name:'Single (1x1)'},
    {id:'double', name:'Double (2x1)'},
    {id:'triple', name:'Triple (3 slots)'},
    {id:'quad', name:'Quad (2x2)'},
    {id:'left-focus', name:'Left Focus'},
    {id:'right-focus', name:'Right Focus'},
    {id:'top-focus', name:'Top Focus'},
    {id:'bottom-focus', name:'Bottom Focus'},
  ];
  const [current,setCurrent]=useState('quad');
  const change=e=>{
    setCurrent(e.target.value);
    onChange && onChange(e.target.value);
  };
  return (
    <div className='layout-selector'>
      <select value={current} onChange={change}>
        {layouts.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}
      </select>
    </div>
  );
}
