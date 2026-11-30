import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest'

const eventA = '10000000-0000-4000-8000-000000000001'
const eventB = '10000000-0000-4000-8000-000000000002'
const person = (n: number) =>
  `20000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const user = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
let db: PGlite
async function asUser(n: number, session = n, anonymous = n > 2) {
  await db.query(`select set_config('request.jwt.claims', $1, true)`, [
    JSON.stringify({
      sub: user(n),
      role: 'authenticated',
      is_anonymous: anonymous,
      session_id: `90000000-0000-4000-8000-${String(session).padStart(12, '0')}`,
    }),
  ])
  await db.exec('set local role authenticated')
}
async function count(table: string) {
  return (await db.query<{ n: number }>(`select count(*)::int n from ${table}`))
    .rows[0].n
}
async function fails(sql: string, code: string) {
  await db.exec('savepoint expected_failure')
  await expect(db.exec(sql)).rejects.toMatchObject({ code })
  await db.exec(
    'rollback to savepoint expected_failure; release savepoint expected_failure',
  )
}
async function publish() {
  await db.exec(
    `update public.events set status='published', published_at=now() where id='${eventA}'; set constraints all immediate;`,
  )
}

beforeAll(async () => {
  db = new PGlite()
  await db.exec(readFileSync('tests/database/bootstrap.sql', 'utf8'))
  for (const file of readdirSync('supabase/migrations')
    .filter((f) => f.endsWith('.sql'))
    .sort()) {
    await db.exec(readFileSync(`supabase/migrations/${file}`, 'utf8'))
  }
  await db.exec(readFileSync('supabase/tests/fixtures.inc', 'utf8'))
}, 30000)
beforeEach(async () => {
  await db.exec('begin')
})
afterEach(async () => {
  await db.exec('rollback')
})
afterAll(async () => {
  await db.close()
})

describe('integridad PostgreSQL: migraciones reales', () => {
  it('limpia las referencias al eliminar un evento con el rol de mantenimiento', async () => {
    await publish()
    await db.exec(`delete from public.events where id='${eventA}'`)
    expect(await count('public.participants')).toBe(1)
    expect(await count('public.assignments')).toBe(0)
    expect(await count('private.invitations')).toBe(1)
    expect(await count('private.participant_sessions')).toBe(1)
  })
  it('permite una sola invitación pendiente por participante', async () => {
    await db.exec(
      `insert into private.invitations(event_id,participant_id,token_hash,expires_at) values ('${eventA}','${person(1)}',repeat('c',64),now()+interval '1 day')`,
    )
    await fails(
      `insert into private.invitations(event_id,participant_id,token_hash,expires_at) values ('${eventA}','${person(1)}',repeat('d',64),now()+interval '1 day')`,
      '23505',
    )
  })
  it('activa RLS en las siete tablas', async () => {
    const rows = (
      await db.query<{ relrowsecurity: boolean }>(
        `select relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','private') and c.relkind='r'`,
      )
    ).rows
    expect(rows).toHaveLength(11)
    expect(rows.every((r) => r.relrowsecurity)).toBe(true)
  })
  it('impide participantes de otro evento en asignaciones', async () => {
    await db.exec('delete from public.assignments')
    await fails(
      `insert into public.assignments(event_id,giver_id,recipient_id) values ('${eventA}','${person(1)}','${person(7)}')`,
      '23503',
    )
  })
  it('impide referencias cruzadas en deseos', async () => {
    await fails(
      `insert into public.wishes(event_id,participant_id,slot,description) values ('${eventA}','${person(7)}',1,'No permitido')`,
      '23503',
    )
  })
  it('impide referencias cruzadas en restricciones', async () => {
    await fails(
      `insert into public.restrictions(event_id,participant_low,participant_high) values ('${eventA}','${person(1)}','${person(7)}')`,
      '23503',
    )
  })
  it('impide referencias cruzadas en invitaciones', async () => {
    await fails(
      `insert into private.invitations(event_id,participant_id,token_hash,expires_at) values ('${eventB}','${person(1)}',repeat('c',64),now()+interval '1 day')`,
      '23503',
    )
  })
  it('impide autoasignaciones', async () => {
    await db.exec('delete from public.assignments')
    await fails(
      `insert into public.assignments(event_id,giver_id,recipient_id) values ('${eventA}','${person(1)}','${person(1)}')`,
      '23514',
    )
  })
  it('impide dos destinatarios para un donante', async () => {
    await fails(
      `insert into public.assignments(event_id,giver_id,recipient_id) values ('${eventA}','${person(1)}','${person(3)}')`,
      '23505',
    )
  })
  it('impide dos donantes para un destinatario', async () => {
    await db.exec(
      `delete from public.assignments where giver_id='${person(3)}'`,
    )
    await fails(
      `insert into public.assignments(event_id,giver_id,recipient_id) values ('${eventA}','${person(3)}','${person(2)}')`,
      '23505',
    )
  })
  it('limita deseos a tres slots por persona', async () => {
    await fails(
      `insert into public.wishes(event_id,participant_id,slot,description) values ('${eventA}','${person(1)}',4,'Cuarto')`,
      '23514',
    )
  })
  it('impide duplicar el slot de un deseo', async () => {
    await fails(
      `insert into public.wishes(event_id,participant_id,slot,description) values ('${eventA}','${person(1)}',1,'Duplicado')`,
      '23505',
    )
  })
  it('rechaza enlaces javascript', async () => {
    await fails(`update public.wishes set url='javascript:alert(1)'`, '23514')
  })
  it('rechaza nombres vacíos y presupuestos negativos', async () => {
    await fails(`update public.events set name='  ', budget=-1`, '23514')
  })
  it('rechaza zonas horarias desconocidas', async () => {
    await fails(`update public.events set time_zone='Zona/Inventada'`, '23514')
  })
  it('limita el padrón a 15 personas', async () => {
    await db.exec(
      `insert into public.participants(event_id,name) select '${eventA}', 'Persona '||n from generate_series(7,15) n`,
    )
    await fails(
      `insert into public.participants(event_id,name) values ('${eventA}','Persona dieciséis')`,
      '23514',
    )
  })
  it('normaliza restricciones mediante orden UUID obligatorio', async () => {
    await fails(
      `insert into public.restrictions(event_id,participant_low,participant_high) values ('${eventA}','${person(2)}','${person(1)}')`,
      '23514',
    )
  })
  it('rechaza pares repetidos', async () => {
    const sql = `insert into public.restrictions(event_id,participant_low,participant_high) values ('${eventA}','${person(1)}','${person(3)}')`
    await db.exec(sql)
    await fails(sql, '23505')
  })
  it('respeta restricciones en ambas direcciones al persistir', async () => {
    await db.exec(
      `delete from public.assignments; insert into public.restrictions(event_id,participant_low,participant_high) values ('${eventA}','${person(1)}','${person(2)}')`,
    )
    await fails(
      `insert into public.assignments(event_id,giver_id,recipient_id) values ('${eventA}','${person(2)}','${person(1)}')`,
      '23514',
    )
  })
  it('no permite asignar participantes pendientes', async () => {
    await db.exec(
      `delete from public.assignments; update public.participants set status='invited',confirmed_at=null where id='${person(1)}'`,
    )
    await fails(
      `insert into public.assignments(event_id,giver_id,recipient_id) values ('${eventA}','${person(1)}','${person(2)}')`,
      '23514',
    )
  })
  it('no guarda tokens planos como hashes', async () => {
    await fails(
      `update private.invitations set token_hash='un-token-sin-hash'`,
      '23514',
    )
  })
  it('exige expiración válida de invitaciones', async () => {
    await fails(`update private.invitations set expires_at=created_at`, '23514')
  })
  it('no permite vincular una sesión Auth de otro usuario', async () => {
    await fails(
      `update private.participant_sessions set auth_user_id='${user(4)}' where auth_user_id='${user(3)}'`,
      '23514',
    )
  })
  it('no permite vincular una invitación canjeada por otra identidad', async () => {
    await fails(
      `update private.participant_sessions set auth_user_id='${user(4)}',auth_session_id='90000000-0000-4000-8000-000000000004' where auth_user_id='${user(3)}'`,
      '23514',
    )
  })
  it('rechaza sesiones con expiración inválida', async () => {
    await fails(
      `update private.participant_sessions set expires_at=created_at`,
      '23514',
    )
  })
  it('no permite a una identidad anónima ser organizadora, incluso con service_role', async () => {
    await fails(
      `insert into public.events(organizer_id,name,delivery_date,budget) values ('${user(3)}','Evento inválido','2026-12-24',35)`,
      '23514',
    )
  })
  it('impide publicar asignaciones incompletas', async () => {
    await db.exec(
      `delete from public.assignments where giver_id='${person(1)}'`,
    )
    await expect(publish()).rejects.toMatchObject({ code: '23514' })
  })
  it('impide publicar menos de seis confirmados', async () => {
    await fails(
      `update public.events set status='published',published_at=now() where id='${eventB}'; set constraints all immediate`,
      '23514',
    )
  })
  it('valida restricciones agregadas después de una asignación de prueba', async () => {
    await db.exec(
      `insert into public.restrictions(event_id,participant_low,participant_high) values ('${eventA}','${person(1)}','${person(2)}')`,
    )
    await expect(publish()).rejects.toMatchObject({ code: '23514' })
  })
  it('congela las asignaciones publicadas', async () => {
    await publish()
    await fails(
      `delete from public.assignments where event_id='${eventA}'`,
      '23514',
    )
  })
})

