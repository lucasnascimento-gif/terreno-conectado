// @ts-nocheck
// Rotas portadas de pocketbase/hooks/users-admin.pb.js (mesma lógica, agora async sobre o Supabase).
import { PbRecord, env, sendMail } from '../compat'

const randomString = (n) => {
  const chars = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(n))
  return Array.from(bytes, (b) => chars[b % chars.length]).join('')
}

export function registerUsersAdmin(route) {
  route('GET', '/backend/v1/users-admin/list', async (e) => {
    // Superusuário da plataforma (deploy/migrações): sempre liberado
    if (e.hasSuperuserAuth()) {
      const records = await e.app.findRecordsByFilter(
        '_pb_users_auth_',
        'id != ""',
        '-created',
        500,
        0,
      )
      const items = []
      for (const r of records) {
        items.push({
          id: r.id,
          name: r.getString('name'),
          email: r.getString('email'),
          role: r.getString('role'),
          is_active: r.getBool('is_active'),
          is_master: r.getBool('is_master'),
          created: r.getString('created'),
        })
      }
      return e.json(200, { items })
    }

    const auth = e.auth
    if (!auth || !auth.getBool('is_master')) {
      return e.json(403, { message: 'Acesso restrito ao acesso mãe.' })
    }

    const records = await e.app.findRecordsByFilter(
      '_pb_users_auth_',
      'id != ""',
      '-created',
      500,
      0,
    )
    const items = []
    for (const r of records) {
      items.push({
        id: r.id,
        name: r.getString('name'),
        email: r.getString('email'),
        role: r.getString('role'),
        is_active: r.getBool('is_active'),
        is_master: r.getBool('is_master'),
        created: r.getString('created'),
      })
    }
    return e.json(200, { items })
  })

  route('POST', '/backend/v1/users-admin/create', async (e) => {
    // Superusuário da plataforma (deploy/migrações): sempre liberado
    if (!e.hasSuperuserAuth()) {
      const auth = e.auth
      if (!auth || !auth.getBool('is_master')) {
        return e.json(403, { message: 'Acesso restrito ao acesso mãe.' })
      }
    }

    const data = e.requestInfo().body || {}
    const name = String(data.name || '').trim()
    const email = String(data.email || '')
      .trim()
      .toLowerCase()
    const password = String(data.password || '')
    const level = String(data.level || 'visualizador') // 'administrador' | 'visualizador'

    if (!name || !email || !password) {
      return e.json(400, { message: 'Nome, e-mail e senha são obrigatórios.' })
    }
    if (password.length < 8) {
      return e.json(400, { message: 'A senha deve ter no mínimo 8 caracteres.' })
    }
    if (email.indexOf('@') === -1 || email.indexOf('.') === -1) {
      return e.json(400, { message: 'Informe um e-mail válido.' })
    }

    let existing = null
    try {
      existing = await e.app.findAuthRecordByEmail('_pb_users_auth_', email)
    } catch (_) {
      existing = null
    }
    if (existing) {
      return e.json(400, { message: 'Este e-mail já está em uso por outro usuário.' })
    }

    const col = e.app.findCollectionByNameOrId('_pb_users_auth_')
    const rec = new PbRecord(col)
    rec.setEmail(email)
    rec.setPassword(password)
    rec.setVerified(true)
    rec.set('name', name)
    rec.set('role', level === 'administrador' ? 'admin' : 'consulta')
    rec.set('is_active', true)
    await e.app.save(rec)

    return e.json(200, { success: true, id: rec.id })
  })

  route('POST', '/backend/v1/users-admin/update', async (e) => {
    // Superusuário da plataforma (deploy/migrações): sempre liberado
    if (!e.hasSuperuserAuth()) {
      const auth = e.auth
      if (!auth || !auth.getBool('is_master')) {
        return e.json(403, { message: 'Acesso restrito ao acesso mãe.' })
      }
    }

    const data = e.requestInfo().body || {}
    const id = String(data.id || '')
    if (!id) {
      return e.json(400, { message: 'id é obrigatório.' })
    }

    let rec = null
    try {
      rec = await e.app.findRecordById('_pb_users_auth_', id)
    } catch (_) {
      return e.json(404, { message: 'Usuário não encontrado.' })
    }

    // O acesso mãe não pode ser editado/rebaixado por esta tela
    if (rec.getBool('is_master')) {
      return e.json(400, { message: 'O acesso mãe não pode ser alterado ou rebaixado.' })
    }

    const name = String(data.name || '').trim()
    const email = String(data.email || '')
      .trim()
      .toLowerCase()
    const password = String(data.password || '')
    const level = data.level ? String(data.level) : ''

    if (name) {
      rec.set('name', name)
    }
    if (email) {
      if (email.indexOf('@') === -1 || email.indexOf('.') === -1) {
        return e.json(400, { message: 'Informe um e-mail válido.' })
      }
      if (email !== rec.getString('email')) {
        let existing = null
        try {
          existing = await e.app.findAuthRecordByEmail('_pb_users_auth_', email)
        } catch (_) {
          existing = null
        }
        if (existing && existing.id !== rec.id) {
          return e.json(400, { message: 'Este e-mail já está em uso por outro usuário.' })
        }
        rec.setEmail(email)
      }
    }
    if (password) {
      if (password.length < 8) {
        return e.json(400, { message: 'A nova senha deve ter no mínimo 8 caracteres.' })
      }
      rec.setPassword(password)
    }
    if (level === 'administrador' || level === 'visualizador') {
      rec.set('role', level === 'administrador' ? 'admin' : 'consulta')
    }

    await e.app.save(rec)
    return e.json(200, { success: true })
  })

  route('POST', '/backend/v1/users-admin/set-active', async (e) => {
    // Superusuário da plataforma (deploy/migrações): sempre liberado
    if (!e.hasSuperuserAuth()) {
      const auth = e.auth
      if (!auth || !auth.getBool('is_master')) {
        return e.json(403, { message: 'Acesso restrito ao acesso mãe.' })
      }
    }

    const data = e.requestInfo().body || {}
    const id = String(data.id || '')
    if (!id) {
      return e.json(400, { message: 'id é obrigatório.' })
    }

    let rec = null
    try {
      rec = await e.app.findRecordById('_pb_users_auth_', id)
    } catch (_) {
      return e.json(404, { message: 'Usuário não encontrado.' })
    }

    // O acesso mãe não pode ser desativado
    if (rec.getBool('is_master')) {
      return e.json(400, { message: 'O acesso mãe não pode ser desativado.' })
    }

    rec.set('is_active', data.is_active === true)
    await e.app.save(rec)
    return e.json(200, { success: true, is_active: rec.getBool('is_active') })
  })

  route('POST', '/backend/v1/users-admin/import-partners', async (e) => {
    if (!e.hasSuperuserAuth()) {
      const auth = e.auth
      if (!auth) {
        return e.json(401, { message: 'Não autorizado.' })
      }
      const role = auth.getString('role')
      const isMaster = auth.getBool('is_master')
      if (role !== 'admin' && !isMaster) {
        return e.json(403, { message: 'Apenas Administradores podem importar parceiros.' })
      }
    }

    const body = e.requestInfo().body || {}
    const items = Array.isArray(body.items) ? body.items : []

    if (items.length === 0) {
      return e.json(400, { message: 'Nenhum parceiro enviado para importação.' })
    }

    const usersCol = e.app.findCollectionByNameOrId('_pb_users_auth_')
    const partnersCol = e.app.findCollectionByNameOrId('partners')

    let createdCount = 0
    let skippedCount = 0
    let errorCount = 0
    const details = []

    for (let i = 0; i < items.length; i++) {
      const raw = items[i] || {}
      const name = String(raw.name || '').trim()
      const email = String(raw.email || '')
        .trim()
        .toLowerCase()
      const phone = String(raw.phone || '').trim()
      const company = String(raw.company || '').trim()
      const creci = String(raw.creci || '').trim()
      const partnerType =
        String(raw.partner_type || '').trim() ||
        (creci ? 'Corretor Parceiro' : company ? 'Imobiliária Parceira' : 'Corretor Parceiro')

      if (!email || email.indexOf('@') === -1 || email.indexOf('.') === -1) {
        errorCount++
        details.push({
          row: i + 1,
          name: name || 'Sem nome',
          email: email || '',
          status: 'error',
          message: 'E-mail ausente ou inválido',
        })
        continue
      }

      if (!name) {
        errorCount++
        details.push({
          row: i + 1,
          name: 'Sem nome',
          email: email,
          status: 'error',
          message: 'Nome do parceiro é obrigatório',
        })
        continue
      }

      // Verificar se já existe usuário com este e-mail
      let existingUser = null
      try {
        existingUser = await e.app.findAuthRecordByEmail('_pb_users_auth_', email)
      } catch (_) {
        existingUser = null
      }

      if (existingUser) {
        skippedCount++
        details.push({
          row: i + 1,
          name: name,
          email: email,
          status: 'skipped',
          message: 'E-mail já cadastrado no sistema',
        })
        continue
      }

      try {
        // 1. Criar ou encontrar registro na collection 'partners'
        let partnerRec = null
        const existingPartners = await e.app.findRecordsByFilter(
          'partners',
          'email = {:email} || login_email = {:email}',
          '',
          1,
          0,
          { email: email },
        )
        if (existingPartners && existingPartners.length > 0) {
          partnerRec = existingPartners[0]
        } else {
          partnerRec = new PbRecord(partnersCol)
          partnerRec.set('name', company ? company + ' (' + name + ')' : name)
          partnerRec.set('contact_name', name)
          partnerRec.set('email', email)
          partnerRec.set('login_email', email)
          partnerRec.set('phone', phone)
          partnerRec.set('whatsapp', phone)
          partnerRec.set('partner_type', partnerType)
          if (company) partnerRec.set('company', company)
          if (creci) partnerRec.set('creci', creci)
          partnerRec.set('is_active', true)
          partnerRec.set('has_login', true)
          partnerRec.set('default_permission', 'view')
          partnerRec.set('allowed_stages', '[]')
          partnerRec.set('allowed_land_ids', '[]')
          partnerRec.set('land_permissions', '{}')
          partnerRec.set('notes', 'Cadastrado via importação de planilha')
          await e.app.save(partnerRec)
        }

        // 2. Criar usuário com papel 'parceiro'
        const randomPass = randomString(12) + '@1A'
        const userRec = new PbRecord(usersCol)
        userRec.setEmail(email)
        userRec.setPassword(randomPass)
        userRec.setVerified(true)
        userRec.set('name', name)
        userRec.set('role', 'parceiro')
        userRec.set('partner_id', partnerRec.id)
        if (phone) userRec.set('phone', phone)
        if (company) userRec.set('company', company)
        if (creci) userRec.set('creci', creci)
        userRec.set('is_active', true)
        await e.app.save(userRec)

        // 3. Vincular user_id no parceiro
        partnerRec.set('user_id', userRec.id)
        partnerRec.set('has_login', true)
        await e.app.save(partnerRec)

        createdCount++
        details.push({
          row: i + 1,
          name: name,
          email: email,
          status: 'created',
          userId: userRec.id,
          partnerId: partnerRec.id,
        })
      } catch (saveErr) {
        errorCount++
        details.push({
          row: i + 1,
          name: name,
          email: email,
          status: 'error',
          message: String(
            saveErr && saveErr.message ? saveErr.message : saveErr || 'Erro ao salvar',
          ),
        })
      }
    }

    return e.json(200, {
      success: true,
      total: items.length,
      created: createdCount,
      skipped: skippedCount,
      errors: errorCount,
      details: details,
    })
  })

  route('POST', '/backend/v1/users-admin/delete', async (e) => {
    // Superusuário da plataforma (deploy/migrações): sempre liberado
    let actor = null
    let isSuperuser = false
    if (e.hasSuperuserAuth()) {
      isSuperuser = true
    } else {
      const auth = e.auth
      if (!auth) {
        return e.json(401, { message: 'Não autorizado.' })
      }
      const isMaster = auth.getBool('is_master')
      if (!isMaster) {
        return e.json(403, { message: 'Acesso restrito ao acesso mãe.' })
      }
      actor = auth
    }

    const data = e.requestInfo().body || {}
    const id = String(data.id || '')
    if (!id) {
      return e.json(400, { message: 'id é obrigatório.' })
    }

    let rec = null
    try {
      rec = await e.app.findRecordById('_pb_users_auth_', id)
    } catch (_) {
      return e.json(404, { message: 'Usuário não encontrado.' })
    }

    // Nunca excluir o acesso mãe
    if (rec.getBool('is_master')) {
      return e.json(400, { message: 'O acesso mãe não pode ser excluído.' })
    }

    // Não excluir o próprio usuário logado
    if (actor && rec.id === actor.id) {
      return e.json(400, { message: 'Você não pode excluir o seu próprio usuário.' })
    }

    // Não excluir o último administrador ativo da imobiliária
    if (rec.getString('role') === 'admin' && rec.getBool('is_active')) {
      const activeAdmins = await e.app.findRecordsByFilter(
        '_pb_users_auth_',
        "role = 'admin' && is_active = true && is_master = false",
        '-created',
        500,
        0,
      )
      if (activeAdmins.length <= 1) {
        return e.json(400, {
          message:
            'Este é o último administrador ativo da imobiliária. Promova outro usuário a administrador antes de excluí-lo.',
        })
      }
    }

    const targetName = rec.getString('name')
    const targetEmail = rec.getString('email')
    const targetRole = rec.getString('role')

    // Vínculo com parceiro: apenas desvincular (nunca apagar o parceiro)
    let partnerUnlinked = false
    let partnerId = ''
    if (rec.getString('partner_id')) {
      partnerId = rec.getString('partner_id')
      try {
        const partnerRec = await e.app.findRecordById('partners', partnerId)
        if (partnerRec.getString('user_id') === rec.id) {
          partnerRec.set('user_id', '')
          partnerRec.set('has_login', false)
          await e.app.save(partnerRec)
        }
        partnerUnlinked = true
      } catch (_) {
        partnerUnlinked = false
      }
    }

    // Auditoria antes de excluir (grava nome/e-mail de quem agiu e de quem foi excluído)
    try {
      const auditCol = e.app.findCollectionByNameOrId('users_admin_audit')
      const audit = new PbRecord(auditCol)
      audit.set('action_type', 'usuario_excluido')
      audit.set('target_user_id', rec.id)
      audit.set('target_user_name', targetName)
      audit.set('target_user_email', targetEmail)
      audit.set('target_user_role', targetRole)
      audit.set('partner_unlinked', partnerUnlinked)
      audit.set('partner_id', partnerId)
      audit.set('actor_user_id', isSuperuser ? 'superuser' : actor ? actor.id : '')
      audit.set(
        'actor_user_name',
        isSuperuser ? 'Superusuário (deploy)' : actor ? actor.getString('name') : '',
      )
      audit.set('actor_user_email', isSuperuser ? '' : actor ? actor.getString('email') : '')
      await e.app.save(audit)
    } catch (auditErr) {
      console.warn('Falha ao registrar auditoria de exclusão de usuário:', auditErr.message)
    }

    try {
      await e.app.delete(rec)
    } catch (delErr) {
      return e.json(500, {
        message:
          'Falha ao excluir o usuário: ' + (delErr && delErr.message ? delErr.message : delErr),
      })
    }

    return e.json(200, {
      success: true,
      message: 'Usuário excluído.',
      partner_unlinked: partnerUnlinked,
    })
  })
}
