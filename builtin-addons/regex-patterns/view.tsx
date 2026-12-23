import React from "react";
export default function RegexPatternsView() {
  const patterns: Record<string,string>={Email:"^[\\w.-]+@[\\w.-]+\\.[A-Za-z]{2,}$",URL:"^https?:\\/\\/[^\\s]+$",IPv4:"^(?:\\d{1,3}\\.){3}\\d{1,3}$",Hex:"#?[0-9A-Fa-f]{6}",Phone:"^[+]?[0-9\\s-]{7,}$",Number:"^-?\\d+(?:\\.\\d+)?$"};
  return <div style={{padding:"16px",display:"grid",gridTemplateColumns:"repeat(2,1fr)",gap:"8px"}}>
    {Object.entries(patterns).map(([name,pattern])=><div key={name} style={{display:"flex",justifyContent:"space-between",alignItems:"center",minHeight:"58px",border:"1px solid #ffffff14",borderRadius:"8px",background:"#ffffff08",padding:"8px 10px"}}>
      <span><strong>{name}</strong><br/><code style={{color:"#c4b5fd"}}>{pattern}</code></span><button style={{height:"26px",border:"0",borderRadius:"6px",background:"#ffffff10",color:"inherit",cursor:"pointer"}} onClick={()=>void navigator.clipboard.writeText(pattern)}>Copy</button>
    </div>)}
  </div>;
}
