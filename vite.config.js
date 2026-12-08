import {defineConfig} from 'vite';
import {execFileSync} from 'node:child_process';

// Embed the version in the bundle AND ship the same version as a tiny endpoint.
// Old tabs can compare these without trusting cached HTML or JavaScript.
const buildId=process.env.GITHUB_SHA||execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const version=JSON.stringify({buildId});

export default defineConfig({
  base: './',
  define:{__APP_BUILD_ID__:JSON.stringify(buildId)},
  plugins:[{
    name:'session-version',
    generateBundle(){this.emitFile({type:'asset',fileName:'version.json',source:version});},
    configureServer(server){
      server.middlewares.use('/version.json',(_req,res)=>{
        res.setHeader('Content-Type','application/json');
        res.setHeader('Cache-Control','no-store');
        res.end(version);
      });
    }
  }],
  server:{host:'0.0.0.0',allowedHosts:true},
  preview:{host:'0.0.0.0',allowedHosts:true}
});
