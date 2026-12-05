"""Build questions only from selected user-provided statutory excerpts and explicit marked answers.
This performs no independent legal verification and never marks material reviewed.
"""
import json,re,hashlib,pathlib
root=pathlib.Path(__file__).resolve().parents[1]
def read(p):return json.loads((root/p).read_text())
def write(p,v):(root/p).write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n')
marked=root/'content/review/civil-14-250-selected-excerpts.txt'
source_id='source.user-provided.civil.through250.v1'
approval={'basis':'explicit-user-instruction','instruction':'繼續 直接出完題目到250條','sourceId':source_id}
pack={'statutes':[],'knowledgePoints':[],'questions':[]}
archive={'schemaVersion':1,'id':source_id,'provenance':'user-provided','officialVerified':False,'legalReviewed':False,'archiveScope':'selected-paragraph-or-item-excerpts','normalization':'使用者先前提供民法文字之選定項次／款節錄；合併排版換行，不是完整法規存檔。','reportedLawRevision':'2026-08-17','coverageNote':'每一未刪除且非提示未生效的條文至少有基礎題；不代表所有項、款與實務適用均已覆蓋。','articles':[]}
base_statutes=read('src/data/released-content.json')['statutes']+read('src/data/general-1-13-content.json')['statutes']
seen={s['id'] for s in base_statutes}
def chapter(n,suffix):
 if n<=152:return 'tw.civil.general'
 if n<=166:return 'tw.civil.contracts'
 if n<=171:return 'tw.civil.authority'
 if n<=178:return 'tw.civil.management'
 if n<=183:return 'tw.civil.restitution'
 if n<=198:return 'tw.civil.tort'
 if n<=218:return 'tw.civil.object' if n<213 else 'tw.civil.damages'
 if n<=228:return 'tw.civil.performance'
 if n<=241:return 'tw.civil.delay'
 if n<245 or (n==245 and suffix is None):return 'tw.civil.preservation'
 return 'tw.civil.contract-effects'
for line in marked.read_text().splitlines():
 if not line.strip():continue
 key,position,marked_text=line.split('|',2)
 n,*suffix=key.split('-');n=int(n);suffix=suffix[0] if suffix else None
 sid='tw.civil.code.art'+key
 assert sid not in seen,('duplicate',sid)
 seen.add(sid)
 ps=position.split('.');paragraph=int(ps[0]);item=ps[1] if len(ps)>1 else None
 matches=list(re.finditer(r'\[\[([^|\]]+)\|([^\]]+)\]\]',marked_text))
 assert matches,(key,'missing answer')
 terms=[m.group(1) for m in matches];wrong=[m.group(2) for m in matches]
 assert len(terms)==len(set(terms)),(key,'duplicate answer')
 text=re.sub(r'\[\[([^|\]]+)\|([^\]]+)\]\]',lambda m:m.group(1),marked_text)
 fragments=re.split(r'\[\[[^\]]+\]\]',marked_text)
 assert len(fragments)==len(terms)+1
 assert '[[' not in text and ']]' not in text
 cid=chapter(n,suffix);label=f'第{n}條'+('之'+suffix if suffix else '')
 node={'id':sid+f'.p{paragraph}'+('.item'+item if item else '')+'.excerpt','paragraph':paragraph,'item':item,'subitem':None,'segment':'excerpt','kind':'statute-transcription','text':text}
 location=label+f'第{paragraph}項'+(f'第{item}款' if item else '')
 source={'url':'https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=B0000001&flno='+key,'version':'使用者提供民法之選定項次節錄v1；整部法規所報修正日2026-08-17','amendedAt':None,'checkedAt':None,'verification':'user-provided-unverified','note':'原文節錄，非本條全文；依使用者指定建立至250條，尚未獨立官方核對或專業法律審查。'}
 archive['articles'].append({'statuteId':sid,'articleKey':key,'reviewStatus':'pending','officialVerified':False,'amendedAt':None,'nodes':[node]})
 pack['statutes'].append({'id':sid,'lawId':'tw.civil.code','chapterId':cid,'articleLabel':label,'number':n,'suffix':suffix,'title':'選定項次基礎練習','version':'through250-excerpt-v1','legalStatus':'effective-unverified','reviewStatus':'user-authorized','source':source,'releaseApproval':approval,'nodes':[node],'references':[]})
 kid=f'kp.civil.{key}.p{paragraph}'+('.item'+item if item else '')+'.excerpt'
 pack['knowledgePoints'].append({'id':kid,'statuteId':sid,'nodeId':node['id'],'chapterId':cid,'title':location+'文字與條件','kind':'teaching-summary','summary':'依提供節錄辨認「'+'、'.join(terms)+'」。保留句中的前提、但書及限制；不代表本條各項款均已測驗。','reviewStatus':'user-authorized','confusableIds':[]})
 common={'knowledgePointIds':[kid],'chapterId':cid,'reviewStatus':'user-authorized','mode':'formal','source':source,'releaseApproval':approval,'explanation':'提供原文節錄（'+location+'）：'+text+' 本題僅測上述節錄；其他項款及實際適用仍須另行閱讀核對。','version':'through250-excerpt-v1','hint':'依這一項／款的節錄文字作答，注意條件及例外。'}
 if n in [15,78,79,86,87,88,92,99,101,102,114,127,129,137,145,166,170,174,180,182,200,205,207,225,226,235,242,244,245,246,247,248,249]:
  common['explanation']+=' 請勿將這個項次的文字規則擴張成沒有條件或例外的通則。'
 before=fragments[0];after=fragments[1]+''.join(terms[i]+fragments[i+1] for i in range(1,len(terms)))
 choices=list(dict.fromkeys([terms[0],wrong[0]]));offset=n%len(choices);choices=choices[offset:]+choices[:offset]
 pack['questions'].append(dict(common,id=f'q.civil.{key}.excerpt.single',type='single',prompt='依提供'+location+'節錄，補回原文用語。',segments=[before,after],choices=choices,acceptedAnswers=[[terms[0]]]))
 if len(terms)>1:
  segments=fragments
  pack['questions'].append(dict(common,id=f'q.civil.{key}.excerpt.multi',type='multi',prompt='依提供'+location+'節錄，依序補齊用語與條件。',segments=segments,choices=list(dict.fromkeys(terms+wrong)),acceptedAnswers=[[t] for t in terms]))
 else:
  before=fragments[0];after=fragments[1]+''.join(terms[i]+fragments[i+1] for i in range(1,len(terms)))
  tokens=([before] if before else [])+[wrong[0]]+([after] if after else [])
  pack['questions'].append(dict(common,id=f'q.civil.{key}.excerpt.error',type='error',prompt='以下'+location+'節錄有一處用語遭替換，指出並改正。',tokens=tokens,errorIndex=1 if before else 0,choices=[wrong[0],terms[0]],acceptedAnswers=[[terms[0]]]))
