// The website connects to the deployed lobby service automatically. The
// build-time override is only for developers testing against another service.
export const DEFAULT_LOBBY_URL='https://formula-6-lobbies.onrender.com';
export const configuredLobbyUrl=()=>import.meta.env.VITE_LOBBY_URL||DEFAULT_LOBBY_URL;
export function socketUrl(value){
 const url=new URL(value);
 if(url.protocol==='https:')url.protocol='wss:';
 else if(url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname))url.protocol='ws:';
 else if(url.protocol!=='wss:')throw Error('The multiplayer service needs an HTTPS address');
 url.pathname='/ws';url.search='';url.hash='';return url.toString();
}
