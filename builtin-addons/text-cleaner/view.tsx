import React, { useState } from "react";
export default function TextCleanerView() {
  const [text,setText]=useState("");
  const button={height:"32px",border:"1px solid #ffffff18",borderRadius:"7px",background:"#ffffff10",color:"inherit",cursor:"pointer",padding:"0 9px"};
  return <div style={{padding:"16px"}}>
    <div style={{display:"flex",gap:"8px",marginBottom:"10px"}}>
      <button style={button} onClick={()=>setText(text.replace(/\r/g,"").replace(/[ \t]+/g," ").replace(/ *\n */g,"\n").replace(/\n{3,}/g,"\n\n").trim())}>Clean whitespace</button>
      <button style={button} onClick={()=>setText(text.split(/\r?\n/).map((line)=>line.trim()).join("\n"))}>Trim lines</button>
      <button style={button} onClick={()=>setText(text.split(/\r?\n/).filter((line)=>line.trim()).join("\n"))}>Remove blank lines</button>
    </div>
    <textarea style={{boxSizing:"border-box",width:"100%",height:"220px",resize:"vertical",border:"1px solid #ffffff18",borderRadius:"8px",background:"#17181d",color:"inherit",padding:"12px"}} value={text} onChange={(event)=>setText(event.target.value)} />
  </div>;
}