describe('RLS y privilegios: aislamiento entre eventos e identidades', () => {
  it('permite al rol servidor operar en el esquema privado', async () => {
    await db.exec('set local role service_role')
    expect(await count('private.invitations')).toBe(2)
  })
  it('sin claims Auth no concede acceso, aun con rol authenticated', async () => {
    await db.exec('set local role authenticated')
    expect(await count('public.events')).toBe(0)
    expect(await count('public.wishes')).toBe(0)
  })
  it('anon no puede leer eventos ni hashes', async () => {
    await db.exec('set local role anon')
    await fails('select * from public.events', '42501')
  })
  it('el organizador solo lee su evento y su padrón', async () => {
    await asUser(1)
    expect(await count('public.events')).toBe(1)
    expect(await count('public.participants')).toBe(6)
  })
  it('el otro organizador solo ve el otro evento', async () => {
    await asUser(2)
    expect(await count('public.events')).toBe(1)
    expect(await count('public.participants')).toBe(1)
  })
  it('ser organizador no permite ver deseos ni asignaciones', async () => {
    await publish()
    await asUser(1)
    expect(await count('public.wishes')).toBe(0)
    expect(await count('public.assignments')).toBe(0)
  })
  it('el participante solo ve su evento, su ficha y sus deseos antes de publicar', async () => {
    await asUser(3)
    expect(await count('public.events')).toBe(1)
    expect(await count('public.participants')).toBe(1)
    expect(await count('public.wishes')).toBe(1)
    expect(await count('public.assignments')).toBe(0)
    expect(await count('public.restrictions')).toBe(0)
  })
  it('tras publicar solo revela la asignación propia y los deseos del destinatario', async () => {
    await publish()
    await asUser(3)
    expect(await count('public.assignments')).toBe(1)
    expect(await count('public.wishes')).toBe(2)
    const rows = (
      await db.query<{ recipient_id: string }>(
        'select recipient_id from public.assignments',
      )
    ).rows
    expect(rows[0].recipient_id).toBe(person(2))
  })
  it('filtrar explícitamente por otro evento no atraviesa RLS', async () => {
    await asUser(3)
    expect(
      (await db.query(`select * from public.events where id='${eventB}'`)).rows,
    ).toHaveLength(0)
    expect(
      (
        await db.query(
          `select * from public.wishes where participant_id='${person(7)}'`,
        )
      ).rows,
    ).toHaveLength(0)
  })
  it('un session_id de otro usuario no concede permisos', async () => {
    await asUser(3, 4)
    expect(await count('public.events')).toBe(0)
    expect(await count('public.wishes')).toBe(0)
  })
  it('revocar la autorización corta el acceso', async () => {
    await db.exec(
      `update private.participant_sessions set revoked_at=now() where auth_user_id='${user(3)}'`,
    )
    await asUser(3)
    expect(await count('public.events')).toBe(0)
  })
  it('revocar una invitación también corta sus autorizaciones', async () => {
    await db.exec(
      `update private.invitations set revoked_at=now() where consumed_by='${user(3)}'`,
    )
    await asUser(3)
    expect(await count('public.events')).toBe(0)
  })
  it('una autorización expirada no permite leer', async () => {
    await db.exec(
      `update private.participant_sessions set created_at=now()-interval '2 days', expires_at=now()-interval '1 day' where auth_user_id='${user(3)}'`,
    )
    await asUser(3)
    expect(await count('public.events')).toBe(0)
  })
  it('eliminar la sesión Auth revoca incluso un JWT aún no expirado', async () => {
    await db.exec(`delete from auth.sessions where user_id='${user(3)}'`)
    await asUser(3)
    expect(await count('public.events')).toBe(0)
  })
  it('respeta el vencimiento de la sesión de Supabase Auth', async () => {
    await db.exec(
      `update auth.sessions set not_after=now()-interval '1 second' where user_id='${user(3)}'`,
    )
    await asUser(3)
    expect(await count('public.events')).toBe(0)
  })
  it('authenticated no puede acceder a los hashes privados', async () => {
    await asUser(1)
    await fails('select * from private.invitations', '42501')
  })
  it('authenticated no puede leer metadatos de sesiones privadas', async () => {
    await asUser(3)
    await fails('select * from private.participant_sessions', '42501')
  })
  it('el organizador no puede escribir directamente ni publicar desde el cliente', async () => {
    await asUser(1)
    await fails(
      `update public.events set status='published',published_at=now() where id='${eventA}'`,
      '42501',
    )
  })
  it('el participante no puede modificar asignaciones', async () => {
    await asUser(3)
    await fails('delete from public.assignments', '42501')
  })
  it('el participante no puede confirmar su identidad con un INSERT directo', async () => {
    await asUser(3)
    await fails(
      `insert into public.participants(event_id,name) values ('${eventA}','Intruso')`,
      '42501',
    )
  })
  it('falsear is_anonymous en claims no convierte a un participante en organizador', async () => {
    await asUser(3, 3, false)
    expect(
      (
        await db.query<{ ok: boolean }>(
          'select private.is_registered_organizer() ok',
        )
      ).rows[0].ok,
    ).toBe(false)
  })
})

