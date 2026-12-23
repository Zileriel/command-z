import React,{useState}from"react";
export default function SvgViewerView(){const[text,setText]=useState('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="20" fill="#728cff"/><circle cx="50" cy="50" r="24" fill="#fff"/></svg>');return <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",height:"298px"}}>
<textarea style={{boxSizing:"border-box",height:"298px",resize:"none",border:"0",borderRight:"1px solid #ffffff14",background:"#17181d",color:"inherit",padding:"14px",fontFamily:"Consolas, monospace"}} value={text} onChange={(event)=>setText(event.target.value)} />
<div style={{display:"grid",placeItems:"center",padding:"14px",overflow:"auto"}} dangerouslySetInnerHTML={{__html:text}} />
</div>}
