const fs = require('node:fs');
const path = require('node:path');
function summarize(results, registry) {
  const all = (results.testResults || []).flatMap(suite => (suite.assertionResults || []).map(test => ({file:suite.name.replace(/\\/g,'/'), name:test.fullName || test.title, status:test.status})));
  const automated = registry.automated.map(issue => {
    const matched = issue.tests.map(ref => all.filter(t => t.file.endsWith(ref.file) && (!ref.contains || t.name.includes(ref.contains))));
    return {...issue, status:matched.every(tests => tests.length && tests.every(t => t.status === 'passed')) ? 'PASS' : 'FAIL', matchedTests:matched.reduce((n, tests) => n+tests.length,0)};
  });
  return {schemaVersion:1, commit:process.env.GITHUB_SHA || process.env.EAS_BUILD_GIT_COMMIT_HASH || null, createdAt:new Date().toISOString(),
    automatedPassed: results.success === true && results.numFailedTests === 0 && results.numPendingTests === 0 && results.numTodoTests === 0 && automated.every(x => x.status === 'PASS'),
    executedTests:results.numPassedTests, regressions:automated, deviceChecks:registry.deviceChecks.map(x => ({...x,status:'NOT_EXECUTED'})),
    acceptance:'Automated checks do not constitute physical-device QA or production acceptance.'};
}
module.exports={summarize};
if(require.main === module) {
  const directory=path.resolve('artifacts/automated-qa');fs.mkdirSync(directory,{recursive:true});
  const report=summarize(JSON.parse(fs.readFileSync(path.join(directory,'jest-results.json'),'utf8')),JSON.parse(fs.readFileSync('store/qa-regressions.json','utf8')));
  fs.writeFileSync(path.join(directory,'regression-report.json'),JSON.stringify(report,null,2)+'\n');
  fs.writeFileSync(path.join(directory,'regression-report.md'),[
    '# Automated regression report',`Commit: ${report.commit || 'local run'}`,`Passed tests: ${report.executedTests}`,`Gate: ${report.automatedPassed ? 'PASS':'FAIL'}`,
    '',...report.regressions.map(x => `- ${x.id} ${x.status}: ${x.report} (${x.matchedTests} checks)`),'','## Physical-device checks still required',
    ...report.deviceChecks.map(x => `- ${x.id} NOT EXECUTED: ${x.report}`),'',report.acceptance,''].join('\n'));
  console.log(`Regression gate: ${report.automatedPassed?'PASS':'FAIL'}; ${report.regressions.length} mapped issues, ${report.executedTests} passed tests. Device acceptance remains pending.`);
  if(!report.automatedPassed)process.exitCode=1;
}
