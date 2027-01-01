import type { Coords, Place } from '@/lib/places';
import type { Colors } from '@/theme/tokens';
import { LEAFLET_CSS, LEAFLET_JS } from './leaflet.generated';

export const TILE_URL = process.env.EXPO_PUBLIC_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
/** Place names never go into the page as HTML; only ids and coordinates are sent. */
export const mapState = (center: Coords, located: boolean, places: Place[], selected: string | null) =>
  JSON.stringify({ center, located, selected, places: places.map((p) => ({ id: p.id, lat: p.lat, lng: p.lng, kind: p.kind })) });
export const mapHtml = (c: Colors, dark: boolean, target: 'native' | 'web') => `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<style>${LEAFLET_CSS}
html,body,#m{height:100%;margin:0;background:${c.sunken}}
${dark ? '.leaflet-tile-pane{filter:invert(1) hue-rotate(180deg) brightness(.9) contrast(.9)}' : ''}
.leaflet-container{font:12px sans-serif}.leaflet-control-attribution{background:${c.surface}!important;color:${c.text}!important}.leaflet-control-attribution a{color:${c.text}!important}
</style></head><body><div id="m"></div><script>${LEAFLET_JS}</script><script>
var map=L.map('m',{zoomControl:false}).setView([5.6037,-0.187],13),layer=L.layerGroup().addTo(map),last='',pins={};
map.attributionControl.setPrefix('Leaflet');
L.tileLayer(${JSON.stringify(TILE_URL)},{maxZoom:19,attribution:'\\u00a9 <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> contributors'}).addTo(map);
function send(id){var s=JSON.stringify({source:'greg-map',id:id});${target === 'native' ? 'window.ReactNativeWebView.postMessage(s)' : "parent.postMessage(s,'*')"}}
window.gregUpdate=function(s){layer.clearLayers();pins={};
 var here=s.center.lat+','+s.center.lng;if(here!==last){map.setView([s.center.lat,s.center.lng],13);last=here}
 if(s.located)L.circleMarker([s.center.lat,s.center.lng],{radius:8,color:'#fff',weight:3,fillColor:'${c.accent}',fillOpacity:1}).addTo(layer);
 s.places.forEach(function(p){var on=p.id===s.selected;
  L.circleMarker([p.lat,p.lng],{radius:on?13:9,weight:3,color:on?'${c.text}':'${c.surface}',fillColor:on?'${c.primary}':p.kind==='fuel'?'${c.warn}':'${dark ? '#FFFFFF' : c.hero}',fillOpacity:1,bubblingMouseEvents:false}).on('click',function(){send(p.id)}).addTo(layer);
  if(on)map.panTo([p.lat,p.lng]);});};
window.addEventListener('message',function(e){try{var d=JSON.parse(e.data);if(d&&d.gregState)window.gregUpdate(d.gregState)}catch(x){}});
send(null);
</script></body></html>`;
