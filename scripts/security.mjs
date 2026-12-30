import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const steps=[['scripts/check.mjs'],['scripts/audit-dependencies.mjs'],['--test','tests/css-security.test.mjs','tests/import-security.test.mjs','tests/form-security.test.mjs','tests/form-mailer-php.test.mjs','tests/consent-security.test.mjs','tests/local-services.test.mjs','tests/local-client.test.mjs','tests/advisory-reader.test.mjs','tests/server-security.test.mjs'],['scripts/check-backups.mjs']];
for(const args of steps){const result=spawnSync(process.execPath,args,{cwd:root,stdio:'inherit',windowsHide:true});if(result.status!==0){process.exitCode=result.status||1;break;}}
