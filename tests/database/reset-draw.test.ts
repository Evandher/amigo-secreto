import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import { expect, it } from 'vitest'

const filename = '20261130000100_reset_authorized_family_draw.sql'
const reset = readFileSync(`supabase/migrations/${filename}`, 'utf8')
it('reinicia solo el sorteo autorizado, conserva datos y restaura la protección', async () => {
  const db = new PGlite()
  try {
    await db.exec(readFileSync('tests/database/bootstrap.sql', 'utf8'))
    for (const file of readdirSync('supabase/migrations')
      .filter((f) => f.endsWith('.sql') && f !== filename)
      .sort()) {
      await db.exec(readFileSync(`supabase/migrations/${file}`, 'utf8'))
    }
    // Sin evento objetivo: no cambia una instalación nueva.
    await db.exec(reset)
    const target = '66419410-d9ae-44f2-806c-32d90bf3c618'
    const fixture = readFileSync('supabase/tests/fixtures.inc', 'utf8')
      .replaceAll('10000000-0000-4000-8000-000000000001', target)
      .replaceAll(
        '20000000-0000-4000-8000-000000000007',
        '20000000-0000-4000-8000-000000000017',
      )
      .replaceAll('organizador-a@example.test', 'evandher24@gmail.com')
      .replaceAll('Evento A de prueba', 'Intercambio Familiar 2026')
      .replaceAll('generate_series(1,6)', 'generate_series(1,9)')
      .replaceAll('n % 6', 'n % 9')
    await db.exec(fixture)
    await db.exec(`update public.events set created_at='2026-11-29' where id='${target}';
      insert into private.draw_publications(event_id,request_id) values('${target}',gen_random_uuid());
      update public.events set status='published',published_at='2026-11-30 00:02:06.994603+00' where id='${target}';`)
    const preserved = async () =>
      (
        await db.query(`select
      (select jsonb_agg(to_jsonb(p) order by id) from public.participants p) as participants,
      (select jsonb_agg(to_jsonb(w) order by id) from public.wishes w) as wishes,
      (select jsonb_agg(to_jsonb(i) order by id) from private.invitations i) as invitations,
      (select jsonb_agg(to_jsonb(s) order by auth_session_id) from private.participant_sessions s) as sessions,
      (select to_jsonb(e) from public.events e where id='10000000-0000-4000-8000-000000000002') as other_event`)
      ).rows
    const before = await preserved()
    await db.exec(reset)
    expect(await preserved()).toEqual(before)
    expect(
      (
        await db.query(
          `select status,published_at from public.events where id='${target}'`,
        )
      ).rows,
    ).toEqual([{ status: 'draft', published_at: null }])
    expect(
      (await db.query('select count(*)::int as n from public.assignments'))
        .rows,
    ).toEqual([{ n: 0 }])
    expect(
      (
        await db.query(
          'select count(*)::int as n from private.draw_publications',
        )
      ).rows,
    ).toEqual([{ n: 0 }])
    await db.exec(reset) // Reintento no borra un sorteo futuro.
    expect(
      (
        await db.query(
          "select tgenabled from pg_trigger where tgname='validate_event'",
        )
      ).rows,
    ).toEqual([{ tgenabled: 'O' }])
    // Publicar otra vez y comprobar que la protección original continúa activa.
    await db.exec(fixture.slice(fixture.indexOf('-- Asignaciones FIJAS')))
    await db.exec(
      `update public.events set status='published',published_at=now() where id='${target}'`,
    )
    await expect(db.exec(reset)).rejects.toThrow('El sorteo cambió')
    await db.exec('rollback')
    await expect(
      db.exec(
        `update public.events set status='draft',published_at=null where id='${target}'`,
      ),
    ).rejects.toThrow('irreversible')
  } finally {
    await db.close()
  }
}, 30000)
