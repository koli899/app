import {useCallback,useEffect,useRef,useState} from 'react';
import type {ChangeEvent,FormEvent} from 'react';
import {Image as ImageIcon,Pencil,Plus,Search,Trash2,X} from 'lucide-react';
import {vaultApi} from '../../services/vault';
import type {QuestionInput,VaultQuestionItem} from '../../services/vault';
import type {VaultError} from '../../services/vault';
import {
 Chip,Empty,ErrorNote,MiniBtn,OkNote,Panel,Pager,errText,fmt,inputCls,isAuthError,labelCls,
} from './shared';

interface FormState{
 question:string;correctAnswer:string;wrong:string[];
 category:string;difficulty:'easy'|'medium'|'hard';
 explanation:string;hints:string;image:string|null;imageAlt:string;
}

const BLANK:FormState={
 question:'',correctAnswer:'',wrong:['','',''],category:'',difficulty:'medium',
 explanation:'',hints:'',image:null,imageAlt:'',
};

const DIFFICULTIES:['easy'|'medium'|'hard',string][]=[['easy','Easy'],['medium','Medium'],['hard','Hard']];

function FieldError({message}:{message?:string}){
 if(!message)return null;
 return <span role="alert" className="mt-1 inline-block rounded-lg bg-coral/25 px-2 py-1 text-sm font-bold">{message}</span>;
}

