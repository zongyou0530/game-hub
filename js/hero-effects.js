import * as OGL from "https://esm.sh/ogl@1.0.11";
const waitForRuntime=async()=>{while(!window.React||!window.ReactDOM||!window.Babel)await new Promise(resolve=>setTimeout(resolve,30))};
const compileComponent=async(path,name,hooks,ogl=null)=>{
 const response=await fetch(path,{cache:"no-cache"});if(!response.ok)throw new Error("Unable to load "+name+" source ("+response.status+")");
 let source=await response.text();source=source.replace(/^\s*['"]use client['"];?\s*/m,"").replace(/^\s*import\s+[^;]+;\s*$/gm,"").replace(new RegExp("export default "+name+";?"),"");
 const compiled=window.Babel.transform(source,{presets:["react"],sourceType:"script"}).code;
 const oglBindings=ogl?"const {Renderer,Program,Mesh,Triangle,RenderTarget,Texture}=OGL;\n":"";
 return new Function("React","OGL","const {"+hooks.join(",")+"}=React;\n"+oglBindings+compiled+"\nreturn "+name+";")(window.React,ogl||{});
};
(async()=>{try{
 await waitForRuntime();
 const [PatternWaves,TechText]=await Promise.all([
  compileComponent("./js/components/PatternWaves.jsx","PatternWaves",["useEffect","useMemo","useRef"],OGL),
  compileComponent("./js/components/TechText.jsx","TechText",["useEffect","useRef"])
 ]);
 const React=window.React,patternRoot=document.getElementById("hero-pattern-root"),titleRoot=document.getElementById("hero-title-root");
 if(patternRoot)window.ReactDOM.createRoot(patternRoot).render(React.createElement(PatternWaves,{preset:"silk",pattern:"line",wave:"silk",spacing:13,markSize:.42,depth:.78,light:0,shine:.72,contrast:1.16,speed:.32,scale:1,direction:20,color:"#cbd8ee",backgroundColor:"rgba(0,0,0,0)",opacity:.58,fade:"edges",fadeSize:.48,interactive:true,cursorSize:72,cursorStrength:.34,intro:true}));
 if(titleRoot)window.ReactDOM.createRoot(titleRoot).render(React.createElement(TechText,{text:"遊戲庫",fontFamily:"'Space Grotesk','Noto Sans TC',sans-serif",fontWeight:800,fontSize:138,letterSpacing:-.055,color:"#f1f5fb",accentColor:"#b9d0f4",align:"left",reach:150,softness:.72,dashLength:5,dashGap:3,strokeWidth:1.5,lineStyle:"dashed",reveal:"area",specks:9,selection:false,labels:false,draggable:false,bounce:.36,sweep:true,speed:.42,clickKick:true,intro:"none",guides:false}));
 }catch(error){console.error("Hero effects failed to load:",error)}})();
