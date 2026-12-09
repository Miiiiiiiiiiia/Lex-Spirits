"""Build questions only from selected user-provided statutory excerpts and explicit marked answers.
This performs no independent legal verification and never marks material reviewed.
"""
import json,re,hashlib,pathlib
root=pathlib.Path(__file__).resolve().parents[1]
def read(p):return json.loads((root/p).read_text())
def write(p,v):(root/p).write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n')
marked=root/'content/review/civil-251-345-selected-excerpts.txt'
source_id='source.user-provided.civil.through345.v1'
approval={'basis':'explicit-user-instruction','instruction':'繼續新增到345條','sourceId':source_id}
pack={'statutes':[],'knowledgePoints':[],'questions':[]}
archive={'schemaVersion':1,'id':source_id,'provenance':'user-provided','officialVerified':False,'legalReviewed':False,'archiveScope':'selected-paragraph-or-item-excerpts','normalization':'使用者先前提供民法文字之選定項次／款節錄；合併排版換行，不是完整法規存檔。','reportedLawRevision':'2026-08-17','coverageNote':'每一未刪除且非提示未生效的條文至少有基礎題；不代表所有項、款與實務適用均已覆蓋。','articles':[]}
base_statutes=read('src/data/released-content.json')['statutes']+read('src/data/general-1-13-content.json')['statutes']+read('src/data/through-250-content.json')['statutes']
seen={s['id'] for s in base_statutes}
def chapter(n,suffix):
 if n<=270:return 'tw.civil.contract-effects'
 if n<=293:return 'tw.civil.multiple-parties'
 if n<=306:return 'tw.civil.transfer'
 if n<=308:return 'tw.civil.extinction'
 if n<=325:return 'tw.civil.payment'
 if n<=333:return 'tw.civil.deposit'
 if n<=342:return 'tw.civil.setoff'
 if n==343:return 'tw.civil.remission'
 if n==344:return 'tw.civil.merger'
 return 'tw.civil.sale'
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
 source={'url':'https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=B0000001&flno='+key,'version':'使用者提供民法之選定項次節錄v1；整部法規所報修正日2026-08-17','amendedAt':None,'checkedAt':None,'verification':'user-provided-unverified','note':'原文節錄，非本條全文；依使用者指定建立至345條，尚未獨立官方核對或專業法律審查。'}
 archive['articles'].append({'statuteId':sid,'articleKey':key,'reviewStatus':'pending','officialVerified':False,'amendedAt':None,'nodes':[node]})
 pack['statutes'].append({'id':sid,'lawId':'tw.civil.code','chapterId':cid,'articleLabel':label,'number':n,'suffix':suffix,'title':'選定項次基礎練習','version':'through345-excerpt-v1','legalStatus':'effective-unverified','reviewStatus':'user-authorized','source':source,'releaseApproval':approval,'nodes':[node],'references':[]})
 kid=f'kp.civil.{key}.p{paragraph}'+('.item'+item if item else '')+'.excerpt'
 pack['knowledgePoints'].append({'id':kid,'statuteId':sid,'nodeId':node['id'],'chapterId':cid,'title':location+'文字與條件','kind':'teaching-summary','summary':'依提供節錄辨認「'+'、'.join(terms)+'」。保留句中的前提、但書及限制；不代表本條各項款均已測驗。','reviewStatus':'user-authorized','confusableIds':[]})
 common={'knowledgePointIds':[kid],'chapterId':cid,'reviewStatus':'user-authorized','mode':'formal','source':source,'releaseApproval':approval,'explanation':'提供原文節錄（'+location+'）：'+text+' 本題僅測上述節錄；其他項款及實際適用仍須另行閱讀核對。','version':'through345-excerpt-v1','hint':'依這一項／款的節錄文字作答，注意條件及例外。'}
 if n in [15,78,79,86,87,88,92,99,101,102,114,127,129,137,145,166,170,174,180,182,200,205,207,225,226,235,242,244,245,246,247,248,249]:
  common['explanation']+=' 請勿將這個項次的文字規則擴張成沒有條件或例外的通則。'
 context={259:'契約解除後，受領金錢給付之返還。',270:'向第三人給付契約之債務人抗辯。',294:'第1項第2款係當事人約定債權不得讓與。',310:'向第三人清償，經其受領時的效力。',314:'清償地在法律、契約、習慣及債之性質等未另定時的補充規則。',322:'清償人未依第321條指定抵充時的法定抵充規則。'}.get(n,'')
 if context:
  common['hint']=context+common['hint']
  common['explanation']='題目背景（教學說明）：'+context+common['explanation']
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

assert {s['number'] for s in pack['statutes']} == set(range(251,346))
assert len(pack['statutes']) == 95
previous=read('src/data/through-250-coverage.json')
keys=previous['expectedKeys']+[str(i) for i in range(251,346)]
actual={str(s['number'])+('-'+s['suffix'] if s['suffix'] else '') for s in base_statutes+pack['statutes']}
assert actual==set(keys)-{e['articleKey'] for e in previous['excluded']}
coverage={'id':'coverage.civil.through345','sourceId':source_id,'requestedThrough':345,'coverageType':'article-level-foundation-not-all-paragraphs','expectedKeys':keys,'playableArticles':len(actual),'excluded':previous['excluded'],'note':'逐條選定項款基礎題，不代表逐項款窮盡；來源與效力仍未獨立核對。'}
write('src/data/through-345-content.json',pack)
write('src/data/through-345-coverage.json',coverage)
path='content/review/civil-through345-user-selected-excerpts.v1.json';write(path,archive)
(root/path.replace('.json','.sha256')).write_text(hashlib.sha256((root/path).read_bytes()).hexdigest()+'  '+pathlib.Path(path).name+'\n')
print(f'NEW {len(pack["statutes"])} articles, {len(pack["questions"])} questions; TOTAL {len(actual)} playable articles.')
