import sys,glob,json,re
from lxml import etree as ET
src,out=sys.argv[1],sys.argv[2]
def feats(el):
    d={}
    for f in el.findall('feat'):
        d.setdefault(f.get('att'),[]).append(f.get('val') or '')
    return d
entries=[]
for fn in sorted(glob.glob(src+'/*.xml')):
    for ev,el in ET.iterparse(fn,events=('end',),recover=True,huge_tree=True):
        if el.tag!='LexicalEntry': continue
        f=feats(el)
        lem=el.find('Lemma')
        w=feats(lem).get('writtenForm',[''])[0] if lem is not None else ''
        pron=''
        for wf in el.findall('WordForm'):
            ff=feats(wf)
            if ff.get('type',[''])[0]=='발음' and not pron: pron=ff.get('pronunciation',[''])[0]
        senses=[]
        for s in el.findall('Sense'):
            sf=feats(s); mn=None
            for eq in s.findall('Equivalent'):
                ef=feats(eq)
                if ef.get('language',[''])[0]=='몽골어':
                    mn=(ef.get('lemma',[''])[0].strip(),ef.get('definition',[''])[0].strip())
            ex=[]
            for se in s.findall('SenseExample'):
                xf=feats(se)
                if xf.get('type',[''])[0] in('문장','구'): ex.append((xf['type'][0],xf.get('example',[''])[0]))
            senses.append({'ko':sf.get('definition',[''])[0],'mn':mn[0] if mn else '','mnDef':mn[1] if mn else '','ex':ex})
        entries.append({'id':int(el.get('val')),'w':w,'hom':f.get('homonym_number',['0'])[0],'unit':f.get('lexicalUnit',[''])[0],'pos':f.get('partOfSpeech',[''])[0],'lv':f.get('vocabularyLevel',[''])[0],'pron':pron,'senses':senses})
        el.clear()
json.dump(entries,open(out,'w',encoding='utf8'),ensure_ascii=False)
n=len(entries); ns=sum(len(e['senses']) for e in entries); nm=sum(1 for e in entries for s in e['senses'] if s['mn'])
from collections import Counter
print(n,'entries',ns,'senses',nm,'with mn lemma'); print(Counter(e['lv'] for e in entries)); print(Counter(e['unit'] for e in entries))