describe('cuentas verificadas y regreso desde otro dispositivo', () => {
  async function linkAccount() {
    await db.exec(
      `update auth.users set is_anonymous=false,email='cuenta@example.test',email_confirmed_at=now() where id='${user(3)}'`,
    )
    await db.exec(
      `select public.access_command('${user(3)}','90000000-0000-4000-8000-000000000003','list_events','{}')`,
    )
  }
  async function newSession() {
    await db.exec(
      `insert into auth.sessions(id,user_id) values('90000000-0000-4000-8000-000000000030','${user(3)}')`,
    )
    await db.exec(
      `delete from auth.sessions where id='90000000-0000-4000-8000-000000000003'`,
    )
  }
  it('conserva confirmacion, deseos y resultado despues de eliminar la sesion anterior', async () => {
    await publish()
    await linkAccount()
    await newSession()
    const response = await db.query<{
      result: { recipient: { name: string } }
    }>(
      `select public.access_command('${user(3)}','90000000-0000-4000-8000-000000000030','my_result','{"event_id":"${eventA}"}') result`,
    )
    expect(response.rows[0].result.recipient.name).toBe('Persona demo 2')
    expect(await count('private.participant_accounts')).toBe(1)
    expect(await count('public.assignments')).toBe(6)
    await asUser(3, 30, false)
    expect(await count('public.events')).toBe(1)
    expect(await count('public.assignments')).toBe(1)
    expect(await count('public.wishes')).toBe(2)
  })
  it('exige una sesion Auth real aun cuando la cuenta tiene vinculacion', async () => {
    await linkAccount()
    await db.exec(
      `delete from auth.sessions where id='90000000-0000-4000-8000-000000000003'`,
    )
    await fails(
      `select public.access_command('${user(3)}','90000000-0000-4000-8000-000000000003','list_events','{}')`,
      '42501',
    )
    await asUser(3, 3, false)
    expect(await count('public.events')).toBe(0)
  })
  it('revocar impide regresar y conserva las asignaciones publicadas', async () => {
    await publish()
    await linkAccount()
    await newSession()
    await db.exec(
      `select private.revoke_participant_access('${eventA}','${person(1)}')`,
    )
    await fails(
      `select public.access_command('${user(3)}','90000000-0000-4000-8000-000000000030','workspace','{"event_id":"${eventA}"}')`,
      '42501',
    )
    expect(await count('public.assignments')).toBe(6)
  })
  it('otra cuenta con el mismo correo no hereda una participacion ajena', async () => {
    await linkAccount()
    await db.exec(
      `update auth.users set is_anonymous=false,email='cuenta@example.test',email_confirmed_at=now() where id='${user(4)}'`,
    )
    await fails(
      `select public.access_command('${user(4)}','90000000-0000-4000-8000-000000000004','workspace','{"event_id":"${eventA}"}')`,
      '42501',
    )
  })
  it('una cuenta no puede canjear la invitacion de otra persona del mismo evento', async () => {
    await linkAccount()
    await db.exec(
      `insert into private.invitations(event_id,participant_id,token_hash,expires_at) values('${eventA}','${person(2)}',repeat('c',64),now()+interval '7 days')`,
    )
    await fails(
      `select public.access_command('${user(3)}','90000000-0000-4000-8000-000000000003','redeem_invitation','{"token_hash":"${'c'.repeat(64)}"}')`,
      '42501',
    )
  })
  it('el enlace ya aceptado solo permite regresar a su propia cuenta verificada', async () => {
    await linkAccount()
    await newSession()
    const r = await db.query<{ result: { event_id: string } }>(
      `select public.access_command('${user(3)}','90000000-0000-4000-8000-000000000030','redeem_invitation','{"token_hash":"${'a'.repeat(64)}"}') result`,
    )
    expect(r.rows[0].result.event_id).toBe(eventA)
    const stranger = await db.query<{ result: { error: string } }>(
      `select public.access_command('${user(4)}','90000000-0000-4000-8000-000000000004','redeem_invitation','{"token_hash":"${'a'.repeat(64)}"}') result`,
    )
    expect(stranger.rows[0].result.error).toBe('invite_invalid')
  })
  it('las cuentas anonimas no reciben vinculaciones durables y las privadas no son legibles', async () => {
    await db.exec(
      `select public.access_command('${user(3)}','90000000-0000-4000-8000-000000000003','list_events','{}')`,
    )
    expect(await count('private.participant_accounts')).toBe(0)
    await asUser(3)
    await fails('select * from private.participant_accounts', '42501')
    await fails(
      `select private.account_participant('${user(3)}','${eventA}')`,
      '42501',
    )
  })
  it('no recupera una cuenta cuya autorizacion ya vencio', async () => {
    await linkAccount()
    await newSession()
    await db.exec(
      `update private.participant_accounts set created_at=now()-interval '2 days',expires_at=now()-interval '1 day' where auth_user_id='${user(3)}'`,
    )
    await fails(
      `select public.access_command('${user(3)}','90000000-0000-4000-8000-000000000030','workspace','{"event_id":"${eventA}"}')`,
      '42501',
    )
  })
  it('reemitir y volver a entrar conserva el resultado y reemplaza la vinculacion revocada', async () => {
    await publish()
    await linkAccount()
    await newSession()
    await db.exec(
      `insert into auth.sessions(id,user_id) values('90000000-0000-4000-8000-000000000001','${user(1)}')`,
    )
    await db.exec(
      `select public.access_command('${user(1)}','90000000-0000-4000-8000-000000000001','issue_invitation','{"event_id":"${eventA}","participant_id":"${person(1)}","token_hash":"${'c'.repeat(64)}"}')`,
    )
    await fails(
      `select public.access_command('${user(3)}','90000000-0000-4000-8000-000000000030','workspace','{"event_id":"${eventA}"}')`,
      '42501',
    )
    await db.exec(
      `select public.access_command('${user(3)}','90000000-0000-4000-8000-000000000030','redeem_invitation','{"token_hash":"${'c'.repeat(64)}"}')`,
    )
    await db.exec(
      `insert into auth.sessions(id,user_id) values('90000000-0000-4000-8000-000000000031','${user(3)}'); delete from auth.sessions where id='90000000-0000-4000-8000-000000000030'`,
    )
    const r = await db.query<{ result: { recipient: { name: string } } }>(
      `select public.access_command('${user(3)}','90000000-0000-4000-8000-000000000031','my_result','{"event_id":"${eventA}"}') result`,
    )
    expect(r.rows[0].result.recipient.name).toBe('Persona demo 2')
    expect(await count('public.assignments')).toBe(6)
  })
})

