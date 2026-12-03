import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/supabaseUser';
import { hasSupabaseAdminConfig, supabaseAdmin } from '@/lib/supabaseAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const MANAGER_ROLES = ['administrator', 'platform_owner', 'department_manager'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function access(request: NextRequest) {
  const userId = await getAuthenticatedUserId(request);
  if (!userId || !hasSupabaseAdminConfig()) return null;
  const roles = await supabaseAdmin<{ role: string }[]>(`user_roles?user_id=eq.${userId}&select=role`);
  return { userId, manager: roles.some((row) => MANAGER_ROLES.includes(row.role)) };
}

export async function GET(request: NextRequest) {
  const actor = await access(request);
  if (!actor) return NextResponse.json({ error: 'Sign in to access the Academy.' }, { status: 401 });
  try {
    const visibility = actor.manager ? '' : '&status=eq.published';
    const courses = await supabaseAdmin<Record<string, unknown>[]>(`rp_academy_courses?select=id,code,title,description,level,status,created_at&order=created_at.desc${visibility}`);
    const ids = courses.map((course) => String(course.id));
    const [modules, enrollments, cohorts] = await Promise.all([
      ids.length ? supabaseAdmin<Record<string, unknown>[]>(`rp_academy_modules?course_id=in.(${ids.join(',')})&select=id,course_id,title,description,sort_order&order=sort_order.asc`) : Promise.resolve([]),
      supabaseAdmin<Record<string, unknown>[]>(`rp_academy_enrollments?user_id=eq.${actor.userId}&select=id,cohort_id,status,enrolled_at`),
      supabaseAdmin<Record<string, unknown>[]>(`rp_academy_cohorts?select=id,name,course_id,capacity,status,starts_at,ends_at&status=in.(open,active,planned)&order=starts_at.asc`),
    ]);
    const moduleIds = modules.map((module) => String(module.id));
    const lessons = moduleIds.length ? await supabaseAdmin<Record<string, unknown>[]>(`rp_academy_lessons?module_id=in.(${moduleIds.join(',')})&select=id,module_id,title,lesson_type,content,resource_url,sort_order,estimated_minutes,published&order=sort_order.asc`) : [];
    const progress = await supabaseAdmin<Record<string, unknown>[]>(`rp_academy_lesson_progress?user_id=eq.${actor.userId}&select=lesson_id,status,completed_at,updated_at`);
    const progressByLesson = new Map(progress.map((item) => [String(item.lesson_id), item]));
    return NextResponse.json({
      courses: courses.map((course) => ({
        ...course,
        modules: modules.filter((module) => module.course_id === course.id).map((module) => ({
          ...module,
          lessons: lessons.filter((lesson) => lesson.module_id === module.id && (actor.manager || lesson.published === true))
            .map((lesson) => ({ ...lesson, progress: progressByLesson.get(String(lesson.id)) ?? null })),
        })),
      })),
      enrollments,
      cohorts: actor.manager ? cohorts : cohorts.filter((cohort) => cohort.status === 'open'),
      permissions: { canManage: actor.manager },
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Academy load failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'Academy data is unavailable. Confirm the Academy migrations have been applied.' }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const actor = await access(request);
  if (!actor) return NextResponse.json({ error: 'Sign in to use the Academy.' }, { status: 401 });
  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; }
  catch { return NextResponse.json({ error: 'A valid JSON body is required.' }, { status: 400 }); }
  const action = typeof body.action === 'string' ? body.action : '';
  try {
    if (action === 'create_course') {
      if (!actor.manager) return NextResponse.json({ error: 'Academy manager permission required.' }, { status: 403 });
      const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      const description = typeof body.description === 'string' ? body.description.trim().slice(0,5000) : '';
      const level = ['foundation','intermediate','advanced'].includes(String(body.level)) ? body.level : 'foundation';
      if (!/^[A-Z0-9_-]{2,60}$/.test(code) || title.length < 3 || title.length > 180) return NextResponse.json({ error: 'Enter a valid course code and title.' }, { status: 400 });
      const rows = await supabaseAdmin<Record<string, unknown>[]>('rp_academy_courses', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ code, title, description, level, created_by: actor.userId }) });
      return NextResponse.json({ course: rows[0] }, { status: 201 });
    }
    if (action === 'create_module' || action === 'create_lesson') {
      if (!actor.manager) return NextResponse.json({ error: 'Academy manager permission required.' }, { status: 403 });
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      if (title.length < 2 || title.length > 180) return NextResponse.json({ error: 'Enter a valid title.' }, { status: 400 });
      if (action === 'create_module') {
        if (typeof body.courseId !== 'string' || !UUID.test(body.courseId)) return NextResponse.json({ error: 'Select a valid course.' }, { status: 400 });
        const previous = await supabaseAdmin<{sort_order:number}[]>(`rp_academy_modules?course_id=eq.${body.courseId}&select=sort_order&order=sort_order.desc&limit=1`);
        const sortOrder = previous.length ? previous[0].sort_order + 1 : 0;
        const rows = await supabaseAdmin<Record<string, unknown>[]>('rp_academy_modules', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ course_id: body.courseId, title, description: typeof body.description === 'string' ? body.description.slice(0,3000) : '', sort_order: sortOrder }) });
        return NextResponse.json({ module: rows[0] }, { status: 201 });
      }
      if (typeof body.moduleId !== 'string' || !UUID.test(body.moduleId)) return NextResponse.json({ error: 'Select a valid module.' }, { status: 400 });
      const lessonType = ['reading','video','exercise','resource','live_session'].includes(String(body.lessonType)) ? body.lessonType : 'reading';
      const previous = await supabaseAdmin<{sort_order:number}[]>(`rp_academy_lessons?module_id=eq.${body.moduleId}&select=sort_order&order=sort_order.desc&limit=1`);
      const sortOrder = previous.length ? previous[0].sort_order + 1 : 0;
      const rows = await supabaseAdmin<Record<string, unknown>[]>('rp_academy_lessons', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ module_id: body.moduleId, title, lesson_type: lessonType, content: typeof body.content === 'string' ? body.content.slice(0,30000) : '', resource_url: typeof body.resourceUrl === 'string' ? body.resourceUrl.slice(0,1000) : null, estimated_minutes: Number.isInteger(body.estimatedMinutes) ? Math.min(600,Math.max(1,Number(body.estimatedMinutes))) : 10, sort_order: sortOrder, published: body.published === true }) });
      return NextResponse.json({ lesson: rows[0] }, { status: 201 });
    }
    if (action === 'create_cohort') {
      if (!actor.manager) return NextResponse.json({ error: 'Academy manager permission required.' }, { status: 403 });
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const courseId = typeof body.courseId === 'string' && UUID.test(body.courseId) ? body.courseId : null;
      const capacity = Number.isInteger(body.capacity) ? Math.min(500,Math.max(1,Number(body.capacity))) : 12;
      if (name.length < 2 || name.length > 120) return NextResponse.json({ error: 'Enter a valid cohort name.' }, { status: 400 });
      const rows = await supabaseAdmin<Record<string, unknown>[]>('rp_academy_cohorts', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ name, course_id: courseId, capacity, status: 'open', created_by: actor.userId }) });
      return NextResponse.json({ cohort: rows[0] }, { status: 201 });
    }
    if (action === 'publish_course') {
      if (!actor.manager || typeof body.courseId !== 'string' || !UUID.test(body.courseId)) return NextResponse.json({ error: 'Manager permission and a valid course are required.' }, { status: 403 });
      const rows = await supabaseAdmin<Record<string, unknown>[]>(`rp_academy_courses?id=eq.${body.courseId}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ status: body.published === true ? 'published' : 'draft', updated_at: new Date().toISOString() }) });
      return NextResponse.json({ course: rows[0] ?? null });
    }
    if (action === 'publish_lesson') {
      if (!actor.manager || typeof body.lessonId !== 'string' || !UUID.test(body.lessonId)) return NextResponse.json({ error: 'Manager permission and a valid lesson are required.' }, { status: 403 });
      const rows = await supabaseAdmin<Record<string, unknown>[]>(`rp_academy_lessons?id=eq.${body.lessonId}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ published: body.published === true }) });
      return NextResponse.json({ lesson: rows[0] ?? null });
    }
    if (action === 'enroll') {
      if (typeof body.cohortId !== 'string' || !UUID.test(body.cohortId)) return NextResponse.json({ error: 'Select a valid open cohort.' }, { status: 400 });
      const rows = await supabaseAdmin<Record<string, unknown>[]>('rpc/rp_academy_enroll', { method: 'POST', body: JSON.stringify({ p_cohort_id: body.cohortId, p_user_id: actor.userId }) });
      return NextResponse.json({ enrollment: rows[0] ?? rows });
    }
    if (action === 'progress') {
      if (typeof body.lessonId !== 'string' || !UUID.test(body.lessonId) || !['in_progress','completed'].includes(String(body.status))) return NextResponse.json({ error: 'Choose a valid lesson and progress status.' }, { status: 400 });
      const visible = await supabaseAdmin<Array<{ published: boolean; module: { course: { status: string } } | Array<{ course: { status: string } }> }>>(`rp_academy_lessons?id=eq.${body.lessonId}&select=published,module:rp_academy_modules(course:rp_academy_courses(status))`);
      const lesson = visible[0];
      const module = Array.isArray(lesson?.module) ? lesson.module[0] : lesson?.module;
      const course = module?.course;
      if (!lesson || !lesson.published || course?.status !== 'published') return NextResponse.json({ error: 'This lesson is not available to learners.' }, { status: 404 });
      const status = body.status;
      const rows = await supabaseAdmin<Record<string, unknown>[]>(`rp_academy_lesson_progress?on_conflict=lesson_id,user_id`, { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: JSON.stringify({ lesson_id: body.lessonId, user_id: actor.userId, status, completed_at: status === 'completed' ? new Date().toISOString() : null, updated_at: new Date().toISOString() }) });
      return NextResponse.json({ progress: rows[0] ?? null });
    }
    return NextResponse.json({ error: 'Unsupported Academy action.' }, { status: 400 });
  } catch (error) {
    console.error('Academy action failed:', error instanceof Error ? error.message : 'unknown error');
    return NextResponse.json({ error: 'The Academy action failed. Check the database migration and permissions.' }, { status: 503 });
  }
}
