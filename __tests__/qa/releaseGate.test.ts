// eslint-disable-next-line @typescript-eslint/no-var-requires
const {summarize}=require('../../scripts/qa/report-regressions.cjs');
const registry={automated:[{id:'reported',report:'Save must end the feed',tests:[{file:'flow.test.ts',contains:'ends the feed'}]}],deviceChecks:[{id:'battery',report:'Physical battery measurement'}]};
const results=(status='passed')=>({success:status==='passed',numFailedTests:status==='passed'?0:1,numPendingTests:0,numTodoTests:0,numPassedTests:status==='passed'?1:0,testResults:[{name:'/repo/flow.test.ts',assertionResults:[{fullName:'Save ends the feed',status}]}]});
it('blocks the build when a reported regression fails',()=>expect(summarize(results('failed'),registry).automatedPassed).toBe(false));
it('blocks the build if a mapped regression test was renamed or removed',()=>expect(summarize({...results(),testResults:[]},registry).automatedPassed).toBe(false));
it('blocks skipped tests instead of reporting an incomplete run as QA passed',()=>expect(summarize({...results(),numPendingTests:1},registry).automatedPassed).toBe(false));
it('keeps physical QA explicitly pending even when every automated case passes',()=>{
 const report=summarize(results(),registry);expect(report.automatedPassed).toBe(true);expect(report.deviceChecks[0].status).toBe('NOT_EXECUTED');
});

// eslint-disable-next-line @typescript-eslint/no-var-requires
const fs=require('fs');
it.each(['testflight','mobile','production','update'])('requires successful QA before the %s delivery job', workflow => {
 const source=fs.readFileSync(`.github/workflows/${workflow}.yml`,'utf8');
 expect(source).toContain('uses: ./.github/workflows/ci.yml');
 expect(source).toContain('needs: checks');
});
it('runs regression reporting and Apple native checks in reusable CI',()=>{
 const source=fs.readFileSync('.github/workflows/ci.yml','utf8');
 expect(source).toContain('npm run qa:regressions');
 expect(source).toContain('uses: ./.github/workflows/watch.yml');
 expect(source).toContain('artifacts/automated-qa');
});
it('runs QA inside EAS too, including builds started outside GitHub Actions',()=>{
 const scripts=JSON.parse(fs.readFileSync('package.json','utf8')).scripts;
 expect(scripts['eas-build-post-install']).toBe('npm run qa:automated');
 expect(scripts['qa:automated']).toContain('npm run typecheck && npm run lint && npm run qa:regressions');
});
