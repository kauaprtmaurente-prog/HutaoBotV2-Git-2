const {
    verificarDonoMensagem,
    extrairNumeroLimpo
} = require("../database/donoHelper")
const {
    removerGrupoVip,
    removerUsuarioVip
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

    const argNum = texto.replace(/^\/(removervip|remvip|removepremium)\s*/i, "").replace(/\D/g, "")
    if (argNum.length >= 10) {
        return { numero: argNum, mentionJid: `${argNum}@s.whatsapp.net` }
    }

    return null
}

module.exports = {
    nome: "removervip",
    descricao: "Remove o VIP de um usuário (marcando/respondendo) ou do grupo atual.",

    executar: async (sock, msg, textoRecebido) => {
        try {
            const jid = msg.key.remoteJid
            const ehDono = await verificarDonoMensagem(sock, msg)

            if (!ehDono) {
                return sock.sendMessage(jid, {
                    text: "⛔ Acesso negado. Apenas donos do bot podem remover o VIP."
                }, { quoted: msg })
            }

            const alvoUsuario = await resolverAlvoVip(sock, msg, textoRecebido)

            if (alvoUsuario && alvoUsuario.numero) {
                const removeu = removerUsuarioVip(alvoUsuario.numero)
                return sock.sendMessage(jid, {
                    text: removeu
                        ? `❌ VIP individual de @${alvoUsuario.numero} foi removido.`
                        : `⚠️ @${alvoUsuario.numero} não estava na lista de VIPs individuais (lembre-se que donos sempre têm VIP).`,
                    mentions: [alvoUsuario.mentionJid]
                }, { quoted: msg })
            }

            if (!jid.endsWith("@g.us")) {
                return sock.sendMessage(jid, {
                    text: "⛔ Marque alguém ou informe o número para remover o VIP."
                }, { quoted: msg })
            }

            let nomeGrupo = "este grupo"
            try {
                const meta = await sock.groupMetadata(jid)
                if (meta?.subject) nomeGrupo = meta.subject
            } catch {}

            const removeuGrupo = removerGrupoVip(jid)
            await sock.sendMessage(jid, {
                text: removeuGrupo
                    ? `❌ O *VIP* do grupo *${nomeGrupo}* foi desativado.`
                    : `⚠️ O grupo *${nomeGrupo}* não estava com o VIP ativo.`
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /REMOVERVIP:", err)
        }
    }
}