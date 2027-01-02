import type { Coords, Place } from '@/lib/places';
import type { Colors } from '@/theme/tokens';
import { LEAFLET_CSS, LEAFLET_JS } from './leaflet.generated';

export const TILE_URL = process.env.EXPO_PUBLIC_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
/** Place names never go into the page as HTML; only ids and coordinates are sent. */
export const mapState = (center: Coords, located: boolean, places: Place[], selected: string | null, heading: number | null = null, following = false) =>
  JSON.stringify({ center, located, selected, heading, following, places: places.map((p) => ({ id: p.id, lat: p.lat, lng: p.lng, kind: p.kind })) });
/** The road to draw, or nothing. Sent apart from the rest, since it is long and seldom changes. */
export const mapRoute = (line: [number, number][] | null) => JSON.stringify(line?.map(([a, b]) => [Number(a), Number(b)]) ?? null);
export const mapHtml = (c: Colors, dark: boolean, target: 'native' | 'web') => {
  // In dark mode the accent is also the colour of the chosen place, so the person gets their own.
  const you = dark ? '#4BA6E8' : c.accent;
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<style>${LEAFLET_CSS}
html,body,#m{height:100%;margin:0;background:${c.sunken}}
${dark ? '.leaflet-tile-pane{filter:invert(1) hue-rotate(180deg) brightness(.9) contrast(.9)}' : ''}
.leaflet-container{font:12px sans-serif}.leaflet-control-attribution{background:${c.surface}!important;color:${c.text}!important}.leaflet-control-attribution a{color:${c.text}!important}
#n{position:absolute;z-index:900;top:10px;left:10px;right:10px;padding:10px 12px;border-radius:12px;font:15px sans-serif;text-align:center;background:${c.surface};color:${c.text}}#n[hidden]{display:none}
</style></head><body><div id="m"></div><div id="n" hidden>The map picture isn't loading. Check your connection.</div><script>${LEAFLET_JS}</script><script>
var map=L.map('m',{zoomControl:false}).setView([5.6037,-0.187],13),road=L.layerGroup().addTo(map),layer=L.layerGroup().addTo(map),last='',held=0,bad=0,note=document.getElementById('n');
map.attributionControl.setPrefix('Leaflet');
var tiles=L.tileLayer(${JSON.stringify(TILE_URL)},{maxZoom:19,attribution:'\\u00a9 <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> contributors, <a href="https://www.openstreetmap.org/fixthemap" target="_blank">fix the map</a>'}).on('tileload',function(){bad=0;note.hidden=true}).on('tileerror',function(){if(++bad>5)note.hidden=false}).addTo(map);
addEventListener('online',function(){bad=0;tiles.redraw()});
map.on('dragstart',function(){held=Date.now()});
function send(id){var s=JSON.stringify({source:'greg-map',id:id});${target === 'native' ? 'window.ReactNativeWebView.postMessage(s)' : "parent.postMessage(s,'*')"}}
window.gregRoute=function(line){road.clearLayers();held=0;if(!line)return;
 L.polyline(line,{color:'${c.surface}',weight:11,opacity:1}).addTo(road);L.polyline(line,{color:'${c.primary}',weight:6,opacity:1}).addTo(road);map.fitBounds(L.latLngBounds(line),{padding:[36,36]});last='route'};
window.gregUpdate=function(s){layer.clearLayers();
 var at=[s.center.lat,s.center.lng],here=s.center.lat+','+s.center.lng;
 // While driving the map stays with the car, unless it was just moved by hand.
 if(s.following){if(Date.now()-held>8000)map.setView(at,Math.max(map.getZoom(),16),{animate:true})}else if(here!==last&&last!=='route'){map.setView(at,13);last=here}
 if(s.located){if(s.heading===null)L.circleMarker(at,{radius:9,color:'#fff',weight:3,fillColor:'${you}',fillOpacity:1}).addTo(layer);
  else L.marker(at,{interactive:false,icon:L.divIcon({className:'',iconSize:[36,36],iconAnchor:[18,18],html:'<svg width="36" height="36" viewBox="0 0 36 36" style="transform:rotate('+Number(s.heading)+'deg)"><path d="M18 3L30 31L18 25L6 31Z" fill="${you}" stroke="#fff" stroke-width="3" stroke-linejoin="round"/></svg>'})}).addTo(layer)}
 s.places.forEach(function(p){var on=p.id===s.selected;
  L.circleMarker([p.lat,p.lng],{radius:on?13:9,weight:3,color:on?'${c.text}':'${c.surface}',fillColor:on?'${c.primary}':p.kind==='fuel'?'${c.warn}':'${dark ? '#FFFFFF' : c.hero}',fillOpacity:1,bubblingMouseEvents:false}).on('click',function(){send(p.id)}).addTo(layer);
  if(on&&last!=='route')map.panTo([p.lat,p.lng]);});};
window.gregPlaces=function(){last=''};
window.addEventListener('message',function(e){try{var d=JSON.parse(e.data);if(!d)return;if('gregRoute' in d){if(!d.gregRoute)window.gregPlaces();window.gregRoute(d.gregRoute)}if(d.gregState)window.gregUpdate(d.gregState)}catch(x){}});
send(null);
</script></body></html>`;
};
