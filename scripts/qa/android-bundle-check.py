"""Check 64-bit PT_LOAD alignment in the actual signed AAB; no user data involved."""
import struct
import sys
import zipfile

def check_elf(data):
    if len(data) < 64 or data[:4] != b'\x7fELF' or data[4] != 2 or data[5] != 1:
        raise ValueError('Expected a little-endian 64-bit ELF library')
    offset = struct.unpack_from('<Q', data, 32)[0]
    size, count = struct.unpack_from('<HH', data, 54)
    if size < 56 or count == 0 or offset + size * count > len(data):
        raise ValueError('Invalid ELF program headers')
    loads = 0
    for i in range(count):
        start = offset + size * i
        if struct.unpack_from('<I', data, start)[0] == 1:
            loads += 1
            align = struct.unpack_from('<Q', data, start + 48)[0]
            if align < 16384 or align & (align - 1):
                raise ValueError(f'PT_LOAD alignment {align} is incompatible with 16 KB pages')
    if not loads:
        raise ValueError('No loadable segments')

def main(file):
    count = 0
    with zipfile.ZipFile(file) as bundle:
        for name in bundle.namelist():
            if name.endswith('.so') and ('/lib/arm64-v8a/' in name or '/lib/x86_64/' in name):
                try:
                    check_elf(bundle.read(name))
                except ValueError as error:
                    raise ValueError(f'{name}: {error}') from error
                count += 1
    if count == 0:
        raise ValueError('No 64-bit native libraries found in this bundle')
    print(f'PASS: {count} native libraries have 16 KB compatible ELF load alignment. Device QA and generated APK zip alignment remain required.')

if __name__ == '__main__':
    main(sys.argv[1])
