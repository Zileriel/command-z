import React, { useState } from "react";
export default function GradientGeneratorView() {
  const [a,setA]=useState("#728cff");
  const [b,setB]=useState("#ec4899");
  const [angle,setAngle]=useState("135deg");
  const css=`linear-gradient(${angle}, ${a}, ${b})`;
  return <div style={{padding:"16px"}}>
    <div style={{display:"flex",gap:"8px",marginBottom:"10px"}}>
      <input type="color" value={a} onChange={(event)=>setA(event.target.value)} />
      <input type="color" value={b} onChange={(event)=>setB(event.target.value)} />
      <select value={angle} onChange={(event)=>setAngle(event.target.value)} style={{border:"1px solid #ffffff18",borderRadius:"8px",background:"#17181d",color:"inherit",padding:"0 8px"}}><option>135deg</option><option>90deg</option><option>45deg</option><option>180deg</option></select>
    </div>
    <div style={{height:"180px",borderRadius:"10px",background:css}} />
    <pre style={{margin:"10px 0 0",color:"#dfe4ef"}}>{`background: ${css};`}</pre>
  </div>;
}
