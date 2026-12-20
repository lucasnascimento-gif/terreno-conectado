// @ts-nocheck
// Rotas portadas de pocketbase/hooks/partners.pb.js (mesma lógica, agora async sobre o Supabase).
import { PbRecord, env, sendMail } from '../compat'

const randomString = (n) => {
  const chars = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(n))
  return Array.from(bytes, (b) => chars[b % chars.length]).join('')
}

export function registerPartners(route) {
  route('POST', '/backend/v1/partner-portal/manage-user', async (e) => {
    if (!e.hasSuperuserAuth()) {
      const auth = e.auth
      if (!auth) {
        return e.json(401, { message: 'Não autorizado' })
      }

      // Apenas Admin e Gestor podem gerenciar acessos de parceiro
      const role = auth.getString('role')
      const isMaster = auth.getBool('is_master')
      if (role !== 'admin' && role !== 'gestor' && !isMaster) {
        return e.json(403, {
          message: 'Acesso negado: apenas Administradores e Gestores podem gerenciar acessos',
        })
      }
    }

    const data = e.requestInfo().body || {}
    const partnerId = data.partnerId
    const email = (data.email || '').trim().toLowerCase()
    const password = data.password
    const action = data.action || 'create' // 'create' | 'reset_password' | 'deactivate' | 'reactivate'

    if (!partnerId) {
      return e.json(400, { message: 'partnerId é obrigatório' })
    }

    let partnerRecord
    try {
      partnerRecord = await e.app.findRecordById('partners', partnerId)
    } catch (_) {
      return e.json(404, { message: 'Parceiro não encontrado' })
    }

    const usersCol = e.app.findCollectionByNameOrId('_pb_users_auth_')

    if (action === 'create') {
      if (!email || !password) {
        return e.json(400, { message: 'E-mail e senha são obrigatórios' })
      }
      if (password.length < 8) {
        return e.json(400, { message: 'A senha deve ter no mínimo 8 caracteres' })
      }

      let existingUser
      try {
        existingUser = await e.app.findAuthRecordByEmail('_pb_users_auth_', email)
      } catch (_) {
        existingUser = null
      }

      // Regra geral: um e-mail = um único login. Se o e-mail já tem usuário,
      // NUNCA criamos um segundo cadastro — apenas vincula (o que muda é o papel/vínculo).
      let linkedExisting = 'none'
      if (existingUser) {
        const existingRole = existingUser.getString('role')
        if (existingRole === 'parceiro' || existingUser.id === partnerRecord.getString('user_id')) {
          // Já é login de parceiro: (re)vincula ao parceiro atual
          if (password) {
            existingUser.setPassword(password)
          }
          existingUser.set('name', partnerRecord.getString('name'))
          existingUser.set('role', 'parceiro')
          existingUser.set('partner_id', partnerRecord.id)
          existingUser.set('is_active', true)
          existingUser.setVerified(true)
          await e.app.save(existingUser)
          linkedExisting = 'partner'
        } else {
          // E-mail de membro da equipe: mantém o papel da equipe e apenas vincula
          // o login existente ao parceiro (partners.user_id), sem tocar no usuário
          existingUser.setVerified(true)
          await e.app.save(existingUser)
          linkedExisting = 'team'
        }
      } else {
        const newUser = new PbRecord(usersCol)
        newUser.setEmail(email)
        newUser.setPassword(password)
        newUser.setVerified(true)
        newUser.set('name', partnerRecord.getString('name'))
        newUser.set('role', 'parceiro')
        newUser.set('partner_id', partnerRecord.id)
        newUser.set('is_active', true)
        if (partnerRecord.getString('phone')) {
          newUser.set('phone', partnerRecord.getString('phone'))
        }
        await e.app.save(newUser)
        existingUser = newUser
      }

      partnerRecord.set('user_id', existingUser.id)
      partnerRecord.set('login_email', email)
      partnerRecord.set('has_login', true)
      await e.app.save(partnerRecord)

      return e.json(200, {
        success: true,
        userId: existingUser.id,
        email: email,
      })
    }

    if (action === 'reset_password') {
      if (!password || password.length < 8) {
        return e.json(400, { message: 'Nova senha deve ter no mínimo 8 caracteres' })
      }
      const userId = partnerRecord.getString('user_id')
      if (!userId) {
        return e.json(400, { message: 'Parceiro não possui usuário vinculado' })
      }
      const userRec = await e.app.findRecordById('_pb_users_auth_', userId)
      userRec.setPassword(password)
      userRec.set('is_active', true)
      await e.app.save(userRec)
      return e.json(200, { success: true, message: 'Senha atualizada com sucesso' })
    }

    if (action === 'deactivate') {
      const userId = partnerRecord.getString('user_id')
      if (userId) {
        try {
          const userRec = await e.app.findRecordById('_pb_users_auth_', userId)
          userRec.set('is_active', false)
          await e.app.save(userRec)
        } catch (_) {}
      }
      partnerRecord.set('has_login', false)
      await e.app.save(partnerRecord)
      return e.json(200, { success: true, message: 'Login do parceiro desativado com sucesso' })
    }

    if (action === 'reactivate') {
      const userId = partnerRecord.getString('user_id')
      if (!userId) {
        return e.json(400, { message: 'Parceiro não possui usuário vinculado para reativar' })
      }
      try {
        const userRec = await e.app.findRecordById('_pb_users_auth_', userId)
        userRec.set('is_active', true)
        await e.app.save(userRec)
      } catch (_) {}
      partnerRecord.set('has_login', true)
      await e.app.save(partnerRecord)
      return e.json(200, { success: true, message: 'Login do parceiro reativado com sucesso' })
    }

    return e.json(400, { message: 'Ação desconhecida' })
  })

  route('POST', '/backend/v1/partners/batch-import', async (e) => {
    if (!e.hasSuperuserAuth()) {
      const auth = e.auth
      if (!auth) {
        return e.json(401, { message: 'Não autorizado: faça login para continuar.' })
      }
      const role = auth.getString('role')
      const isMaster = auth.getBool('is_master')
      if (role !== 'admin' && role !== 'gestor' && !isMaster) {
        return e.json(403, {
          message: 'Apenas Administradores e Gestores podem importar parceiros.',
        })
      }
    }

    const body = e.requestInfo().body || {}
    const items = Array.isArray(body.items) ? body.items : []
    const updates = Array.isArray(body.updates) ? body.updates : []

    if (items.length === 0 && updates.length === 0) {
      return e.json(400, { message: 'Nenhum parceiro para criar ou atualizar.' })
    }

    const partnersCol = e.app.findCollectionByNameOrId('partners')

    let createdCount = 0
    let updatedCount = 0
    let skippedCount = 0
    let errorCount = 0
    const details = []

    // 1. Processar atualizações de parceiros existentes
    for (let i = 0; i < updates.length; i++) {
      const u = updates[i] || {}
      const pId = String(u.id || '').trim()
      if (!pId) continue

      try {
        let partnerRec
        try {
          partnerRec = await e.app.findRecordById('partners', pId)
        } catch (_) {
          partnerRec = null
        }

        if (!partnerRec) {
          errorCount++
          details.push({
            name: u.name || 'Parceiro desconhecido',
            email: u.email || '',
            status: 'error',
            message: 'Parceiro não encontrado no banco',
          })
          continue
        }

        // Preencher campos que estejam vazios no registro existente
        const curContact = partnerRec.getString('contact_name')
        if (!curContact && u.contact_name) partnerRec.set('contact_name', u.contact_name)

        const curPhone = partnerRec.getString('phone')
        if (!curPhone && u.phone) partnerRec.set('phone', u.phone)

        const curWhatsapp = partnerRec.getString('whatsapp')
        if (!curWhatsapp && u.whatsapp) partnerRec.set('whatsapp', u.whatsapp)

        const curEmail = partnerRec.getString('email')
        if (!curEmail && u.email) partnerRec.set('email', u.email)

        // Se não possui contacts_data mas tem contato agora, gerar
        const curContactsRaw = partnerRec.getString('contacts_data')
        if (!curContactsRaw || curContactsRaw === '[]' || curContactsRaw === '') {
          const cName = partnerRec.getString('contact_name') || u.contact_name || ''
          const cPhone =
            partnerRec.getString('phone') ||
            partnerRec.getString('whatsapp') ||
            u.phone ||
            u.whatsapp ||
            ''
          const cEmail = partnerRec.getString('email') || u.email || ''
          if (cName || cPhone || cEmail) {
            partnerRec.set(
              'contacts_data',
              JSON.stringify([
                {
                  id: 'c_' + Date.now().toString(36),
                  name: cName,
                  phone: cPhone,
                  email: cEmail,
                  role: '',
                },
              ]),
            )
          }
        }

        // Anexar / mesclar produtos
        if (Array.isArray(u.products) && u.products.length > 0) {
          let currentProds = []
          try {
            const rawProds = partnerRec.get('products')
            if (Array.isArray(rawProds)) currentProds = rawProds
            else if (typeof rawProds === 'string' && rawProds) currentProds = JSON.parse(rawProds)
          } catch (_) {
            currentProds = []
          }
          const mergedProds = Array.from(new Set([...(currentProds || []), ...u.products]))
          partnerRec.set('products', JSON.stringify(mergedProds))
        }

        // Anexar / mesclar operating_regions
        if (Array.isArray(u.operating_regions) && u.operating_regions.length > 0) {
          let currentRegs = []
          try {
            const rawRegs = partnerRec.get('operating_regions')
            if (Array.isArray(rawRegs)) currentRegs = rawRegs
            else if (typeof rawRegs === 'string' && rawRegs) currentRegs = JSON.parse(rawRegs)
          } catch (_) {
            currentRegs = []
          }
          const mergedRegs = Array.from(new Set([...(currentRegs || []), ...u.operating_regions]))
          partnerRec.set('operating_regions', JSON.stringify(mergedRegs))
        }

        // Notes: se houver nota nova montada (site / outros reps), mesclar
        if (u.notes) {
          const curNotes = partnerRec.getString('notes') || ''
          if (!curNotes) {
            partnerRec.set('notes', u.notes)
          } else if (u.notes && curNotes.indexOf(u.notes) === -1) {
            partnerRec.set('notes', curNotes + '\n\n' + u.notes)
          }
        }

        await e.app.save(partnerRec)
        updatedCount++
        details.push({
          name: partnerRec.getString('name') || u.name,
          email: partnerRec.getString('email') || u.email || '',
          status: 'updated',
          partnerId: partnerRec.id,
        })
      } catch (upErr) {
        errorCount++
        details.push({
          name: u.name || 'Erro ao atualizar',
          email: u.email || '',
          status: 'error',
          message: String(upErr && upErr.message ? upErr.message : upErr),
        })
      }
    }

    // 2. Processar novas criações de parceiros
    for (let i = 0; i < items.length; i++) {
      const raw = items[i] || {}
      const companyName = String(raw.name || '').trim()

      if (!companyName) {
        skippedCount++
        continue
      }

      try {
        const partnerRec = new PbRecord(partnersCol)
        partnerRec.set('name', companyName)
        if (raw.contact_name) partnerRec.set('contact_name', raw.contact_name)
        if (raw.phone) partnerRec.set('phone', raw.phone)
        if (raw.whatsapp) partnerRec.set('whatsapp', raw.whatsapp)
        if (raw.email) partnerRec.set('email', raw.email)

        partnerRec.set('partner_type', raw.partner_type || 'Construtor / Construtora')
        partnerRec.set('is_active', raw.is_active !== false)
        partnerRec.set('has_login', false)
        partnerRec.set('default_permission', raw.default_permission || 'view')
        partnerRec.set('allowed_stages', '[]')
        partnerRec.set('allowed_land_ids', '[]')
        partnerRec.set('land_permissions', '{}')

        if (raw.contact_name || raw.phone || raw.whatsapp || raw.email) {
          partnerRec.set(
            'contacts_data',
            JSON.stringify([
              {
                id: 'c_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
                name: raw.contact_name || '',
                phone: raw.phone || raw.whatsapp || '',
                email: raw.email || '',
                role: '',
              },
            ]),
          )
        } else {
          partnerRec.set('contacts_data', '[]')
        }

        if (raw.notes) {
          partnerRec.set('notes', raw.notes)
        }

        if (Array.isArray(raw.products) && raw.products.length > 0) {
          partnerRec.set('products', JSON.stringify(raw.products))
        } else {
          partnerRec.set('products', '[]')
        }

        if (Array.isArray(raw.operating_regions) && raw.operating_regions.length > 0) {
          partnerRec.set('operating_regions', JSON.stringify(raw.operating_regions))
        } else {
          partnerRec.set('operating_regions', '[]')
        }

        await e.app.save(partnerRec)
        createdCount++
        details.push({
          name: companyName,
          email: raw.email || '',
          status: 'created',
          partnerId: partnerRec.id,
        })
      } catch (crErr) {
        errorCount++
        details.push({
          name: companyName,
          email: raw.email || '',
          status: 'error',
          message: String(crErr && crErr.message ? crErr.message : crErr),
        })
      }
    }

    return e.json(200, {
      success: true,
      total: items.length + updates.length,
      created: createdCount,
      updated: updatedCount,
      skipped: skippedCount,
      errors: errorCount,
      details: details,
    })
  })

  route('POST', '/backend/v1/emails/send-presentation', async (e) => {
    const auth = e.auth
    if (!auth) {
      return e.json(401, { message: 'Não autorizado: faça login para continuar.' })
    }

    const role = auth.getString('role')
    if (role !== 'admin' && role !== 'gestor') {
      return e.json(403, {
        message:
          'Acesso negado: apenas Administradores e Gestores têm permissão para enviar e-mails de terrenos.',
      })
    }

    const body = e.requestInfo().body || {}
    const landId = body.landId
    const rawRecipients = body.recipients || []
    const rawCc = body.cc || []
    const rawBcc = body.bcc || []
    const recipientName = (body.recipientName || '').trim()
    const customSubject = (body.subject || '').trim()
    const complementaryMessage = (body.complementaryMessage || '').trim()
    const selectedDocIds = Array.isArray(body.selectedDocIds) ? body.selectedDocIds : []
    const customSignature = (body.customSignature || '').trim()

    if (!landId) {
      return e.json(400, { message: 'ID do terreno é obrigatório.' })
    }

    // Sanitizar e validar destinatários
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    const sanitizeList = (list) => {
      if (!Array.isArray(list)) return []
      return list
        .map((item) => (typeof item === 'string' ? item.trim().toLowerCase() : ''))
        .filter((em) => em && emailRegex.test(em))
    }

    const recipients = sanitizeList(rawRecipients)
    const cc = sanitizeList(rawCc)
    const bcc = sanitizeList(rawBcc)

    if (recipients.length === 0) {
      return e.json(400, { message: 'Pelo menos um e-mail de destinatário válido é obrigatório.' })
    }

    // Trava de segurança no servidor: todo destinatário (Para/CC/CCO) deve pertencer ao
    // cadastro de parceiros (e-mail principal ou de um contato do parceiro).
    const partnerAllowed = {}
    try {
      const partnersList = await e.app.findRecordsByFilter(
        'partners',
        'is_active = true',
        '',
        5000,
        0,
      )
      for (let pi = 0; pi < partnersList.length; pi++) {
        const p = partnersList[pi]
        const mainEmail = p.getString('email').trim().toLowerCase()
        if (mainEmail) {
          partnerAllowed[mainEmail] = true
        }
        try {
          const contactsRaw = p.getString('contacts_data')
          if (contactsRaw) {
            const contacts = JSON.parse(contactsRaw)
            if (Array.isArray(contacts)) {
              for (let ci = 0; ci < contacts.length; ci++) {
                const rawContactEmail = (contacts[ci] && contacts[ci].email) || ''
                const contactEmail = String(rawContactEmail)
                  .trim()
                  .toLowerCase()
                  .replace(/^.*<\s*/i, '')
                  .replace(/\s*>.*$/i, '')
                  .trim()
                if (contactEmail) {
                  partnerAllowed[contactEmail] = true
                }
              }
            }
          }
        } catch (_) {}
      }
    } catch (partnersErr) {
      // Sem acesso à coleção de parceiros não há como validar a origem: bloquear o envio.
      return e.json(500, {
        message:
          'Não foi possível validar os destinatários contra o cadastro de parceiros. Envio cancelado.',
      })
    }

    const isPartnerEmail = (em) => partnerAllowed[em] === true
    const rejectUnknown = (list, fieldName) => {
      const unknown = []
      for (let i = 0; i < list.length; i++) {
        if (!isPartnerEmail(list[i])) {
          unknown.push(list[i])
        }
      }
      if (unknown.length > 0) {
        return unknown
      }
      return null
    }

    const unknownTo = rejectUnknown(recipients, 'Para')
    if (unknownTo) {
      return e.json(403, {
        message:
          'Envio bloqueado: os destinatários devem ser parceiros cadastrados (' +
          unknownTo.join(', ') +
          ' não consta no cadastro).',
      })
    }
    const unknownCc = rejectUnknown(cc, 'CC')
    if (unknownCc) {
      return e.json(403, {
        message:
          'Envio bloqueado: os destinatários em CC devem ser parceiros cadastrados (' +
          unknownCc.join(', ') +
          ' não consta no cadastro).',
      })
    }
    const unknownBcc = rejectUnknown(bcc, 'CCO')
    if (unknownBcc) {
      return e.json(403, {
        message:
          'Envio bloqueado: os destinatários em CCO devem ser parceiros cadastrados (' +
          unknownBcc.join(', ') +
          ' não consta no cadastro).',
      })
    }

    // Carregar dados atualizados do terreno
    let land
    try {
      land = await e.app.findRecordById('lands', landId)
    } catch (_) {
      return e.json(404, { message: 'Terreno não encontrado.' })
    }

    const landCode = land.getString('code') || 'TRN'
    const landName = land.getString('name') || 'Terreno'
    const landCity = land.getString('city') || ''
    const landState = land.getString('state') || ''
    const landAddress = land.getString('address') || ''
    const landAddressNum = land.getString('address_number') || ''
    const landNeighborhood = land.getString('neighborhood') || ''
    const totalArea = land.getFloat('total_area')
    const totalPrice = land.getFloat('total_price')
    const sqmPrice = land.getFloat('sqm_price')
    const productFaixa = land.getString('product_faixa_display') || ''

    // Formatação pt-BR
    const formatMoney = (val) => {
      if (!val || val <= 0) return 'Não informado'
      const parts = val.toFixed(2).split('.')
      const intPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.')
      return 'R$ ' + intPart + ',' + parts[1]
    }

    const formatM2 = (val) => {
      if (!val || val <= 0) return 'Não informado'
      const parts = val.toFixed(2).split('.')
      const intPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.')
      return intPart + (parts[1] !== '00' ? ',' + parts[1] : '') + ' m²'
    }

    // Buscar documentos anexados selecionados
    const attachedDocsMetadata = []
    const allAttachmentUrls = []
    const attachmentFiles = []

    if (selectedDocIds.length > 0) {
      for (let i = 0; i < selectedDocIds.length; i++) {
        const docId = selectedDocIds[i]
        try {
          const docRecord = await e.app.findRecordById('land_documents', docId)
          if (docRecord.getString('land_id') === landId) {
            const fileName = docRecord.getString('file')
            if (fileName) {
              const fileUrl = ''
              allAttachmentUrls.push(fileUrl)
              attachmentFiles.push({
                key: docRecord.baseFilesPath() + '/' + fileName,
                name: fileName,
              })
              attachedDocsMetadata.push({
                id: docRecord.id,
                title: docRecord.getString('title') || fileName,
                category: docRecord.getString('category') || 'Documento',
                fileName: fileName,
                url: fileUrl,
              })
            }
          }
        } catch (_) {}
      }
    }

    // Assunto padrão ou customizado
    const defaultSubject =
      'Terreno Conectado | Apresentação de Terreno – ' +
      landName +
      (landCity && landState ? ' – ' + landCity + '/' + landState : '')
    const subject = customSubject || defaultSubject

    // Montar itens de resumo (Apenas campos com valor efetivo, nunca inventar nem zero)
    const summaryRows = []
    summaryRows.push({ label: 'Identificação', value: landName + ' (' + landCode + ')' })

    let fullAddress = ''
    if (landAddress) fullAddress += landAddress
    if (landAddressNum) fullAddress += (fullAddress ? ', ' : '') + landAddressNum
    if (landNeighborhood) fullAddress += (fullAddress ? ' – ' : '') + landNeighborhood
    if (fullAddress) {
      summaryRows.push({ label: 'Endereço', value: fullAddress })
    }

    if (landCity || landState) {
      summaryRows.push({
        label: 'Cidade / Estado',
        value: (landCity || '') + (landCity && landState ? '/' : '') + (landState || ''),
      })
    }

    if (totalArea && totalArea > 0) {
      summaryRows.push({ label: 'Metragem Total', value: formatM2(totalArea) })
    } else {
      summaryRows.push({ label: 'Metragem Total', value: 'Não informado' })
    }

    if (totalPrice && totalPrice > 0) {
      summaryRows.push({ label: 'Valor Total Pretendido', value: formatMoney(totalPrice) })
    } else {
      summaryRows.push({ label: 'Valor Total Pretendido', value: 'Não informado' })
    }

    if (sqmPrice && sqmPrice > 0) {
      summaryRows.push({ label: 'Valor do m²', value: formatMoney(sqmPrice) + '/m²' })
    }

    if (productFaixa) {
      summaryRows.push({ label: 'Tipo de Produto / Faixa', value: productFaixa })
    }

    // Assinatura
    const senderName = auth.getString('name') || 'Terreno Conectado'
    const senderEmail = auth.getString('email') || ''
    const defaultSignature = senderName + '<br><strong>Terreno Conectado</strong>'
    const signatureHtml = customSignature
      ? customSignature.replace(/\n/g, '<br>')
      : defaultSignature

    // Gerar HTML Corporativo Terreno Conectado
    let html = ''
    html += '<!DOCTYPE html>'
    html += '<html lang="pt-BR">'
    html += '<head>'
    html += '<meta charset="UTF-8">'
    html += '<meta name="viewport" content="width=device-width, initial-scale=1.0">'
    html += '<title>' + subject + '</title>'
    html += '</head>'
    html +=
      '<body style="margin: 0; padding: 0; background-color: #f4f1ec; font-family: -apple-system, BlinkMacSystemFont, \'Segoe UI\', Roboto, Helvetica, Arial, sans-serif; color: #26241f; line-height: 1.5;">'
    html +=
      '<table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f4f1ec; padding: 24px 12px;">'
    html += '<tr><td align="center">'
    html +=
      '<table width="600" cellpadding="0" cellspacing="0" border="0" style="max-width: 600px; width: 100%; background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03); border: 1px solid #e0ddd6;">'

    // Header da marca (terracota)
    html += '<tr><td style="background-color: #1a1a18; padding: 24px 32px; text-align: left;">'
    html += '<table width="100%" cellpadding="0" cellspacing="0" border="0">'
    html += '<tr>'
    html += '<td>'
    html +=
      '<span style="color: #c2571f; font-size: 11px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase;">Terreno Conectado • Conectamos potencial. Revelamos valor</span>'
    html +=
      '<h1 style="color: #ffffff; font-size: 22px; font-weight: 700; margin: 4px 0 0 0; line-height: 1.2;">Apresentação de Terreno</h1>'
    html += '</td>'
    html += '</tr>'
    html += '</table>'
    html += '</td></tr>'

    // Conteúdo Principal
    html += '<tr><td style="padding: 28px 32px;">'

    // Saudação
    if (recipientName) {
      html +=
        '<p style="font-size: 15px; color: #334155; margin: 0 0 16px 0;">Olá, <strong>' +
        recipientName +
        '</strong>,</p>'
    } else {
      html += '<p style="font-size: 15px; color: #334155; margin: 0 0 16px 0;">Olá,</p>'
    }

    html +=
      '<p style="font-size: 14px; color: #475569; margin: 0 0 20px 0;">Apresentamos a seguir o resumo executivo e os dados consolidados do terreno <strong>' +
      landName +
      '</strong> sob gestão da Terreno Conectado.</p>'

    // Mensagem complementar opcional
    if (complementaryMessage) {
      html +=
        '<div style="background-color: #f1f5f9; border-left: 4px solid #3b82f6; padding: 14px 18px; border-radius: 6px; margin: 0 0 24px 0;">'
      html +=
        '<span style="display: block; font-size: 11px; font-weight: 700; color: #1e40af; text-transform: uppercase; margin-bottom: 4px;">Mensagem de Acompanhamento</span>'
      html +=
        '<p style="font-size: 13px; color: #334155; margin: 0; white-space: pre-wrap;">' +
        complementaryMessage.replace(/\n/g, '<br>') +
        '</p>'
      html += '</div>'
    }

    // Tabela de Resumo Técnico
    html +=
      '<div style="border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; margin-bottom: 24px;">'
    html +=
      '<div style="background-color: #f8fafc; padding: 10px 16px; border-bottom: 1px solid #e2e8f0;">'
    html +=
      '<strong style="font-size: 12px; color: #1e40af; text-transform: uppercase; letter-spacing: 0.5px;">Resumo Executivo do Terreno</strong>'
    html += '</div>'
    html +=
      '<table width="100%" cellpadding="8" cellspacing="0" border="0" style="font-size: 13px;">'

    for (let s = 0; s < summaryRows.length; s++) {
      const row = summaryRows[s]
      const bg = s % 2 === 0 ? '#ffffff' : '#f8fafc'
      html += '<tr style="background-color: ' + bg + ';">'
      html +=
        '<td width="38%" style="padding: 10px 16px; color: #64748b; font-weight: 600; border-bottom: 1px solid #f1f5f9;">' +
        row.label +
        '</td>'
      html +=
        '<td width="62%" style="padding: 10px 16px; color: #0f172a; font-weight: 700; border-bottom: 1px solid #f1f5f9;">' +
        row.value +
        '</td>'
      html += '</tr>'
    }

    html += '</table>'
    html += '</div>'

    // Relação de Documentos Anexados
    if (attachedDocsMetadata.length > 0) {
      html +=
        '<div style="background-color: #eff6ff; border: 1px solid #bfdbfe; border-radius: 8px; padding: 16px; margin-bottom: 24px;">'
      html +=
        '<strong style="font-size: 12px; color: #1e40af; display: block; margin-bottom: 8px; text-transform: uppercase; letter-spacing: 0.5px;">Documentos Anexados a esta Apresentação</strong>'
      html += '<ul style="margin: 0; padding-left: 20px; color: #1e3a8a; font-size: 13px;">'
      for (let d = 0; d < attachedDocsMetadata.length; d++) {
        const doc = attachedDocsMetadata[d]
        html +=
          '<li style="margin-bottom: 4px;"><strong>' +
          doc.title +
          '</strong> <span style="color: #60a5fa;">(' +
          doc.category +
          ')</span></li>'
      }
      html += '</ul>'
      html += '</div>'
    }

    // Assinatura
    html +=
      '<div style="border-top: 1px solid #e2e8f0; padding-top: 20px; font-size: 13px; color: #475569;">'
    html += '<p style="margin: 0 0 4px 0; color: #64748b;">Atenciosamente,</p>'
    html += '<div>' + signatureHtml + '</div>'
    html += '</div>'

    html += '</td></tr>'

    // Footer Corporativo
    html +=
      '<tr><td style="background-color: #f4f1ec; padding: 18px 32px; border-top: 1px solid #e0ddd6; text-align: center; font-size: 11px; color: #8a877f;">'
    html += '<p style="margin: 0;">Terreno Conectado — Conectamos potencial. Revelamos valor</p>'
    html +=
      '<p style="margin: 4px 0 0 0;">Este e-mail corporativo foi gerado e enviado diretamente pela plataforma interna de CRM.</p>'
    html += '</td></tr>'

    html += '</table>'
    html += '</td></tr>'
    html += '</table>'
    html += '</body>'
    html += '</html>'

    // Envio pelo SMTP configurado nas variáveis SMTP_* da Netlify. O remetente é
    // o endereço do sistema; as respostas vão para o usuário que enviou (Reply-To).
    let connectorResult = null
    let sendStatus = 'enviado'
    let providerMessageId = ''
    let sendErrorMessage = ''

    try {
      const meta = e.app.settings().meta
      const attachments = []
      for (let ai = 0; ai < attachmentFiles.length; ai++) {
        const af = attachmentFiles[ai]
        try {
          const content = await e.app.readFile(af.key)
          let attName = af.name
          if (attachments.some((x) => x.filename === attName)) attName = ai + '_' + attName
          attachments.push({ filename: attName, content })
        } catch (fileErr) {
          console.warn(
            'send-presentation: anexo não encontrado:',
            af.key,
            fileErr.message || fileErr,
          )
        }
      }

      const headers = {}
      if (senderEmail) headers['Reply-To'] = senderEmail

      providerMessageId = await sendMail({
        from: {
          address: meta.senderAddress,
          name: senderName + ' | ' + (meta.senderName || 'Terreno Conectado'),
        },
        to: recipients.map((r) => ({ address: r })),
        cc: cc.map((r) => ({ address: r })),
        bcc: bcc.map((r) => ({ address: r })),
        subject: subject,
        html: html,
        headers: headers,
        attachments: attachments,
      })
      connectorResult = { successful: true }
    } catch (err) {
      sendStatus = 'falha'
      sendErrorMessage = err.message || String(err)
      connectorResult = { successful: false }
    }

    // Registrar histórico na coleção email_sends
    let emailSendRecord = null
    try {
      const emailSendsCol = e.app.findCollectionByNameOrId('email_sends')
      emailSendRecord = new PbRecord(emailSendsCol)
      emailSendRecord.set('land_id', landId)
      emailSendRecord.set('land_code', landCode)
      emailSendRecord.set('land_name', landName)
      emailSendRecord.set('recipients', JSON.stringify(recipients))
      emailSendRecord.set('cc', JSON.stringify(cc))
      emailSendRecord.set('bcc', JSON.stringify(bcc))
      emailSendRecord.set('recipient_name', recipientName)
      emailSendRecord.set('subject', subject)
      emailSendRecord.set('message_notes', complementaryMessage)
      emailSendRecord.set('sent_by_id', auth.id)
      emailSendRecord.set('sent_by_name', senderName)
      emailSendRecord.set('sent_by_email', senderEmail)
      emailSendRecord.set('attached_docs', JSON.stringify(attachedDocsMetadata))
      emailSendRecord.set('attachments_count', attachedDocsMetadata.length)
      emailSendRecord.set('attachments_size_bytes', 0)
      emailSendRecord.set('status', sendStatus)
      emailSendRecord.set('provider_message_id', providerMessageId)
      emailSendRecord.set('error_message', sendErrorMessage)
      emailSendRecord.set(
        'metadata',
        JSON.stringify({
          connectorResult: connectorResult ? { successful: connectorResult.successful } : null,
        }),
      )
      await e.app.save(emailSendRecord)
    } catch (saveErr) {
      console.warn('Erro ao salvar registro de histórico de e-mail:', saveErr.message)
    }

    // Registrar também no histórico geral do terreno (land_history)
    try {
      const landHistCol = e.app.findCollectionByNameOrId('land_history')
      const hist = new PbRecord(landHistCol)
      hist.set('land_id', landId)
      hist.set('action_type', 'email_send')
      const histDesc =
        sendStatus === 'enviado'
          ? 'Apresentação enviada por e-mail para ' +
            recipients.join(', ') +
            ' (' +
            attachedDocsMetadata.length +
            ' anexos)'
          : 'Tentativa de envio de e-mail com falha para ' +
            recipients.join(', ') +
            ': ' +
            sendErrorMessage
      hist.set('description', histDesc)
      hist.set('user_id', auth.id)
      hist.set('user_name', senderName)
      hist.set(
        'details_json',
        JSON.stringify({
          subject: subject,
          recipients: recipients,
          status: sendStatus,
          attachments_count: attachedDocsMetadata.length,
          providerMessageId: providerMessageId,
        }),
      )
      await e.app.save(hist)
    } catch (_) {}

    if (sendStatus === 'falha') {
      return e.json(400, {
        success: false,
        message: 'Não foi possível enviar o e-mail: ' + sendErrorMessage,
        error: sendErrorMessage,
      })
    }

    return e.json(200, {
      success: true,
      message: 'E-mail enviado com sucesso!',
      providerMessageId: providerMessageId,
      recordId: emailSendRecord ? emailSendRecord.id : null,
    })
  })
}
