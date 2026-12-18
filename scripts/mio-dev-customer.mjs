// Windows/Linux/macOS local customer preview. Do not expose this listener
// through a tunnel, proxy, port forward, or LAN. Production uses Turnstile.
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const project=fileURLToPath(new URL('../',import.meta.url));
const next=fileURLToPath(new URL('../node_modules/next/dist/bin/next',import.meta.url));
if(process.argv.length>2){
 console.error('This launcher does not accept extra arguments. It must stay bound to 127.0.0.1.');
 process.exitCode=1;
}else{
 const child=spawn(process.execPath,[next,'dev','--hostname','127.0.0.1'],{
  cwd:project,stdio:'inherit',
  env:{...process.env,NODE_ENV:'development',MIO_LOCAL_CUSTOMER_MODE:'true'}
 });
 child.on('error',()=>{console.error('Could not start Mio. Run npm install first.');process.exitCode=1;});
 child.on('exit',(code,signal)=>{process.exitCode=code??(signal==='SIGINT'?130:1);});
 // Stop the child cleanly when a terminal sends a shutdown signal.
 for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{if(!child.killed)child.kill(signal);});
}
