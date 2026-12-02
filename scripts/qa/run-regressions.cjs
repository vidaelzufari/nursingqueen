const fs=require('node:fs');const {spawnSync}=require('node:child_process');
fs.mkdirSync('artifacts/automated-qa',{recursive:true});
const file='artifacts/automated-qa/jest-results.json';if(fs.existsSync(file))fs.unlinkSync(file);
const test=spawnSync(process.execPath,[require.resolve('jest/bin/jest'),'--ci','--coverage','--runInBand','--json',`--outputFile=${file}`],{stdio:'inherit'});
const report=fs.existsSync(file)?spawnSync(process.execPath,['scripts/qa/report-regressions.cjs'],{stdio:'inherit'}):{status:1};
process.exitCode=test.status===0 && report.status===0 ? 0:1;
