import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import type { PictureName } from '@/data/pictures';
import { radius } from '@/theme/tokens';

/**
 * Drawn on a 120 x 120 board with its own light background, so colours read the same in
 * light and dark mode. The colours here are the point of the picture, so they stay out of tokens.ts.
 */
const PAPER = '#EDF1F4', INK = '#183B56';

function Oil({ film, stain, ring, grit }: { film: string; stain: string; ring: string; grit?: boolean }) {
  return <>
    <Path d="M0 0 H120 V120 H0 Z" fill="#F6F3EC" /><Path d="M0 26 C34 18 74 34 120 20 V0 H0 Z" fill="#FFFFFF" fillOpacity={0.8} /><Path d="M0 104 C40 94 80 112 120 98" stroke="#E2DCCF" strokeWidth={2} fill="none" /><Path d="M8 0 C14 40 4 80 12 120 M108 0 C102 44 114 84 106 120" stroke="#E9E4D8" strokeWidth={2} fill="none" />
    <Path d="M60 44 C76 40 94 52 94 70 C97 88 82 104 62 104 C42 106 26 92 27 73 C25 56 42 43 60 44 Z" fill={ring} />
    <Path d="M60 52 C73 50 86 58 86 71 C88 85 77 96 62 96 C46 97 35 86 35 73 C34 61 46 51 60 52 Z" fill={stain} />
    {grit ? <G fill="#0B0B0A"><Circle cx={40} cy={66} r={2} /><Circle cx={47} cy={88} r={2.4} /><Circle cx={80} cy={64} r={1.8} /><Circle cx={76} cy={88} r={2.2} /><Circle cx={90} cy={76} r={1.6} /><Circle cx={31} cy={80} r={1.5} /><Circle cx={70} cy={99} r={1.6} /><Circle cx={45} cy={56} r={1.5} /></G> : null}
    <Path d="M54 0 H66 V84 L60 97 L54 84 Z" fill="#A9B4BD" /><Path d="M54 0 H57.5 V88 L54 84 Z" fill="#D9E0E5" />
    <Path d="M54 40 H66 V84 L60 97 L54 84 Z" fill={film} /><Path d="M56 40 H58.6 V86 L56 83 Z" fill="#FFFFFF" fillOpacity={grit ? 0.22 : 0.5} />
    <Circle cx={60} cy={48} r={2.3} fill="#5E6B75" /><Circle cx={60} cy={76} r={2.3} fill="#5E6B75" />
    <Path d="M60 97 C56 104 57 109 60 109 C63 109 64 104 60 97 Z" fill={film} />
  </>;
}
function Battery({ kind }: { kind: 'clean' | 'corroded' | 'swollen' }) {
  const fat = kind === 'swollen';
  return <>
    <Rect width={120} height={120} fill={PAPER} />
    {fat ? <Path d="M14 104 C22 97 98 97 108 104 C104 112 20 113 14 104 Z" fill="#B9C95A" /> : <Ellipse cx={60} cy={104} rx={48} ry={5} fill="#CDD7DE" />}
    <Path d={fat ? 'M20 46 H100 C112 62 112 86 100 102 H20 C8 86 8 62 20 46 Z' : 'M18 46 H102 V102 H18 Z'} fill="#2B3A46" />
    <Path d={fat ? 'M24 60 C50 54 70 54 96 60 C100 72 100 78 96 88 C70 94 50 94 24 88 C20 78 20 72 24 60 Z' : 'M26 60 H94 V88 H26 Z'} fill="#2878A8" /><Path d="M63 62 L51 76 H59 L56 87 L70 72 H61 Z" fill="#FFFFFF" />
    <Rect x={14} y={38} width={92} height={10} rx={3} fill="#3D4F5D" />
    <Rect x={26} y={25} width={16} height={14} rx={2} fill="#98A5AF" /><Rect x={78} y={25} width={16} height={14} rx={2} fill="#98A5AF" /><Rect x={24} y={34} width={20} height={5} rx={2} fill="#D34B4B" /><Rect x={76} y={34} width={20} height={5} rx={2} fill="#161F27" />
    {kind === 'corroded' ? <G><Path d="M18 40 C15 31 21 24 27 23 C29 15 40 15 43 22 C51 24 52 33 48 40 C49 47 43 51 38 47 C34 53 26 52 25 46 C21 47 18 44 18 40 Z" fill="#DDF0E9" /><Path d="M24 36 C24 30 30 28 33 30 C38 27 44 32 42 37 C39 42 28 42 24 36 Z" fill="#8FCFC0" /><Path d="M72 39 C69 32 74 25 80 24 C83 18 92 19 95 25 C102 28 102 36 98 41 C96 47 88 46 86 43 C80 47 74 45 72 39 Z" fill="#F4F8F6" /><Path d="M78 35 C80 30 88 28 92 32 C94 37 84 41 78 35 Z" fill="#A9DBCF" /></G> : null}
    {fat ? <G><Path d="M96 60 C101 68 101 80 96 90" stroke="#FFFFFF" strokeOpacity={0.35} strokeWidth={2.5} fill="none" /><Path d="M34 48 L40 58 L36 66" stroke="#0E161D" strokeWidth={2.5} fill="none" /><Path d="M84 90 C80 97 81 102 85 102 C89 102 89 97 84 90 Z" fill="#B9C95A" /></G> : null}
  </>;
}
function Tread({ top }: { top: number }) {
  const blocks = [6, 35, 64, 93];
  return <>
    <Rect width={120} height={120} fill={PAPER} />
    <Path d="M0 74 H120 V104 H0 Z" fill="#2A3036" /><Path d="M0 92 H120" stroke="#9AA6AF" strokeWidth={3} strokeDasharray={[5, 3]} /><Path d="M0 104 H120 V108 H0 Z" fill="#1B2024" />
    {blocks.map((x) => <G key={x}><Path d={`M${x} 76 L${x + 1.5} ${top} H${x + 19.5} L${x + 21} 76 Z`} fill="#2A3036" /><Path d={`M${x + 1.5} ${top} H${x + 19.5} V${top + 3} H${x + 1.5} Z`} fill="#56616A" />{top < 55 ? <Path d={`M${x + 10.5} ${top} V${top + 14}`} stroke="#12161A" strokeWidth={1.6} /> : null}</G>)}
    {[27, 56, 85].map((x) => <Rect key={x} x={x} y={66} width={8} height={10} fill="#F08A24" />)}<Rect x={0} y={66} width={6} height={10} fill="#F08A24" /><Rect x={114} y={66} width={6} height={10} fill="#F08A24" />
    <Path d="M0 66 H120" stroke="#F08A24" strokeWidth={1.6} strokeDasharray={[4, 4]} />
  </>;
}
function Coolant({ kind }: { kind: 'clear' | 'cloudy' | 'rusty' }) {
  const c = { clear: ['#3CC98A', '#7DE3B4'], cloudy: ['#C9C3A6', '#E4E0CC'], rusty: ['#9A5426', '#BD7440'] }[kind];
  return <>
    <Rect width={120} height={120} fill={PAPER} />
    <Rect x={45} y={10} width={30} height={14} rx={4} fill={INK} /><Path d="M51 10 V24 M57 10 V24 M63 10 V24 M69 10 V24" stroke="#3F617B" strokeWidth={1.6} /><Rect x={50} y={24} width={20} height={9} fill="#D3DDE4" />
    <Path d="M30 33 H90 C98 33 102 38 102 45 V96 C102 104 98 108 90 108 H30 C22 108 18 104 18 96 V45 C18 38 22 33 30 33 Z" fill="#FFFFFF" stroke="#B4C3CE" strokeWidth={2.5} />
    <Path d="M20.5 58 H99.5 V96 C99.5 102.500 96.500 105.500 90 105.500 H30 C23.500 105.500 20.500 102.500 20.500 96 Z" fill={c[0]} /><Ellipse cx={60} cy={58} rx={39.5} ry={4} fill={c[1]} />
    {kind === 'cloudy' ? <G fill="#F3F0E3" fillOpacity={0.85}><Path d="M28 76 C32 68 44 69 46 75 C54 73 58 82 50 85 H34 C27 86 24 80 28 76 Z" /><Path d="M62 90 C65 82 76 82 79 88 C88 86 92 96 84 98 H67 C60 98 58 93 62 90 Z" /><Circle cx={76} cy={70} r={4} /><Circle cx={86} cy={75} r={2.5} /></G> : null}
    {kind === 'rusty' ? <G fill="#4F2710"><Circle cx={32} cy={72} r={2.6} /><Circle cx={48} cy={83} r={3.2} /><Circle cx={65} cy={72} r={2.2} /><Circle cx={82} cy={86} r={3} /><Circle cx={38} cy={96} r={2.4} /><Circle cx={60} cy={97} r={2.8} /><Circle cx={90} cy={70} r={2} /><Path d="M22 101 C40 95 80 98 98 100 C96 104 93 105.500 90 105.500 H30 C26 105.500 23 104 22 101 Z" /></G> : null}
    <Path d="M84 50 H98 M84 88 H98" stroke={INK} strokeWidth={2.5} /><Path d="M28 42 V98" stroke="#FFFFFF" strokeOpacity={0.45} strokeWidth={4} strokeLinecap="round" />
  </>;
}
function Pad({ thick, worn }: { thick: number; worn?: boolean }) {
  const face = 48;
  return <>
    <Rect width={120} height={120} fill={PAPER} />
    <Rect x={22} y={8} width={26} height={104} rx={2} fill="#AEB9C2" /><Rect x={31} y={8} width={8} height={104} fill="#7D8A95" />{[16, 32, 48, 64, 80, 96].map((y) => <Rect key={y} x={31} y={y} width={8} height={7} fill="#4A5762" />)}<Rect x={44.500} y={8} width={3.500} height={104} fill="#D6DEE4" />
    {worn ? <Path d="M44 34 L48 38 L43 44 L48 50 L44 57 L48 63 L43 70 L48 76 L44 82" stroke="#5A3A2A" strokeWidth={2} fill="none" /> : null}
    <Rect x={face} y={28} width={thick} height={64} fill="#A8683A" />{thick > 8 ? <Path d={`M${face + 5} 38 v3 M${face + 9} 54 v3 M${face + 6} 70 v3 M${face + 10} 82 v3`} stroke="#D9A077" strokeWidth={2} /> : null}
    <Rect x={face + thick} y={24} width={8} height={72} rx={1.500} fill="#36434E" /><Rect x={face + thick + 8} y={44} width={14} height={32} fill="#C8D1D8" /><Path d={`M${face + thick + 22} 34 H120 V86 H${face + thick + 22} Z`} fill="#66747F" />
    {worn ? <G stroke="#E05252" strokeWidth={3} strokeLinecap="round"><Path d="M56 14 L50 22 M66 17 L57 24 M57 107 L50 98 M67 103 L58 96" /></G> : null}
  </>;
}
function Filter({ kind }: { kind: 'clean' | 'grey' | 'dark' }) {
  const [a, b] = { clean: ['#FBF6E6', '#E3D9BC'], grey: ['#B9B4A8', '#938D80'], dark: ['#4B443B', '#2E2923'] }[kind];
  return <>
    <Rect width={120} height={120} fill={PAPER} /><Rect x={8} y={18} width={104} height={84} rx={8} fill={INK} /><Rect x={16} y={26} width={88} height={68} fill={b} />
    {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => <Path key={n} d={`M${16 + n * 11} 26 H${22 + n * 11} V94 H${16 + n * 11} Z`} fill={a} />)}
    {kind === 'clean' ? null : <G fill={kind === 'dark' ? '#15110D' : '#6C665A'}><Circle cx={30} cy={42} r={3} /><Circle cx={52} cy={60} r={4} /><Circle cx={78} cy={44} r={3.500} /><Circle cx={90} cy={74} r={4} /><Circle cx={38} cy={80} r={3} /><Circle cx={64} cy={82} r={2.500} /></G>}
    {kind === 'dark' ? <G><Path d="M22 94 C30 80 46 86 54 90 C70 78 92 82 104 94 Z" fill="#8A6B45" /><Path d="M60 40 C68 32 78 36 80 42 C72 48 64 46 60 40 Z M60 40 L80 42" fill="#7B8C3D" stroke="#4F5B22" strokeWidth={1.200} /><Path d="M28 58 C34 54 42 56 44 60 C38 65 31 63 28 58 Z" fill="#A5793C" /></G> : null}
  </>;
}
function Glass({ kind }: { kind: 'clear' | 'chip' | 'crack' }) {
  return <>
    <Rect width={120} height={120} fill={PAPER} /><Path d="M24 22 C46 16 74 16 96 22 L114 92 C80 100 40 100 6 92 Z" fill={INK} /><Path d="M28 27 C48 22 72 22 92 27 L107 87 C78 94 42 94 13 87 Z" fill="#A9D3E8" /><Path d="M36 27 L52 24.500 L34 90 L18 88 Z" fill="#FFFFFF" fillOpacity={0.4} />
    <Rect x={51} y={24} width={18} height={9} rx={3} fill="#33475A" /><Path d="M30 98 L62 82 M70 99 L100 82" stroke="#1B262F" strokeWidth={3} strokeLinecap="round" />
    {kind === 'chip' ? <G><Path d="M74 58 L74 46 M74 58 L85 52 M74 58 L86 64 M74 58 L77 71 M74 58 L64 67 M74 58 L62 53" stroke="#FFFFFF" strokeWidth={2.500} strokeLinecap="round" /><Circle cx={74} cy={58} r={5} fill={INK} /><Circle cx={74} cy={58} r={2} fill="#FFFFFF" /><Circle cx={74} cy={58} r={18} fill="none" stroke="#E05252" strokeWidth={2.500} strokeDasharray={[5, 4]} /></G> : null}
    {kind === 'crack' ? <G fill="none" strokeLinecap="round" strokeLinejoin="round"><Path d="M20 72 L36 62 L46 66 L60 52 L74 57 L86 42 L97 44" stroke={INK} strokeWidth={5} strokeOpacity={0.5} /><Path d="M20 72 L36 62 L46 66 L60 52 L74 57 L86 42 L97 44 M46 66 L52 78 M60 52 L56 40 M74 57 L84 68 L82 78 M36 62 L32 50" stroke="#FFFFFF" strokeWidth={2.500} /></G> : null}
  </>;
}
const NoWater = () => <>
  <Circle cx={60} cy={60} r={54} fill="#FFFFFF" /><Path d="M60 24 C74 44 84 56 84 70 C84 84 73 94 60 94 C47 94 36 84 36 70 C36 56 46 44 60 24 Z" fill="#4BA6D6" /><Path d="M47 70 C47 78 52 83 58 84" stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round" fill="none" />
  <Circle cx={60} cy={60} r={49} fill="none" stroke="#D43F3F" strokeWidth={10} /><Path d="M26 26 L94 94" stroke="#D43F3F" strokeWidth={10} />
