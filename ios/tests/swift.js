const P=require('tree-sitter'),S=require('tree-sitter-swift'),fs=require('fs');const p=new P();p.setLanguage(S);
for(const f of fs.readdirSync('/home/claude/ios/Orbit').filter(f=>f.endsWith('.swift'))){const t=p.parse(fs.readFileSync('/home/claude/ios/Orbit/'+f,'utf8'));const w=n=>{if(n.type==='ERROR'||n.isMissing)console.log(f,n.startPosition,n.text.slice(0,120));else n.children.forEach(w)};w(t.rootNode);console.log(f,t.rootNode.hasError)}
const x=require('xcode').project('/home/claude/ios/Orbit.xcodeproj/project.pbxproj').parseSync();console.log(x.getFirstTarget().firstTarget.name)
