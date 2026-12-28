export type Shape = 'sedan' | 'suv' | 'pickup' | 'van';
export type Paint = 'red' | 'orange' | 'teal' | 'blue' | 'white' | 'silver' | 'black' | 'gold';
export const SHAPES: { value: Shape; label: string }[] = [{ value: 'sedan', label: 'Car' }, { value: 'suv', label: 'SUV' }, { value: 'pickup', label: 'Pickup' }, { value: 'van', label: 'Van' }];
export const PAINTS: { value: Paint; label: string; hex: string }[] = [
  { value: 'silver', label: 'Silver', hex: '#AEB7BC' }, { value: 'white', label: 'White', hex: '#F1F3F4' }, { value: 'black', label: 'Black', hex: '#2B3440' }, { value: 'blue', label: 'Blue', hex: '#2F6FD0' },
  { value: 'red', label: 'Red', hex: '#C2392B' }, { value: 'orange', label: 'Orange', hex: '#F07F2D' }, { value: 'gold', label: 'Gold', hex: '#C9A24B' }, { value: 'teal', label: 'Green', hex: '#1F8A7D' },
];
export const paintHex = (p?: Paint) => (PAINTS.find((x) => x.value === p) ?? PAINTS[0]).hex;
const PICKUP = /hilux|ranger|d-?max|navara|l200|triton|amarok|poer|hunter|\bt6\b|\bt8\b|omama|bt-50|pik ?up|hardbody|bongo|k2700|k3000|h-?100|frontier|f-150|silverado|tundra|tacoma|gladiator|actyon|landtrek|wingle|np300|\bt60\b|xenon/i;
const VAN = /hiace|starex|urvan|sprinter|vito|transit|n400|n300|caravan|alphard|noah|voxy|sienna|stepwgn|freed|staria|carnival|coaster|v-class|odyssey|serena|ducato|kangoo|berlingo|innova|quest/i;
const SUV = /\bx[1-7]\b|\brav4|cruiser|highlander|4runner|fortuner|prado|rush|c-hr|venza|harrier|cr-v|hr-v|vezel|pilot|passport|tucson|santa fe|creta|kona|palisade|venue|ioniq 5|sportage|sorento|seltos|telluride|ev6|range rover|defender|discovery|evoque|velar|freelander|gl[abces]\b|g-class|ml\b|tiggo|captiva|equinox|trailblazer|tahoe|traverse|tank|cs\d5|mu-x|f-pace|scorpio|thar|xuv|cx-\d|outlander|pajero|asx|eclipse cross|xtrail|x-trail|qashqai|juke|kicks|patrol|pathfinder|rogue|murano|armada|duster|captur|koleos|2008|3008|5008|vitara|jimny|s-presso|grand vitara|tiguan|touareg|t-cross|t-roc|q[2-8]\b|cayenne|macan|explorer|escape|edge|everest|ecosport|territory|bronco|expedition|wrangler|cherokee|compass|renegade|forester|outback|xc\d0|h[269]\b|jolion|haval|zs\b|hs\b|k71|otumfuo|onantefo|rx\b|nx\b|gx\b|lx\b|ux\b|terios|musso|rexton|soul|corolla cross|terra|rx5|starlet cross/i;
/** A first guess from the model name. The owner can change it. */
export const guessShape = (model: string): Shape => (PICKUP.test(model) ? 'pickup' : VAN.test(model) ? 'van' : SUV.test(model) ? 'suv' : 'sedan');
