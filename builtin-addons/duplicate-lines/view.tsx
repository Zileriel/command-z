import React, { useState } from "react";
export default function DuplicateLinesView() {
  const [text,setText]=useState("");
  const button={height:"32px",border:"1px solid #ffffff18",borderRadius:"7px",background:"#ffffff10",color:"inherit",cursor:"pointer",padding:"0 9px"};
  return <div style={{padding:"16px"}}>
    <div style={{display:"flex",gap:"8px",marginBottom:"10px"}}>
      <button style={button} onClick={()=>setText([...new Set(text.split(/\r?\n/))].join("\n"))}>Remove duplicates</button>
      <button style={button} onClick={()=>setText(text.split(/\r?\n/).sort((a,b)=>a.localeCompare(b)).join("\n"))}>Sort</button>
    </div>
    <textarea style={{boxSizing:"border-box",width:"100%",height:"220px",resize:"vertical",border:"1px solid #ffffff18",borderRadius:"8px",background:"#17181d",color:"inherit",padding:"12px"}} value={text} onChange={(event)=>setText(event.target.value)} />
  </div>;
}
