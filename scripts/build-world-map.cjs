// 產生佈景用的世界地圖輪廓：以東經 150 度為中心的米勒投影，單位 = 0.1 度
const topo=require("world-atlas/countries-50m.json");const T=require("topojson-client");const S=require("topojson-simplify");
const iso=require("i18n-iso-countries");const {geoPath,geoRotation,geoClipAntimeridian,geoProjection}=require("d3-geo");const fs=require("fs");
const L0=150;
const raw=(l,p)=>[l,1.25*Math.log(Math.tan(Math.PI/4+0.4*p))];
const proj=geoProjection(raw).rotate([-L0,0]).scale(1800/Math.PI).translate([1800,0]).precision(0.3);
const pre=S.presimplify(topo,S.planarTriangleArea);
const keep=Number(process.argv[2]||0.05);
const t=S.simplify(pre,keep);
const fc=T.feature(t,t.objects.countries),orig=T.feature(topo,topo.objects.countries);
const out={},other=[];
const area=r=>{let a=0;for(let i=0,j=r.length-1;i<r.length;j=i++)a+=(r[j][0]*r[i][1]-r[i][0]*r[j][1]);return Math.abs(a/2)};
fc.features.forEach((f,i)=>{
  if(f.id==="010")return; // 南極洲
  const a2=f.id&&iso.numericToAlpha2(f.id);
  const small=a2&&["HK","MO","SG","TW"].includes(a2);
  const g=small?orig.features[i]:f;
  let geo=g.geometry;if(!geo)return;
  const polys=geo.type==="Polygon"?[geo.coordinates]:geo.coordinates;
  const kept=polys.filter(p=>small||area(p[0])>0.06).map(p=>small?p:[p[0],...p.slice(1).filter(h=>area(h)>0.3)]);
  if(!kept.length)return;
  const d=geoPath(proj).digits(small?1:0)({type:"MultiPolygon",coordinates:kept});
  if(!d)return; if(a2)out[a2]=(out[a2]||"")+d; else other.push(d);
});
out["_"]=other.join("");
const js=JSON.stringify(out);fs.writeFileSync("world.json",js);
console.log(keep,js.length,"gz",require("zlib").gzipSync(js).length,Object.keys(out).length,["TW","HK","JP","US","KR"].map(k=>k+":"+out[k].length).join(" "));
