import {transformSync} from '@babel/core';
import {Script} from 'vm';
import path from 'path';
it('transforms dependency import.meta syntax into a parseable client bundle',()=>{
 const caller={name:'metro',platform:'web',supportsStaticESM:true};
 const code=transformSync('const development = import.meta.env?.MODE !== "production";',{
 filename:'compatibility.js',caller,
 configFile:path.resolve('babel.config.js'),babelrc:false,
 })?.code;
 expect(code).toBeTruthy();expect(code).not.toMatch(/import\.meta/);expect(()=>new Script(code!)).not.toThrow();
});
