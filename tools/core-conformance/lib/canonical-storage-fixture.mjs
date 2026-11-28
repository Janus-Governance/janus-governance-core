import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// The profile exercises private filesystem storage with no ambient path input.
export function readStoredProfilePacket(packetBytes){
 if(typeof packetBytes!=='string')throw new TypeError('INVALID_STORAGE_PACKET_BYTES');
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'janus-profile-storage-'));
 const file=path.join(directory,'snapshot.json');
 try {
  fs.writeFileSync(file,packetBytes,{flag:'wx',mode:0o600});
  return JSON.parse(fs.readFileSync(file,'utf8'));
 } finally {
  fs.rmSync(directory,{recursive:true,force:true});
 }
}
