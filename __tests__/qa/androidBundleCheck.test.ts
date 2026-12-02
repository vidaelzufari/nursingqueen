import {execFileSync} from 'child_process';
it('rejects incompatible 4 KB native libraries and accepts 16 KB ELF headers',()=>{
 const result=execFileSync('python3',['-c',`
import importlib.util, struct
spec=importlib.util.spec_from_file_location('check','scripts/qa/android-bundle-check.py'); m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
for align, valid in [(4096,False),(16384,True),(65536,True),(24576,False)]:
 data=bytearray(120);data[:6]=b'\\x7fELF\\x02\\x01';struct.pack_into('<Q',data,32,64);struct.pack_into('<HH',data,54,56,1);struct.pack_into('<I',data,64,1);struct.pack_into('<Q',data,112,align)
 try: m.check_elf(data);actual=True
 except ValueError: actual=False
 assert actual==valid,(align,actual)
try: m.check_elf(b'corrupt')
except ValueError: print('PASS')
else: raise AssertionError('corrupt library accepted')
`],{encoding:'utf8'});expect(result.trim()).toBe('PASS');
});
