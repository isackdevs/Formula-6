// The website is hosted on Cloudflare Pages; live rooms run on a separate
// Render WebSocket service. Tokens travel only in the authenticated WS message.
export const configuredLobbyUrl=()=>{
 try{return localStorage.getItem('f6-lobby-url')||import.meta.env.VITE_LOBBY_URL||''}catch{return import.meta.env.VITE_LOBBY_URL||''}
};
export function socketUrl(value){
 const url=new URL(value);
 if(url.protocol==='https:')url.protocol='wss:';
 else if(url.protocol==='http:'&&['localhost','127.0.0.1'].includes(url.hostname))url.protocol='ws:';
 else if(url.protocol!=='wss:')throw Error('Enter the https:// URL of your Render lobby service');
 url.pathname='/ws';url.search='';url.hash='';return url.toString();
}
