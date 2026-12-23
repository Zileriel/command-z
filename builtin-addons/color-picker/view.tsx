import React, { useMemo, useState } from "react";
export default function ColorPickerView() {
  const [color,setColor]=useState("#728cff");
  const rgb=useMemo(()=>{const value=color.slice(1);return [0,2,4].map((offset)=>parseInt(value.slice(offset,offset+2),16)).join(", ")},[color]);
  return <div style={{height:"298px",display:"grid",gridTemplateColumns:"180px 1fr",alignItems:"center",gap:"16px",padding:"16px",boxSizing:"border-box"}}>
    <input type="color" value={color} onChange={(event)=>setColor(event.target.value)} style={{width:"180px",height:"180px",border:"0",borderRadius:"18px",background:"transparent"}} />
    <div><div style={{color:"#adb3bf",fontSize:"11px"}}>HEX</div><strong>{color}</strong><div style={{color:"#adb3bf",fontSize:"11px",marginTop:"12px"}}>RGB</div><strong>rgb({rgb})</strong></div>
  </div>;
}