# Every base number and every added article present in the supplied range must be accounted for.
added=['15-1','15-2','164-1','165-1','165-2','165-3','165-4','166-1','191-1','191-2','191-3','216-1','218-1','227-1','227-2','245-1','247-1']
excluded=[{'articleKey':'219','state':'deleted','note':'使用者提供文字標示刪除，不建立現行規則題。'},{'articleKey':'228','state':'deleted','note':'使用者提供文字標示刪除，不建立現行規則題。'},{'articleKey':'166-1','state':'not-yet-effective-per-provided-header','note':'使用者提供標頭：施行日期由行政院會同司法院另定，不加入現行練習。'}]
keys=[str(i) for i in range(1,251)]+added
excluded_keys={e['articleKey'] for e in excluded}
actual={s['number'].__str__()+('-'+s['suffix'] if s['suffix'] else '') for s in base_statutes+pack['statutes']}
assert actual==set(keys)-excluded_keys,('coverage',sorted(set(keys)-excluded_keys-actual),actual-set(keys))
coverage={'id':'coverage.civil.through250','sourceId':source_id,'requestedThrough':250,'coverageType':'article-level-foundation-not-all-paragraphs','expectedKeys':sorted(keys,key=lambda k:(int(k.split('-')[0]),int(k.split('-')[1]) if '-' in k else 0)),'playableArticles':len(actual),'excluded':excluded,'note':'僅標示逐條基礎題覆蓋；來源及效力仍未獨立核對。'}
write('src/data/through-250-content.json',pack)
write('src/data/through-250-coverage.json',coverage)
path='content/review/civil-through250-user-selected-excerpts.v1.json';write(path,archive)
(root/path.replace('.json','.sha256')).write_text(hashlib.sha256((root/path).read_bytes()).hexdigest()+'  '+pathlib.Path(path).name+'\n')
print(f'NEW {len(pack["statutes"])} articles, {len(pack["questions"])} questions; TOTAL {len(actual)} playable articles; {len(excluded)} separately accounted exclusions.')
