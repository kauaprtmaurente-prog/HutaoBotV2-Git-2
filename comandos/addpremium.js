const {
    verificarDonoMensagem,
    extrairNumeroLimpo
} = require("../database/donoHelper")
const {
    adicionarGrupoVip,
    adicionarUsuarioVip
} = require("../database/vipHelper")

async function resolverAlvoVip(sock, msg, textoRecebido) {
    const jid = msg.key.remoteJid
    const ctx =
        msg.message?.extendedTextMessage?.contextInfo ||
        msg.message?.imageMessage?.contextInfo ||
        msg.message?.videoMessage?.contextInfo ||
        {}

    const rawAlvo = ctx.mentionedJid?.[0] || ctx.participant || null

    if (rawAlvo) {
        let num = extrairNumeroLimpo(rawAlvo)
        if (jid.endsWith("@g.us")) {
            try {
                const grupo = await sock.groupMetadata(jid)
                const membro = (grupo?.participants || []).find(p => {
                    const campos = [p.id, p.jid, p.lid, p.phoneNumber].filter(Boolean)
                    return campos.includes(rawAlvo) || campos.some(c => extrairNumeroLimpo(c) === num)
                })
                if (membro) {
                    const telReal = membro.phoneNumber || membro.jid || membro.id
                    if (telReal && !String(telReal).endsWith("@lid")) {
                        num = extrairNumeroLimpo(telReal)
                    }
                }
            } catch {}
        }
        return { numero: num, mentionJid: rawAlvo }
    }

    const texto =
        textoRecebido ||
        msg.message?.conversation ||
        msg.message?.extendedTextMessage?.text ||
        ""

    const argNum = texto.replace(/^\/(addvip|addpremium)\s*/i, "").replace(/\D/g, "")
    if (argNum.length >= 10) {
        return { numero: argNum, mentionJid: `${argNum}@s.whatsapp.net` }
    }

    return null
}

module.exports = {
    nome: "addvip",
    descricao: "Libera VIP para um usuário específico (marcando/respondendo) ou para o grupo atual.",

    executar: async (sock, msg, textoRecebido) => {
        try {
            const jid = msg.key.remoteJid
            const ehDono = await verificarDonoMensagem(sock, msg)

            if (!ehDono) {
                return sock.sendMessage(jid, {
                    text: "⛔ Acesso negado. Apenas donos do bot podem ativar o VIP."
                }, { quoted: msg })
            }

            const alvoUsuario = await resolverAlvoVip(sock, msg, textoRecebido)

            // CASO 1: Marcou ou respondeu alguém -> VIP individual
            if (alvoUsuario && alvoUsuario.numero) {
                const res = adicionarUsuarioVip(alvoUsuario.numero)

                if (!res.ok && res.motivo === "ja_vip") {
                    return sock.sendMessage(jid, {
                        text: `⭐ @${alvoUsuario.numero} já possui acesso *VIP* ativo!`,
                        mentions: [alvoUsuario.mentionJid]
                    }, { quoted: msg })
                }

                return sock.sendMessage(jid, {
                    text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   ⭐👑 *𝐕𝐈𝐏 𝐈𝐍𝐃𝐈𝐕𝐈𝐃𝐔𝐀𝐋 𝐀𝐓𝐈𝐕𝐀𝐃𝐎* 👑⭐
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ 👤 *Membro VIP:* @${res.numero}
├ 🎫 *Modalidade:* VIP Pessoal
├ ✨ *Benefícios:* Acesso liberado ao \`/menuvip\`
│   e comandos exclusivos em qualquer chat!
╰━━━•❅•°•❈•°•❅•━━━╯`,
                    mentions: [alvoUsuario.mentionJid]
                }, { quoted: msg })
            }

            // CASO 2: Sem marcar ninguém -> VIP exclusivo para o grupo atual
            if (!jid.endsWith("@g.us")) {
                return sock.sendMessage(jid, {
                    text: "⛔ No privado, marque ou informe o número de quem vai receber o VIP (ex: `/addvip 5551981746562`)."
                }, { quoted: msg })
            }

            let nomeGrupo = "este grupo"
            try {
                const meta = await sock.groupMetadata(jid)
                if (meta?.subject) nomeGrupo = meta.subject
            } catch {}

            const ativouAgora = adicionarGrupoVip(jid)

            await sock.sendMessage(jid, {
                text: ativouAgora
                    ?
`╭━━━•❅•°•❈•°•❅•━━━╮
   ⭐🏰 *𝐕𝐈𝐏 𝐋𝐈𝐁𝐄𝐑𝐀𝐃𝐎 𝐏𝐀𝐑𝐀 𝐎 𝐆𝐑𝐔𝐏𝐎* 🏰⭐
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ 🏷️ *Grupo:* *${nomeGrupo}*
├ 🔒 *Escopo:* Exclusivo somente para este grupo
├ ✨ *Status:* Todos os membros deste grupo
│   já podem usar o \`/menuvip\` e comandos VIP!
╰━━━•❅•°•❈•°•❅•━━━╯`
                    : `⭐ O grupo *${nomeGrupo}* já está com o *VIP* ativo!`,
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /ADDVIP:", err)
        }
    }
}