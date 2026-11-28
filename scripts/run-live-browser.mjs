import { createInterface } from 'node:readline';
import { spawn } from 'node:child_process';
// Receive the private fixture master over stdin, never through argv or a file.
const input=createInterface({input:process.stdin});
for await(const line of input) {
  input.close(); process.stdin.pause();
  const {seed}=JSON.parse(line);
  const child=spawn(process.execPath,['node_modules/@playwright/test/cli.js','test'],{
    env:{...process.env,SEED_PASSWORD:seed,TEST_LIVE:'true',TEST_WEB_URL:'https://tripsphere-nitinsharma.vercel.app'},stdio:['ignore','inherit','inherit']
  });
  child.on('exit',code=>{process.exitCode=code||0;});
  break;
}
