const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
function load(file,requireFn){const ctx={exports:{},require:requireFn};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,ctx);return ctx.exports;}
let value='dark',fail=false,writes=[];
const storage={getItem(){if(fail)throw Error('blocked');return value;},setItem(key,next){if(fail)throw Error('blocked');value=next;writes.push([key,next]);}};
const fresh=()=>load('src/lib/appearance-storage.ts',()=>({authStorage:storage}));
let api=fresh();assert.equal(api.getAppearance(),'dark');assert.equal(api.getServerAppearance(),'system');
let notices=0;const unsub=api.subscribeAppearance(()=>notices++);
assert.equal(api.saveAppearance('light'),true);assert.equal(api.getAppearance(),'light');assert.equal(notices,1);assert.equal(fresh().getAppearance(),'light');
assert.equal(api.saveAppearance('system'),true);assert.equal(fresh().getAppearance(),'system');unsub();api.saveAppearance('dark');assert.equal(notices,2);
fail=true;assert.equal(api.saveAppearance('light'),false);assert.equal(api.getAppearance(),'light');assert.equal(fresh().getAppearance(),'system');
fail=false;value='invalid';assert.equal(fresh().getAppearance(),'system');
const palettes=load('src/constants/colors.ts',()=>{});
let mode='system',system='dark';
const react={createContext:()=>({Provider:'provider'}),useContext:()=>{},useMemo:fn=>fn(),useState:()=>['',()=>{}],useSyncExternalStore:()=>mode};
const provider=load('src/context/appearance.tsx',name=>name==='react'?react:name==='react/jsx-runtime'?{jsx:(_type,props)=>props}:name==='react-native'?{useColorScheme:()=>system}:name.includes('constants/colors')?palettes:api);
assert.equal(provider.AppearanceProvider({}).value.isDark,true);system='light';assert.equal(provider.AppearanceProvider({}).value.isDark,false);
mode='dark';assert.equal(provider.AppearanceProvider({}).value.isDark,true);mode='light';system='dark';assert.equal(provider.AppearanceProvider({}).value.isDark,false);
function lum(hex){const c=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return c[0]*.2126+c[1]*.7152+c[2]*.0722;}
for(const colors of [palettes.LightColors,palettes.DarkColors])for(const fg of ['text','textMuted','link']){const a=lum(colors[fg]),b=lum(colors.surface);assert.ok((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5,fg+' contrast');}
console.log('PASS: stored preference, reload, system changes, manual overrides, unsubscribe, storage failures, invalid values, text contrast');