</>;
const DRAW: Record<PictureName, () => ReactNode> = {
  'oil-amber': () => <Oil film="#E5A21B" stain="#EBC258" ring="#F5E3AE" />, 'oil-brown': () => <Oil film="#7A4417" stain="#A9702F" ring="#D8B888" />, 'oil-black': () => <Oil grit film="#17130F" stain="#2B241D" ring="#8A7C6B" />,
  'battery-clean': () => <Battery kind="clean" />, 'battery-corroded': () => <Battery kind="corroded" />, 'battery-swollen': () => <Battery kind="swollen" />,
  'tread-deep': () => <Tread top={22} />, 'tread-low': () => <Tread top={52} />, 'tread-worn': () => <Tread top={66} />,
  'coolant-clear': () => <Coolant kind="clear" />, 'coolant-cloudy': () => <Coolant kind="cloudy" />, 'coolant-rusty': () => <Coolant kind="rusty" />,
  'pad-thick': () => <Pad thick={26} />, 'pad-thin': () => <Pad thick={12} />, 'pad-worn': () => <Pad thick={4} worn />,
  'filter-clean': () => <Filter kind="clean" />, 'filter-grey': () => <Filter kind="grey" />, 'filter-dark': () => <Filter kind="dark" />,
  'glass-clear': () => <Glass kind="clear" />, 'glass-chip': () => <Glass kind="chip" />, 'glass-crack': () => <Glass kind="crack" />, 'no-water': NoWater,
};
/** Fills its box unless given a width. Decorative: the words beside it always say the same thing. */
export function PartPicture({ name, width }: { name: PictureName; width?: number }) {
  return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: width ?? '100%', aspectRatio: 1, borderRadius: name === 'no-water' ? 0 : radius.photo, overflow: 'hidden' }}><Svg width="100%" height="100%" viewBox="0 0 120 120">{DRAW[name]()}</Svg></View>;
}
