"""Check the structure of unsigned Mac archives without executing them."""
from pathlib import Path
import json,hashlib,sys,stat,struct,plistlib,zipfile
version=json.loads(Path('package.json').read_text())['version']
for arch in sys.argv[1:] or ['arm64','x64']:
    root=Path('dist', 'Onsen Code-darwin-'+arch,'Onsen Code.app')
    archive,=Path('dist').glob('onsen-code-'+version+'-mac-'+arch+'*-unsigned.zip')
    with zipfile.ZipFile(archive) as z:
        assert z.testzip() is None
        base='Onsen Code.app/Contents/'
        info=plistlib.loads(z.read(base+'Info.plist'))
        assert info['CFBundleIdentifier']=='dev.onsencode.desktop'
        assert info['CFBundleVersion']==version
        binary=base+'MacOS/Onsen Code'
        assert z.getinfo(binary).external_attr >> 16 & 0o111
        assert struct.unpack('<II',z.read(binary)[:8])==(0xfeedfacf,{'arm64':0x100000c,'x64':0x1000007}[arch])
        res=base+'Resources/'
        assert info['CFBundleName']=='Onsen Code'
        assert json.loads(z.read(res+'app/package.json'))['productName']=='Onsen Code'
        assert z.read(res+info['CFBundleIconFile'])==Path('Onsen Code.icns').read_bytes()
        assert z.read(res+'Electron-LICENSE') and z.read(res+'Electron-LICENSES.chromium.html')
        for p in [*Path('ui').glob('*'),*map(Path,['harness.cjs','runtime.cjs','desktop.cjs','updates.cjs','mac-updater.cjs','preload.cjs','t3.cjs','mcp.cjs','node_modules/markdown-it/dist/browser/markdown-it.umd.min.js','node_modules/markdown-it/LICENSE','node_modules/t3/bin/t3.mjs','node_modules/t3/package.json'])]:
            assert z.read(res+'app/'+str(p))==p.read_bytes(),p
        links=[f for f in z.infolist() if stat.S_ISLNK(f.external_attr>>16)]
        assert links and all((root.parent/f.filename).exists() for f in links)
        print(archive,len(links),'links verified',hashlib.sha256(archive.read_bytes()).hexdigest())