describe('configuracion por correo de participantes existentes', () => {
  async function prepare(email = 'familia@example.test') {
    await publish()
    await db.exec(
      `insert into auth.sessions(id,user_id) values('90000000-0000-4000-8000-000000000001','${user(1)}')`,
    )
    await db.exec(
      `insert into auth.users(id,email,is_anonymous,email_confirmed_at) values('${user(5)}','${email}',false,null)`,
    )
    await db.exec(
      `insert into auth.sessions(id,user_id) values('90000000-0000-4000-8000-000000000005','${user(5)}')`,
    )
  }
  async function send(email = 'familia@example.test', participant = person(1)) {
    return db.query(
      `select public.access_command('${user(1)}','90000000-0000-4000-8000-000000000001','send_account_setup',$1::jsonb)`,
      [
        JSON.stringify({
          event_id: eventA,
          participant_id: participant,
          email,
          confirmed: true,
        }),
      ],
    )
  }
  async function login() {
    return db.query<{ result: unknown[] }>(
      `select public.access_command('${user(5)}','90000000-0000-4000-8000-000000000005','list_events','{}') result`,
    )
  }
  it('conserva el acceso anterior hasta verificar y despues muestra el sorteo existente', async () => {
    await prepare()
    await send()
    await db.exec(
      `select public.access_command('${user(3)}','90000000-0000-4000-8000-000000000003','workspace','{"event_id":"${eventA}"}')`,
    )
    expect((await login()).rows[0].result).toEqual([])
    await db.exec(
      `update auth.users set email_confirmed_at=now() where id='${user(5)}'`,
    )
    expect((await login()).rows[0].result).toHaveLength(1)
    const result = await db.query<{ result: { recipient: { name: string } } }>(
      `select public.access_command('${user(5)}','90000000-0000-4000-8000-000000000005','my_result','{"event_id":"${eventA}"}') result`,
    )
    expect(result.rows[0].result.recipient.name).toBe('Persona demo 2')
    expect(await count('public.assignments')).toBe(6)
    expect(await count('public.wishes')).toBe(4)
    expect(
      (
        await db.query<{ status: string }>(
          `select status from public.participants where id='${person(1)}'`,
        )
      ).rows[0].status,
    ).toBe('confirmed')
    await fails(
      `select public.access_command('${user(3)}','90000000-0000-4000-8000-000000000003','workspace','{"event_id":"${eventA}"}')`,
      '42501',
    )
    await asUser(5, 5, false)
    expect(await count('public.assignments')).toBe(1)
    expect(await count('public.wishes')).toBe(2)
  })
  it('el correo no coincidente nunca adopta la ficha', async () => {
    await prepare('otra@example.test')
    await send()
    await db.exec(
      `update auth.users set email_confirmed_at=now() where id='${user(5)}'`,
    )
    expect((await login()).rows[0].result).toEqual([])
  })
  it('los envios repetidos y el login repetido son idempotentes', async () => {
    await prepare()
    await send()
    await send()
    expect(await count('private.account_enrollments')).toBe(1)
    await db.exec(
      `update auth.users set email_confirmed_at=now() where id='${user(5)}'`,
    )
    await login()
    await login()
    expect(await count('private.participant_accounts')).toBe(1)
    expect(await count('public.assignments')).toBe(6)
    expect(
      (
        await db.query<{ n: number }>(
          `select count(*)::int n from private.invitations where consumed_by='${user(5)}'`,
        )
      ).rows[0].n,
    ).toBe(1)
  })
  it('solo el organizador verificado del evento puede autorizarlo', async () => {
    await prepare()
    await db.exec(
      `insert into auth.sessions(id,user_id) values('90000000-0000-4000-8000-000000000002','${user(2)}')`,
    )
    await fails(
      `select public.access_command('${user(2)}','90000000-0000-4000-8000-000000000002','send_account_setup','{"event_id":"${eventA}","participant_id":"${person(1)}","email":"familia@example.test","confirmed":true}')`,
      '42501',
    )
    expect(await count('private.account_enrollments')).toBe(0)
  })
  it('un envio revocado o vencido no se convierte en acceso', async () => {
    await prepare()
    await send()
    await db.exec(
      `update private.account_enrollments set created_at=now()-interval '8 days',expires_at=now()-interval '1 day'; update auth.users set email_confirmed_at=now() where id='${user(5)}'`,
    )
    expect((await login()).rows[0].result).toEqual([])
    await send()
    await db.exec(
      `select private.revoke_participant_access('${eventA}','${person(1)}')`,
    )
    expect((await login()).rows[0].result).toEqual([])
  })
  it('no permite asignar un mismo correo a dos personas del evento', async () => {
    await prepare()
    await send()
    await db.exec('savepoint duplicate_email')
    await expect(send('familia@example.test', person(2))).rejects.toMatchObject(
      { code: '23505' },
    )
    await db.exec('rollback to duplicate_email; release duplicate_email')
    expect(await count('private.account_enrollments')).toBe(1)
  })
  it('authenticated no puede leer las direcciones ni ejecutar la adopcion directamente', async () => {
    await prepare()
    await send()
    await asUser(3)
    await fails('select * from private.account_enrollments', '42501')
    await fails(
      `select private.claim_account_enrollments('${user(3)}')`,
      '42501',
    )
  })
})
