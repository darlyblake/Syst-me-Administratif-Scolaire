"use client"

import { createContext, createElement, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react"
import { supabaseBrowser } from "@/lib/supabase/client"

export type ParentChild = { id:string; establishment_id:string; establishment_name?:string|null; establishment_short_name?:string|null; establishment_logo_url?:string|null; establishment_city?:string|null; student_number:string|null; first_name:string; last_name:string; birth_date:string|null; sex:string|null; phone:string|null; email:string|null; active:boolean; can_view_academic:boolean; can_view_finance:boolean; relationship:string|null; class_name?:string; class_id?:string; level_name?:string; level_code?:string; cycle_name?:string; enrollment_id?:string; academic_year_id?:string; academic_year_name?:string; academic_year_start?:string; academic_year_end?:string; payment_mode?:string; installment_count?:number; funding_source?:"family"|"state"|"other" }
export type ParentGrade = { id:string; student_id:string; score:number; comment:string|null; assessment_id:string; title?:string; assessment_date?:string; term?:string; max_score?:number; subject?:string }
export type ParentPayment = { id:string; enrollment_id:string; amount:number; payment_date:string; reference:string|null; method:string|null; notes:string|null; category?:string|null; payer_type?:string|null }
export type ParentAttendance = { id:string; student_id:string; attendance_date:string; status:string; reason:string|null; lesson_key:string|null; subject_id:string|null; created_at?:string|null }
export type ParentJustificationRequest = { id:string; attendance_id:string; student_id:string; reason:string; status:"pending"|"approved"|"rejected"|"cancelled"; reviewer_note:string|null; created_at:string; attachment_path?:string|null; attachment_name?:string|null; attachment_mime_type?:string|null; attachment_size_bytes?:number|null }
export type ParentNotification = { id:string; title:string; body:string; type:string; entity_type?:string|null; read_at:string|null; created_at:string }
export type ParentEvent = { id:string; establishment_id:string; title:string; description:string|null; event_type:string; starts_at:string; ends_at:string|null; location:string|null }
export type ParentPaymentSchedule = { id:string; enrollment_id:string; installment_number:number; label:string; due_date:string; amount_due:number; amount_paid:number; status:string; category:string|null; payer_type?:string|null; organization_id?:string|null; organization?:{name:string}|null }
export type ParentPaymentAllocation = { id:string; payment_id:string; payment_schedule_id:string; amount:number; created_at:string; payment_date?:string }
export type ParentEnrollmentOption = { id:string; enrollment_id:string; option_id:string; amount:number; name:string; description:string|null; option_type:string|null; required:boolean }
export type ParentTimetableSlot = { id:string; class_subject_id:string; subject_id?:string|null; day_of_week:number; starts_at:string; ends_at:string; room:string|null; class_id:string; subject:string; teacher_id:string|null; teacher_name:string }
export type ParentTimetableBreak = { id:string; establishment_id:string; academic_year_id:string; class_id:string; label:string; starts_at:string; ends_at:string }
export type ParentLesson = { id:string; timetable_slot_id:string; lesson_date:string; topic:string; content:string; activities:string|null; subject:string; class_id:string }
export type ParentHomework = { id:string; timetable_slot_id:string; class_id:string; subject_id:string; title:string; instructions:string; due_date:string|null; created_at:string; subject:string }
export type ParentSchoolDocumentRequest = { id: string; establishment_id: string; student_id: string; document_type: string; message: string | null; status: string; rejection_reason: string | null; created_at: string; updated_at: string }
export type ParentDocument = { id:string; publication_id:string; student_id:string; name:string; title:string; document_type:string; mime_type:string|null; size_bytes:number|null; created_at:string; published_at:string; storage_path:string; download_url?:string }
export type ClaimStudentInput = { studentId?:string; studentNumber?:string; birthDate?:string; fromQr?:boolean }


function useParentPortalState() {
  const refreshGeneration=useRef(0)
  const [loading,setLoading]=useState(true), [error,setError]=useState<string|null>(null)
  const [children,setChildren]=useState<ParentChild[]>([]), [grades,setGrades]=useState<ParentGrade[]>([]), [payments,setPayments]=useState<ParentPayment[]>([])
  const [attendance,setAttendance]=useState<ParentAttendance[]>([]), [justificationRequests,setJustificationRequests]=useState<ParentJustificationRequest[]>([])
  const [notifications,setNotifications]=useState<ParentNotification[]>([]), [events,setEvents]=useState<ParentEvent[]>([])
  const [paymentSchedules,setPaymentSchedules]=useState<ParentPaymentSchedule[]>([]), [paymentAllocations,setPaymentAllocations]=useState<ParentPaymentAllocation[]>([]), [enrollmentOptions,setEnrollmentOptions]=useState<ParentEnrollmentOption[]>([])
  const [timetable,setTimetable]=useState<ParentTimetableSlot[]>([]), [timetableBreaks,setTimetableBreaks]=useState<ParentTimetableBreak[]>([]), [lessons,setLessons]=useState<ParentLesson[]>([]), [homework,setHomework]=useState<ParentHomework[]>([]), [documents,setDocuments]=useState<ParentDocument[]>([]), [schoolDocumentRequests,setSchoolDocumentRequests]=useState<ParentSchoolDocumentRequest[]>([])

  const refresh=useCallback(async(options:{silent?:boolean}={})=>{
    const requestGeneration=++refreshGeneration.current
    const isCurrent=()=>requestGeneration===refreshGeneration.current
    if(!options.silent) setLoading(true)
    setError(null)
    try{
      const {data:authData,error:authError}=await supabaseBrowser.auth.getUser()
      if(!isCurrent()) return
      if(authError||!authData.user) throw new Error("Session parent introuvable.")
      const userId=authData.user.id

      // Les notifications appartiennent au compte parent, pas aux associations
      // d'enfants : elles doivent rester accessibles même sans enfant rattaché.
      const {data:notificationRows,error:notificationError}=await supabaseBrowser
        .from("notifications")
        .select("id,title,body,type,entity_type,read_at,created_at")
        .eq("recipient_user_id",userId)
        .order("created_at",{ascending:false})
        .limit(50)
      if(!isCurrent()) return
      if(notificationError) console.warn("Parent notifications query:",notificationError)
      else setNotifications(notificationRows??[])

      // Source de vérité des enfants : Edge Function authentifiée.
      // Le serveur vérifie le compte parent et lit uniquement ses associations.
      const {data:linkedData,error:linkedError}=await supabaseBrowser.functions.invoke("get-parent-children")
      if(!isCurrent()) return
      if(linkedError) throw linkedError
      const linkedChildren=Array.isArray(linkedData?.children) ? linkedData.children as ParentChild[] : []
      // Afficher d'abord les associations confirmées par le serveur. Les requêtes
      // secondaires (notes, paiements, classes) ne doivent jamais masquer les enfants.
      setChildren(linkedChildren)
      const studentIds=linkedChildren.map(x=>x.id)
      const establishmentIds=Array.isArray(linkedData?.establishment_ids)
        ? linkedData.establishment_ids as string[]
        : [...new Set(linkedChildren.map(x=>x.establishment_id))]
      const linkMap=new Map(linkedChildren.map(x=>[x.id,x]))
      if(!studentIds.length){
        // La réponse serveur est la source de vérité. Ne jamais réafficher
        // une ancienne liste locale : elle peut appartenir à un autre compte parent.
        setChildren([])
        setGrades([])
        setPayments([])
        setAttendance([])
        setJustificationRequests([])
        setEvents([])
        setPaymentSchedules([])
        setPaymentAllocations([])
        setEnrollmentOptions([])
        setTimetable([])
        setTimetableBreaks([])
        setLessons([])
        setHomework([])
        setDocuments([])
        setSchoolDocumentRequests([])
        return
      }

      const {data:er,error:enrollmentError}=await supabaseBrowser.from("enrollments").select("id,student_id,class_id,status,tuition_plan_id,academic_year_id,funding_source").in("student_id",studentIds).eq("status","active").limit(200)
      if(!isCurrent()) return
      if(enrollmentError) throw enrollmentError
      const enrollments=er??[]
      const classIds=[...new Set(enrollments.map(x=>x.class_id).filter(Boolean))]
      const {data:classRows,error:classError}=classIds.length
        ?await supabaseBrowser.from("school_classes").select("id,name,grade_level_id").in("id",classIds)
        :{data:[],error:null}
      if(!isCurrent()) return
      if(classError) throw classError

      const classMap=new Map((classRows??[]).map(x=>[x.id,x]))
      const enrollmentMap=new Map(enrollments.map(x=>[x.student_id,x]))
      const enrollmentStudentMap=new Map(enrollments.map(x=>[x.id,x.student_id]))

      const academicYearIds=[...new Set(enrollments.map(x=>x.academic_year_id).filter(Boolean))]
      const {data:academicYears,error:academicYearsError}=academicYearIds.length
        ?await supabaseBrowser.from("academic_years").select("id,name,start_date,end_date").in("id",academicYearIds)
        :{data:[],error:null}
      if(!isCurrent()) return
      if(academicYearsError) throw academicYearsError
      const academicYearMap=new Map((academicYears??[]).map(x=>[x.id,x.name]))

      const gradeLevelIds=[...new Set((classRows??[]).map(x=>x.grade_level_id).filter(Boolean))]
      const {data:gradeLevels,error:gradeLevelsError}=gradeLevelIds.length
        ?await supabaseBrowser.from("grade_levels").select("id,name,code,cycle_id").in("id",gradeLevelIds)
        :{data:[],error:null}
      if(!isCurrent()) return
      if(gradeLevelsError) throw gradeLevelsError

      const cycleIds=[...new Set((gradeLevels??[]).map(x=>x.cycle_id).filter(Boolean))]
      const {data:cycles,error:cyclesError}=cycleIds.length
        ?await supabaseBrowser.from("education_cycles").select("id,name").in("id",cycleIds)
        :{data:[],error:null}
      if(!isCurrent()) return
      if(cyclesError) throw cyclesError

      const gradeMap=new Map((gradeLevels??[]).map(x=>[x.id,x]))
      const cycleMap=new Map((cycles??[]).map(x=>[x.id,x.name]))

      const tuitionPlanIds=[...new Set(enrollments.map(x=>x.tuition_plan_id).filter(Boolean))]
      const {data:tuitionPlans,error:tuitionPlansError}=tuitionPlanIds.length
        ?await supabaseBrowser.from("tuition_plans").select("id,grade_level_id,academic_year_id,payment_mode,installment_count,annual_tuition").in("id",tuitionPlanIds)
        :{data:[],error:null}
      if(!isCurrent()) return
      if(tuitionPlansError) throw tuitionPlansError

      const tuitionPlanMap=new Map((tuitionPlans??[]).map(x=>[x.id,x]))
      const fallbackPairs=enrollments
        .filter(e=>!e.tuition_plan_id)
        .map(e=>({gradeLevelId:classMap.get(e.class_id)?.grade_level_id,academicYearId:e.academic_year_id}))
        .filter(x=>x.gradeLevelId&&x.academicYearId)

      const fallbackResults=await Promise.all(
        fallbackPairs.map(pair=>supabaseBrowser.from("tuition_plans").select("id,grade_level_id,academic_year_id,payment_mode,installment_count,annual_tuition").eq("grade_level_id",pair.gradeLevelId).eq("academic_year_id",pair.academicYearId).eq("active",true).limit(1))
      )
      if(!isCurrent()) return
      for(const result of fallbackResults) if(result.error) throw result.error
      const fallbackPlans=fallbackResults.flatMap(result=>result.data??[])
      const allTuitionPlans=[...(tuitionPlans??[]),...fallbackPlans]
      const tuitionPlanByLevelYear=new Map(allTuitionPlans.map(plan=>[`${plan.grade_level_id}:${plan.academic_year_id}`,plan]))

      const resolvedChildren=linkedChildren.map(s=>{
        const enrollment=enrollmentMap.get(s.id)
        const schoolClass=enrollment?.class_id?classMap.get(enrollment.class_id):undefined
        const level=schoolClass?.grade_level_id?gradeMap.get(schoolClass.grade_level_id):undefined
        const plan=enrollment?.tuition_plan_id
          ?tuitionPlanMap.get(enrollment.tuition_plan_id)
          :(schoolClass?.grade_level_id&&enrollment?.academic_year_id
            ?tuitionPlanByLevelYear.get(`${schoolClass.grade_level_id}:${enrollment.academic_year_id}`)
            :undefined)

        return {
          ...s,
          class_id:enrollment?.class_id??s.class_id,
          class_name:schoolClass?.name??s.class_name,
          level_name:level?.name??s.level_name,
          level_code:level?.code??s.level_code,
          cycle_name:level?.cycle_id?cycleMap.get(level.cycle_id)??s.cycle_name:s.cycle_name,
          enrollment_id:enrollment?.id??s.enrollment_id,
          funding_source:enrollment?.funding_source??s.funding_source,
          academic_year_id:enrollment?.academic_year_id??s.academic_year_id,
          academic_year_name:enrollment?.academic_year_id?academicYearMap.get(enrollment.academic_year_id)??s.academic_year_name:s.academic_year_name,
          academic_year_start:enrollment?.academic_year_id?(academicYears??[]).find(y=>y.id===enrollment.academic_year_id)?.start_date:undefined,
          academic_year_end:enrollment?.academic_year_id?(academicYears??[]).find(y=>y.id===enrollment.academic_year_id)?.end_date:undefined,
          payment_mode:plan?.payment_mode??s.payment_mode,
          installment_count:plan?.installment_count??s.installment_count,
        }
      })
      if(!isCurrent()) return
      setChildren(resolvedChildren)

      // Les informations des enfants sont indépendantes du reste du portail.
      // Ne pas bloquer leur affichage si une requête secondaire échoue.
      try{
      const {data:gradeRows,error:gradeError}=await supabaseBrowser.from("grades").select("id,student_id,score,comment,assessment_id,created_at").in("student_id",studentIds).order("created_at",{ascending:false}).limit(500)
      if(!isCurrent()) return
      if(gradeError) console.warn("Parent grades query:", gradeError)
      const assessmentIds=[...new Set((gradeRows??[]).map(g=>g.assessment_id).filter(Boolean))]
      const {data:assessmentRows,error:assessmentError}=assessmentIds.length
        ?await supabaseBrowser.from("assessments").select("id,title,assessment_date,term,max_score,subject_id").in("id",assessmentIds)
        :{data:[],error:null}
      if(!isCurrent()) return
      if(assessmentError) console.warn("Parent assessments query:", assessmentError)
      const asr={data:assessmentRows??[],error:null}
      const subjectIds=[...new Set((asr.data??[]).map(x=>x.subject_id).filter(Boolean))]
      const subr=subjectIds.length?await supabaseBrowser.from("subjects").select("id,name").in("id",subjectIds):{data:[],error:null}
      if(!isCurrent()) return
      if(subr.error) console.warn("Parent subjects query:", subr.error)
      const assessmentMap=new Map((asr.data??[]).map(x=>[x.id,x])), subjectMap=new Map((subr.data??[]).map(x=>[x.id,x.name]))

      const [gr,ar,jr,ev]=await Promise.all([
        Promise.resolve({data:gradeRows,error:null}),
        (async()=>{
          const pageSize=1000
          const all:any[]=[]
          for(let offset=0;offset<10000;offset+=pageSize){
            const page=await supabaseBrowser.from("attendance_records")
              .select("id,student_id,attendance_date,status,reason,lesson_key,subject_id,created_at")
              .in("student_id",studentIds)
              .order("attendance_date",{ascending:false})
              .range(offset,offset+pageSize-1)
            if(page.error) return {data:null,error:page.error}
            all.push(...(page.data??[]))
            if((page.data??[]).length<pageSize) break
          }
          return {data:all,error:null}
        })(),
        supabaseBrowser.from("attendance_justification_requests").select("id,attendance_id,student_id,reason,status,reviewer_note,created_at,attachment_path,attachment_name,attachment_mime_type,attachment_size_bytes").order("created_at",{ascending:false}).limit(200),
        establishmentIds.length?supabaseBrowser.from("school_events").select("id,establishment_id,title,description,event_type,starts_at,ends_at,location").in("establishment_id",establishmentIds).order("starts_at").limit(100):Promise.resolve({data:[],error:null})
      ])
      if(!isCurrent()) return
      setGrades((gr.data??[]).filter(g=>linkMap.get(g.student_id)?.can_view_academic).map(g=>{const a=assessmentMap.get(g.assessment_id);return {...g,score:Number(g.score),title:a?.title,assessment_date:a?.assessment_date,term:a?.term,max_score:a?.max_score?Number(a.max_score):undefined,subject:a?.subject_id?subjectMap.get(a.subject_id):undefined}}))
      const financeEnrollments=enrollments.filter(e=>linkMap.get(e.student_id)?.can_view_finance), financeEnrollmentIds=financeEnrollments.map(e=>e.id), academicClassIds=enrollments.filter(e=>linkMap.get(e.student_id)?.can_view_academic).map(e=>e.class_id).filter(Boolean)
      const paymentsR=financeEnrollmentIds.length?await supabaseBrowser.from("payments").select("id,enrollment_id,amount,payment_date,reference,method,notes,category,payer_type").in("enrollment_id",financeEnrollmentIds).order("payment_date",{ascending:false}).limit(500):{data:[],error:null}
      if(!isCurrent()) return
      if(paymentsR.error) console.warn("Parent payments query:", paymentsR.error)
      const paymentIds=(paymentsR.data??[]).map(x=>x.id)
      const [psr,par,eor,tsr,tbr,tlr,thr,pdr,sdr]=await Promise.all([
        financeEnrollmentIds.length?supabaseBrowser.from("payment_schedules").select("id,enrollment_id,installment_number,label,due_date,amount_due,amount_paid,status,category,payer_type,organization_id,organization:sponsoring_organizations(name)").in("enrollment_id",financeEnrollmentIds).order("due_date"):Promise.resolve({data:[],error:null}),
        paymentIds.length?supabaseBrowser.from("payment_allocations").select("id,payment_id,payment_schedule_id,amount,created_at").in("payment_id",paymentIds):Promise.resolve({data:[],error:null}),
        financeEnrollmentIds.length?supabaseBrowser.from("enrollment_options").select("id,enrollment_id,option_id,amount").in("enrollment_id",financeEnrollmentIds):Promise.resolve({data:[],error:null}),
        // Emploi du temps : filtre directement par class_id (connus depuis les enrollments)
        // + JOIN inline avec class_subjects pour récupérer subject_id et teacher_id en une seule requête
        // Cela évite la dépendance à csMap (qui était vide si la RLS sur class_subjects bloquait)
        academicClassIds.length && academicYearIds.length
          ? supabaseBrowser
              .from("timetable_slots")
              .select("id,class_subject_id,academic_year_id,day_of_week,starts_at,ends_at,room,class_subjects!inner(class_id,subject_id,teacher_id,subjects!inner(id,name),teachers(first_name,last_name))")
              .in("class_subjects.class_id", academicClassIds)
              .in("academic_year_id", academicYearIds)
              .order("day_of_week")
              .order("starts_at")
          : Promise.resolve({data:[],error:null}),
        academicClassIds.length && academicYearIds.length
          ? supabaseBrowser.from("class_breaks")
              .select("id,establishment_id,academic_year_id,class_id,label,starts_at,ends_at")
              .in("class_id", academicClassIds)
              .in("academic_year_id", academicYearIds)
              .order("starts_at")
          : Promise.resolve({data:[],error:null}),
        academicClassIds.length?supabaseBrowser.from("teacher_lesson_entries").select("id,timetable_slot_id,lesson_date,topic,content,activities").in("establishment_id",establishmentIds).order("lesson_date",{ascending:false}).limit(300):Promise.resolve({data:[],error:null}),
        academicClassIds.length?supabaseBrowser.from("teacher_homework").select("id,timetable_slot_id,class_id,subject_id,title,instructions,due_date,created_at").in("class_id",academicClassIds).eq("active",true).order("due_date").limit(300):Promise.resolve({data:[],error:null}),
        (supabaseBrowser as any).rpc("get_parent_published_documents"),
        supabaseBrowser.from("school_document_requests").select("id,establishment_id,student_id,document_type,message,status,rejection_reason,created_at,updated_at").in("student_id",studentIds).order("created_at",{ascending:false}).limit(200)
      ])
      if(!isCurrent()) return
      for(const [name,r] of [["payment_schedules",psr],["payment_allocations",par],["enrollment_options",eor],["timetable",tsr],["class_breaks",tbr],["lessons",tlr],["homework",thr],["documents",pdr],["school_document_requests",sdr]] as const) if(r.error) console.warn("Parent "+name+" query:",r.error)
      const optionIds=[...new Set((eor.data??[]).map(x=>x.option_id).filter(Boolean))]
      const optionRows=optionIds.length?await supabaseBrowser.from("student_options").select("id,name,description,option_type,required").in("id",optionIds):{data:[],error:null}
      if(!isCurrent()) return
      if(optionRows.error) console.warn("Parent student options query:", optionRows.error)
      setEnrollmentOptions((eor.data??[]).map(x=>({
        id:x.id,
        enrollment_id:x.enrollment_id,
        option_id:x.option_id,
        amount:Number(x.amount),
        name:(optionRows.data??[]).find(option=>option.id===x.option_id)?.name??"Option",
        description:(optionRows.data??[]).find(option=>option.id===x.option_id)?.description??null,
        option_type:(optionRows.data??[]).find(option=>option.id===x.option_id)?.option_type??null,
        required:Boolean((optionRows.data??[]).find(option=>option.id===x.option_id)?.required),
      })))
      // slotRows contient déjà class_subjects grâce au !inner join dans la requête
      // On construit csMap depuis ces données embarquées (plus fiable que la requête séparée)
      const slotRows=(tsr.data??[]) as any[]
      // csMap depuis les données embarquées dans chaque slot row
      const embeddedCsMap=new Map(slotRows.map(x=>[x.class_subject_id, x.class_subjects as {class_id:string;subject_id:string;teacher_id:string|null}|undefined]))
      // Garder la requête class_subjects séparée uniquement pour les slots si nécessaire (fallback)
      const csIds=[...new Set(slotRows.filter(x=>!x.class_subjects).map((x:any)=>x.class_subject_id))]
      const hwSubjectIds=[...new Set((thr.data??[]).map(x=>x.subject_id))]
      const timetableSubjectIds=[...new Set(slotRows.map((x:any)=>x.class_subjects?.subject_id).filter(Boolean))]
      const allSubjectIds=[...new Set([...subjectIds,...hwSubjectIds,...timetableSubjectIds])]
      const [csr,tsubr]=await Promise.all([
        csIds.length?supabaseBrowser.from("class_subjects").select("id,class_id,subject_id,teacher_id").in("id",csIds):Promise.resolve({data:[],error:null}),
        allSubjectIds.length?supabaseBrowser.from("subjects").select("id,name").in("id",allSubjectIds):Promise.resolve({data:[],error:null})
      ])
      if(!isCurrent()) return
      for(const [name,r] of [["class_subjects",csr],["subjects",tsubr]] as const) if(r.error) console.warn("Parent "+name+" query:",r.error)
      // Fusionner : données embarquées en priorité, fallback sur requête séparée
      const fallbackCsMap=new Map((csr.data??[]).map(x=>[x.id,x]))
      const csMap=new Map(slotRows.map((x:any)=>[x.class_subject_id, x.class_subjects ?? fallbackCsMap.get(x.class_subject_id)]))
      const names=new Map((tsubr.data??[]).map(x=>[x.id,x.name]))
      const visibleSlots=slotRows.filter(s=>academicClassIds.includes((csMap.get(s.class_subject_id) as any)?.class_id??"")), visibleSlotIds=new Set(visibleSlots.map((s:any)=>s.id))
      setTimetable(visibleSlots.map((s:any)=>{const cs=csMap.get(s.class_subject_id) as any;return {...s,class_id:cs?.class_id??"",subject_id:cs?.subject_id??null,subject:cs?.subjects?.name??(cs?.subject_id?names.get(cs.subject_id):null)??"Matière",teacher_id:cs?.teacher_id??null,teacher_name:[cs?.teachers?.first_name,cs?.teachers?.last_name].filter(Boolean).join(" ")||"Enseignant"}}))
      setTimetableBreaks((tbr.data??[]).filter((item:any)=>academicClassIds.includes(item.class_id)).map((item:any)=>({...item,starts_at:String(item.starts_at).slice(0,5),ends_at:String(item.ends_at).slice(0,5)})))
      setLessons((tlr.data??[]).filter(x=>visibleSlotIds.has(x.timetable_slot_id)).map(x=>{const slot=slotRows.find(s=>s.id===x.timetable_slot_id),cs=slot?csMap.get(slot.class_subject_id):undefined;return {...x,subject:cs?.subjects?.name??(cs?.subject_id?names.get(cs.subject_id):null)??"Matière",class_id:cs?.class_id??""}}))
      setHomework((thr.data??[]).filter(x=>academicClassIds.includes(x.class_id)).map(x=>({...x,subject:names.get(x.subject_id)??"Matière"})))
      setPayments((paymentsR.data??[]).filter(p=>enrollmentStudentMap.has(p.enrollment_id)).map(p=>({...p,amount:Number(p.amount)})))
      setPaymentSchedules((psr.data??[]).map(x=>({...x,amount_due:Number(x.amount_due),amount_paid:Number(x.amount_paid)})))
      setPaymentAllocations((par.data??[]).map(x=>({...x,amount:Number(x.amount),payment_date:(paymentsR.data??[]).find(p=>p.id===x.payment_id)?.payment_date})))
      setAttendance((ar.data??[]).filter(x=>linkMap.get(x.student_id)?.can_view_academic))
      setJustificationRequests((jr.data??[]) as ParentJustificationRequest[])
      setEvents(ev.data??[])

      // Les documents sont secondaires : une erreur de document/storage ne doit jamais masquer
      // les paiements, la présence ou l'emploi du temps déjà récupérés.
      try {
        // La fonction sécurisée renvoie les publications du parent et les métadonnées
        // du fichier dans une seule requête, sans dépendre de la politique SELECT
        // indépendante de la table documents (qui pouvait masquer la publication).
        if (pdr.error) throw pdr.error
        const docs:ParentDocument[]=[]
        for(const d of pdr.data??[]){
          if(!linkMap.get(d.student_id)?.can_view_academic) continue
          let url:string|undefined
          if(d.storage_path){
            const signed=await supabaseBrowser.storage.from("school-documents").createSignedUrl(d.storage_path,300)
            if(!signed.error) url=signed.data.signedUrl
            else console.warn("Parent document signed URL:",{documentId:d.document_id,error:signed.error})
          }
          docs.push({
            id:d.document_id,
            publication_id:d.publication_id,
            student_id:d.student_id,
            name:d.name,
            title:d.title_override??d.name,
            document_type:d.document_type,
            mime_type:d.mime_type??null,
            size_bytes:d.size_bytes==null?null:Number(d.size_bytes),
            created_at:d.created_at,
            published_at:d.published_at,
            storage_path:d.storage_path,
            download_url:url
          })
        }
        if(!isCurrent()) return
        setDocuments(docs)
      } catch(documentCause) {
        if(!isCurrent()) return
        console.warn("Parent portal documents error:",documentCause)
        setDocuments([])
      }
      try {
        setSchoolDocumentRequests((sdr.data??[]) as ParentSchoolDocumentRequest[])
      } catch(requestCause) {
        console.warn("Parent school document requests error:", requestCause)
        setSchoolDocumentRequests([])
      }
      } catch(secondaryCause){
        console.warn("Parent portal secondary data error:",secondaryCause)
      }
    }catch(cause){if(!isCurrent()) return;console.error("Parent portal error:",cause);setError(cause instanceof Error?cause.message:"Impossible de charger vos informations.")}
    finally{if(isCurrent()&&!options.silent) setLoading(false)}
  },[])

  const claimChild=useCallback(async(input:ClaimStudentInput)=>{
    const studentNumber=input.studentNumber?.trim(),studentId=input.studentId?.trim(),birthDate=input.birthDate?.trim()
    if((!studentNumber&&!studentId)||(!input.fromQr&&!birthDate))throw new Error("L'identifiant et la date de naissance sont obligatoires en saisie manuelle.")
    const {data,error}=await supabaseBrowser.functions.invoke("claim-student",{body:{student_id:studentId||undefined,student_number:studentNumber||undefined,birth_date:birthDate||undefined,from_qr:input.fromQr===true}})
    if(error)throw error
    if(!data?.linked||!data?.student?.id)throw new Error("Le rattachement de l'élève n'a pas été confirmé.")
    const linkedStudent=data.student as {id:string;establishment_id:string;student_number:string|null;first_name:string;last_name:string}
    await refresh({silent:true})
    setChildren(current=>{
      const existing=current.find(child=>child.id===linkedStudent.id)
      const next=existing ? current : [...current,{id:linkedStudent.id,establishment_id:linkedStudent.establishment_id,student_number:linkedStudent.student_number??null,first_name:linkedStudent.first_name,last_name:linkedStudent.last_name,birth_date:birthDate,sex:null,phone:null,email:null,active:true,can_view_academic:true,can_view_finance:true,relationship:"Parent"}]
      return next
    })
    return data
  },[refresh])
  const unclaimChild=useCallback(async(studentId:string)=>{const {data,error}=await supabaseBrowser.rpc("unclaim_student",{p_student_id:studentId.trim()});if(error)throw error;if(data!==true)throw new Error("Cette association n'est plus active ou n'appartient pas à votre compte.");setChildren(c=>c.filter(x=>x.id!==studentId));return true},[])
  const requestAttendanceJustification=useCallback(async(a:ParentAttendance,reason:string)=>{const r=reason.trim();const child=children.find(x=>x.id===a.student_id);if(r.length<3||r.length>2000)throw new Error("Le motif doit contenir entre 3 et 2000 caractères.");if(!child?.can_view_academic)throw new Error("Vous n'êtes pas autorisé à justifier cette absence.");const {data:u,error:ue}=await supabaseBrowser.auth.getUser();if(ue||!u.user)throw new Error("Session parent introuvable.");const {data,error}=await supabaseBrowser.from("attendance_justification_requests").insert({attendance_id:a.id,student_id:a.student_id,establishment_id:child.establishment_id,parent_user_id:u.user.id,reason:r}).select("id,attendance_id,student_id,reason,status,reviewer_note,created_at").single();if(error)throw error;setJustificationRequests(c=>[data as ParentJustificationRequest,...c]);return data},[children])
  const cancelAttendanceJustification=useCallback(async(id:string)=>{const {error}=await supabaseBrowser.from("attendance_justification_requests").update({status:"cancelled"}).eq("id",id).eq("status","pending");if(error)throw error;setJustificationRequests(c=>c.map(x=>x.id===id?{...x,status:"cancelled"}:x))},[])
  const markNotificationRead=useCallback(async(id:string)=>{const {data:u,error:ue}=await supabaseBrowser.auth.getUser();if(ue||!u.user)throw new Error("Session parent introuvable.");const now=new Date().toISOString();const {error}=await supabaseBrowser.from("notifications").update({read_at:now}).eq("id",id).eq("recipient_user_id",u.user.id);if(error)throw error;setNotifications(c=>c.map(x=>x.id===id?{...x,read_at:now}:x))},[])
  const markAllNotificationsRead=useCallback(async()=>{const {data:u,error:ue}=await supabaseBrowser.auth.getUser();if(ue||!u.user)throw new Error("Session parent introuvable.");const now=new Date().toISOString();const {error}=await supabaseBrowser.from("notifications").update({read_at:now}).eq("recipient_user_id",u.user.id).is("read_at",null);if(error)throw error;setNotifications(c=>c.map(x=>x.read_at?x:{...x,read_at:now}))},[])
  const resetPortal=useCallback(()=>{
    // Invalider immédiatement tout chargement lancé sous l’ancienne session.
    refreshGeneration.current+=1
    setLoading(false)
    setError(null)
    setChildren([])
    setGrades([])
    setPayments([])
    setAttendance([])
    setJustificationRequests([])
    setNotifications([])
    setEvents([])
    setPaymentSchedules([])
    setPaymentAllocations([])
    setEnrollmentOptions([])
    setTimetable([])
    setTimetableBreaks([])
    setLessons([])
    setHomework([])
    setDocuments([])
    setSchoolDocumentRequests([])
  },[])

  useEffect(()=>{
    void refresh()

    let disposed=false
    let refreshTimer: ReturnType<typeof setTimeout> | null = null
    let liveChannel: ReturnType<typeof supabaseBrowser.channel> | null = null
    const scheduleRefresh=()=>{
      if(disposed) return
      if(refreshTimer) clearTimeout(refreshTimer)
      refreshTimer=setTimeout(()=>{ void refresh({silent:true}) },350)
    }

    void supabaseBrowser.auth.getUser().then(({data})=>{
      const user=data.user
      if(!user||disposed) return

      let channel=supabaseBrowser.channel(`parent-portal-live:${user.id}`)
      const liveTables=[
        "attendance_records",
        "attendance_justification_requests",
        "administrative_exclusions",
        "course_exclusions",
        "grades",
        "assessments",
        "payments",
        "payment_schedules",
        "payment_allocations",
        "timetable_slots",
        "class_breaks",
        "teacher_lesson_entries",
        "teacher_homework",
        "school_events",
        "school_document_requests",
        "enrollments",
        "enrollment_options",
        "class_subjects",
        "student_options",
        "parent_document_publications",
        "documents",
        "student_guardians",
        "students",
      ]
      for(const table of liveTables){
        channel=channel.on("postgres_changes",{event:"*",schema:"public",table},scheduleRefresh)
      }
      channel=channel
        .on("postgres_changes",{event:"INSERT",schema:"public",table:"notifications",filter:`recipient_user_id=eq.${user.id}`},payload=>{
          const notification=payload.new as ParentNotification
          setNotifications(current=>{
            const next=[notification,...current.filter(item=>item.id!==notification.id)]
            return next.sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)).slice(0,50)
          })
          scheduleRefresh()
        })
        .on("postgres_changes",{event:"UPDATE",schema:"public",table:"notifications",filter:`recipient_user_id=eq.${user.id}`},payload=>{
          const notification=payload.new as ParentNotification
          setNotifications(current=>{
            const exists=current.some(item=>item.id===notification.id)
            const next=exists?current.map(item=>item.id===notification.id?notification:item):[notification,...current]
            return next.sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)).slice(0,50)
          })
        })
        .subscribe()
      liveChannel=channel
    })

    let observedUserId: string | null = null
    const {data:{subscription}}=supabaseBrowser.auth.onAuthStateChange((event,session)=>{
      const nextUserId=session?.user?.id??null
      if(event==="SIGNED_OUT"||!nextUserId){
        observedUserId=null
        resetPortal()
        return
      }
      if(event==="SIGNED_IN"&&observedUserId!==nextUserId){
        // Ne jamais conserver les données du parent précédent pendant un changement de compte.
        resetPortal()
        setLoading(true)
      }
      observedUserId=nextUserId
      if(event==="SIGNED_IN"||event==="TOKEN_REFRESHED"||event==="USER_UPDATED"){
        window.setTimeout(()=>void refresh({silent:true}),0)
      }
    })
    return ()=>{
      disposed=true
      if(refreshTimer) clearTimeout(refreshTimer)
      subscription.unsubscribe()
      if(liveChannel) void supabaseBrowser.removeChannel(liveChannel)
    }
  },[refresh,resetPortal])
  return {loading,error,refresh,children,grades,payments,attendance,justificationRequests,notifications,events,paymentSchedules,paymentAllocations,enrollmentOptions,timetable,timetableBreaks,lessons,homework,documents,schoolDocumentRequests,claimChild,unclaimChild,requestAttendanceJustification,cancelAttendanceJustification,markNotificationRead,markAllNotificationsRead}
}


// Une seule instance du portail parent est partagée par toutes les pages.
// Cela évite que chaque navigation recrée un état enfants vide.
const ParentPortalContext = createContext<ReturnType<typeof useParentPortalState> | null>(null)

export function ParentPortalProvider({ children }: { children: ReactNode }) {
  const portal = useParentPortalState()
  return createElement(ParentPortalContext.Provider, { value: portal }, children)
}

export function useParentPortal() {
  const context = useContext(ParentPortalContext)
  if (!context) throw new Error("useParentPortal doit être utilisé dans ParentPortalProvider.")
  return context
}