/** Question bank editing: search/filter, create, edit (with inline picture), delete. */
export default function QuestionsSection({onExpired}:{onExpired:()=>void}){
 const [queryInput,setQueryInput]=useState('');
 const [query,setQuery]=useState('');
 const [difficulty,setDifficulty]=useState('');
 const [category,setCategory]=useState('');
 const [page,setPage]=useState(1);
 const [data,setData]=useState<{items:VaultQuestionItem[];total:number;page:number;pages:number;categories:string[]}|null>(null);
 const [error,setError]=useState<string|null>(null);
 const [notice,setNotice]=useState<string|null>(null);
 const [busy,setBusy]=useState(false);
 const [confirmId,setConfirmId]=useState<number|null>(null);

 const [editorOpen,setEditorOpen]=useState(false);
 const [editingId,setEditingId]=useState<number|null>(null);
 const [form,setForm]=useState<FormState>(BLANK);
 const [errors,setErrors]=useState<Record<string,string>>({});
 const [formError,setFormError]=useState<string|null>(null);
 const [saving,setSaving]=useState(false);
 const [editorBusy,setEditorBusy]=useState(false);
 const editorRef=useRef<HTMLDivElement>(null);

 const load=useCallback(async()=>{
  setBusy(true);setError(null);
  try{setData(await vaultApi.questions({q:query,category,difficulty,page,limit:15}))}
  catch(err){
   if(isAuthError(err)){onExpired();return}
   setError(errText(err));
  }finally{setBusy(false)}
 },[query,category,difficulty,page,onExpired]);

 useEffect(()=>{void load()},[load]);

 const submitFilters=(e:FormEvent)=>{
  e.preventDefault();setPage(1);setQuery(queryInput.trim());
 };

 const openCreate=()=>{
  setEditingId(null);setForm(BLANK);setErrors({});setFormError(null);setEditorOpen(true);
  setNotice(null);
  requestAnimationFrame(()=>editorRef.current?.scrollIntoView({behavior:'smooth',block:'start'}));
 };

 const openEdit=async(id:number)=>{
  setEditingId(id);setForm(BLANK);setErrors({});setFormError(null);setEditorOpen(true);setNotice(null);
  setEditorBusy(true);
  requestAnimationFrame(()=>editorRef.current?.scrollIntoView({behavior:'smooth',block:'start'}));
  try{
   const {question}=await vaultApi.question(id);
   setForm({
    question:question.question,correctAnswer:question.correctAnswer,
    wrong:[question.incorrectAnswers[0]??'',question.incorrectAnswers[1]??'',question.incorrectAnswers[2]??''],
    category:question.category??'',difficulty:question.difficulty,
    explanation:question.explanation??'',hints:question.hints??'',
    image:question.image,imageAlt:question.imageAlt??'',
   });
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   setFormError(errText(err));
  }finally{setEditorBusy(false)}
 };

 const closeEditor=()=>{setEditorOpen(false);setEditingId(null);setErrors({});setFormError(null)};

 const set=(key:keyof FormState,value:FormState[keyof FormState])=>{
  setForm(prev=>({...prev,[key]:value}));
  setErrors(prev=>{if(!(key in prev))return prev;const next={...prev};delete next[key];return next});
 };

 const onFile=(e:ChangeEvent<HTMLInputElement>)=>{
  const file=e.target.files?.[0];
  e.target.value='';
  if(!file)return;
  if(file.size>1_450_000){
   setErrors(prev=>({...prev,image:'Picture is too large. Pick one under 1.4 MB.'}));
   return;
  }
  const reader=new FileReader();
  reader.onload=()=>{
   if(typeof reader.result==='string'){
    set('image',reader.result);
   }
  };
  reader.onerror=()=>setErrors(prev=>({...prev,image:'Could not read that picture. Try another one.'}));
  reader.readAsDataURL(file);
 };

 const save=async(e:FormEvent)=>{
  e.preventDefault();
  setFormError(null);
  const local:Record<string,string>={};
  if(form.question.trim().length<3)local.question='Write the question first.';
  if(!form.correctAnswer.trim())local.correctAnswer='Add the right answer.';
  form.wrong.forEach((value,index)=>{if(!value.trim())local.incorrectAnswers=`Wrong answer ${index+1} is empty.`});
  if(form.wrong.some(value=>!value.trim())||!form.correctAnswer.trim()){
   // specific messages already set above
  }
  setErrors(local);
  if(Object.keys(local).length>0)return;

  const payload:QuestionInput={
   question:form.question.trim(),correctAnswer:form.correctAnswer.trim(),
   incorrectAnswers:form.wrong.map(value=>value.trim()),
   category:form.category.trim()||null,difficulty:form.difficulty,
   explanation:form.explanation.trim()||null,hints:form.hints.trim()||null,
   image:form.image,imageAlt:form.image?form.imageAlt.trim()||null:null,
  };
  setSaving(true);
  try{
   if(editingId!==null){
    await vaultApi.updateQuestion(editingId,payload);
    setNotice(`Question #${editingId} updated.`);
   }else{
    const {question}=await vaultApi.createQuestion(payload);
    setNotice(`Question #${question.id} created.`);
   }
   closeEditor();
   await load();
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   const field=(err as VaultError).field;
   const message=errText(err);
   if(field&&field!=='form')setErrors({[field]:message});
   else setFormError(message);
  }finally{setSaving(false)}
 };

 const remove=async(id:number)=>{
  if(confirmId!==id){setConfirmId(id);return}
  setConfirmId(null);setError(null);setNotice(null);
  try{
   await vaultApi.deleteQuestion(id);
   if(editingId===id)closeEditor();
   setNotice(`Question #${id} deleted.`);
   await load();
  }catch(err){
   if(isAuthError(err)){onExpired();return}
   setError(errText(err));
  }
 };

 return(
  <div className="space-y-5">
   <Panel>
    <div className="flex flex-wrap items-start justify-between gap-3">
     <div>
      <h2 className="font-display text-2xl font-extrabold">Questions</h2>
      <p className="mt-1 text-ink/65">Edits go live for the next round. Players mid-game keep their current questions.</p>
     </div>
     <MiniBtn tone="lime" onClick={openCreate}><Plus size={16}/> New question</MiniBtn>
    </div>

    <form onSubmit={submitFilters} className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto_auto_auto]">
     <label>
      <span className="sr-only">Search questions</span>
      <input value={queryInput} onChange={e=>setQueryInput(e.target.value)} placeholder="Search question text, category or alt text" className={inputCls}/>
     </label>
     <label>
      <span className="sr-only">Filter by difficulty</span>
      <select value={difficulty} onChange={e=>{setDifficulty(e.target.value);setPage(1)}} className={inputCls}>
       <option value="">Any difficulty</option>
       {DIFFICULTIES.map(([value,label])=><option key={value} value={value}>{label}</option>)}
      </select>
     </label>
     <label>
      <span className="sr-only">Filter by category</span>
      <select value={category} onChange={e=>{setCategory(e.target.value);setPage(1)}} className={inputCls}>
       <option value="">Any category</option>
       {data?.categories.map(value=><option key={value} value={value}>{value}</option>)}
      </select>
     </label>
     <MiniBtn tone="ink" type="submit"><Search size={15}/> Search</MiniBtn>
    </form>

    {notice&&<div className="mt-3"><OkNote message={notice}/></div>}
    {error&&<div className="mt-3"><ErrorNote message={error}/></div>}
    {data&&<p className="mt-3 text-sm font-bold text-ink/50">{fmt(data.total)} matching question{data.total===1?'':'s'}</p>}
   </Panel>

   {editorOpen&&(
    <div ref={editorRef}>
     <Panel className="border-2 border-ink">
      <div className="flex items-start justify-between gap-3">
       <h2 className="font-display text-2xl font-extrabold">{editingId===null?'New question':`Edit question #${editingId}`}</h2>
       <MiniBtn onClick={closeEditor} aria-label="Close editor"><X size={16}/> Close</MiniBtn>
      </div>
      {editorBusy?<p className="mt-4 font-bold text-ink/60">Loading question…</p>:(
       <form onSubmit={save} noValidate className="mt-4 space-y-4">
        {formError&&<ErrorNote message={formError}/>}
        <label className="block">
         <span className={labelCls}>Question</span>
         <textarea aria-label="Question" value={form.question} onChange={e=>set('question',e.target.value)} rows={2} maxLength={500} className={inputCls}/>
         <FieldError message={errors.question}/>
        </label>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
         <label className="block">
          <span className={labelCls}>Correct answer</span>
          <input value={form.correctAnswer} onChange={e=>set('correctAnswer',e.target.value)} maxLength={200} className={inputCls}/>
          <FieldError message={errors.correctAnswer}/>
         </label>
         <label className="block">
          <span className={labelCls}>Category</span>
          <input value={form.category} onChange={e=>set('category',e.target.value)} list="vault-categories" maxLength={60} placeholder="e.g. Science" className={inputCls}/>
          <datalist id="vault-categories">{data?.categories.map(value=><option key={value} value={value}/>)}</datalist>
          <FieldError message={errors.category}/>
         </label>
        </div>
        <fieldset>
         <legend className={labelCls}>Three wrong answers</legend>
         <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {form.wrong.map((value,index)=>(
           <label key={index} className="block">
            <span className="sr-only">Wrong answer {index+1}</span>
            <input value={value} onChange={e=>{
             const next=[...form.wrong];next[index]=e.target.value;set('wrong',next);
            }} maxLength={200} placeholder={`Wrong answer ${index+1}`} className={inputCls}/>
           </label>
          ))}
         </div>
         <FieldError message={errors.incorrectAnswers}/>
        </fieldset>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_1fr]">
         <fieldset>
          <legend className={labelCls}>Difficulty</legend>
          <div className="flex gap-2">
           {DIFFICULTIES.map(([value,label])=>(
            <button key={value} type="button" aria-pressed={form.difficulty===value} onClick={()=>set('difficulty',value)} className={`min-h-11 flex-1 cursor-pointer rounded-full border-2 border-ink px-4 font-display font-extrabold transition ${form.difficulty===value?'bg-lime text-night':'bg-white text-ink hover:bg-cream'}`}>{label}</button>
           ))}
          </div>
          <FieldError message={errors.difficulty}/>
         </fieldset>
         <label className="block">
          <span className={labelCls}>Picture alt text</span>
          <input value={form.imageAlt} onChange={e=>set('imageAlt',e.target.value)} maxLength={200} placeholder="Describe the picture without giving the answer" className={inputCls}/>
          <FieldError message={errors.imageAlt}/>
         </label>
        </div>
        <label className="block">
         <span className={labelCls}>Explanation (shown after the answer)</span>
         <textarea aria-label="Explanation (shown after the answer)" value={form.explanation} onChange={e=>set('explanation',e.target.value)} rows={2} maxLength={1500} className={inputCls}/>
         <FieldError message={errors.explanation}/>
        </label>
        <label className="block">
         <span className={labelCls}>Hint (optional)</span>
         <textarea aria-label="Hint (optional)" value={form.hints} onChange={e=>set('hints',e.target.value)} rows={2} maxLength={1000} className={inputCls}/>
         <FieldError message={errors.hints}/>
        </label>
        <div>
         <span className={labelCls}>Picture (optional, inline, under 1.4 MB)</span>
         <div className="flex flex-wrap items-start gap-3">
          {form.image&&(
           <div className="relative">
            <img src={form.image} alt="Question picture preview" className="h-28 w-40 rounded-2xl border-2 border-ink/20 object-cover"/>
            <MiniBtn tone="coral" className="mt-2" onClick={()=>set('image',null)}><X size={14}/> Remove picture</MiniBtn>
           </div>
          )}
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border-2 border-ink bg-white px-4 py-2 font-display text-sm font-extrabold shadow-[0_4px_0_var(--c-ink)] transition hover:-translate-y-0.5 active:translate-y-0.5">
           <ImageIcon size={16}/> {form.image?'Replace picture':'Add picture'}
           <input type="file" accept="image/*" className="sr-only" onChange={onFile}/>
          </label>
         </div>
         <FieldError message={errors.image}/>
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
         <MiniBtn tone="lime" type="submit" disabled={saving}>{saving?'Saving…':editingId===null?'Create question':'Save changes'}</MiniBtn>
         <MiniBtn onClick={closeEditor} disabled={saving}>Cancel</MiniBtn>
        </div>
       </form>
      )}
     </Panel>
    </div>
   )}

   <Panel>
    {busy&&!data&&<p className="font-bold text-ink/60">Loading questions…</p>}
    {data&&data.items.length===0&&<Empty>No questions match these filters.</Empty>}
    <div className="space-y-2">
     {data?.items.map(item=>(
      <div key={item.id} className="rounded-2xl bg-cream px-4 py-3">
       <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
         <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-display font-black tabular-nums text-ink/50">#{item.id}</span>
          <Chip tone={item.difficulty==='hard'?'coral':item.difficulty==='medium'?'lav':'lime'}>{item.difficulty}</Chip>
          {item.category&&<Chip>{item.category}</Chip>}
          {item.hasImage&&<Chip tone="lav">Picture</Chip>}
         </div>
         <p className="mt-1 font-bold leading-snug">{item.question}</p>
         <p className="mt-1 text-sm text-ink/65">Right answer: <span className="font-bold text-ink">{item.correctAnswer}</span> · Wrong: {item.incorrectAnswers.join(', ')}</p>
        </div>
        <div className="flex flex-wrap gap-1.5 sm:shrink-0">
         <MiniBtn onClick={()=>void openEdit(item.id)}><Pencil size={14}/> Edit</MiniBtn>
         {confirmId===item.id?(
          <>
           <MiniBtn onClick={()=>setConfirmId(null)}>Cancel</MiniBtn>
           <MiniBtn tone="coral" onClick={()=>void remove(item.id)}>Delete for good</MiniBtn>
          </>
         ):(
          <MiniBtn tone="coral" onClick={()=>void remove(item.id)}><Trash2 size={14}/> Delete</MiniBtn>
         )}
        </div>
       </div>
      </div>
     ))}
    </div>
    {data&&<Pager page={data.page} pages={data.pages} onPage={setPage}/>}
   </Panel>
  </div>
 );
}



