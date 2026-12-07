const {
    extrairNumeroLimpo,
    verificarDonoMensagem,
    adicionarDono
} = require("../database/donoHelper")

async function resolverAlvoDono(sock, msg, textoRecebido) {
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

    const argNumero = texto.replace(/^\/adddono\s*/i, "").replace(/\D/g, "")
    if (argNumero.length >= 10) {
        return { numero: argNumero, mentionJid: `${argNumero}@s.whatsapp.net` }
    }

    return null
}

module.exports = {
    nome: "adddono",
    descricao: "Adiciona um novo dono do bot (apenas donos atuais ou o número do bot).",

    executar: async (sock, msg, textoRecebido) => {
        try {
            const jid = msg.key.remoteJid
            const ehDono = await verificarDonoMensagem(sock, msg)

            if (!ehDono) {
                return sock.sendMessage(jid, {
                    text: "⛔ Acesso negado. Apenas donos do bot ou o número conectado no bot podem usar `/adddono`."
                }, { quoted: msg })
            }

            const alvo = await resolverAlvoDono(sock, msg, textoRecebido)
            if (!alvo || !alvo.numero) {
                return sock.sendMessage(jid, {
                    text:
`👑 *ADICIONAR DONO DO BOT*

Marque alguém, responda a mensagem da pessoa ou informe o número com DDI+DDD!
*Exemplos:*
• \`/adddono @pessoa\`
• \`/adddono 5551981746562\``
                }, { quoted: msg })
            }

            const res = adicionarDono(alvo.numero)

            if (!res.ok && res.motivo === "ja_dono") {
                return sock.sendMessage(jid, {
                    text: `👑 @${alvo.numero} já está cadastrado como dono(a) do bot!`,
                    mentions: [alvo.mentionJid]
                }, { quoted: msg })
            }

            if (!res.ok) {
                return sock.sendMessage(jid, {
                    text: "❌ Não foi possível adicionar esse número como dono."
                }, { quoted: msg })
            }

            await sock.sendMessage(jid, {
                text:
`👑✨ *NOVO DONO(A) DO BOT CADASTRADO!* ✨👑

• *Novo Dono:* @${res.numero}
• *Permissões:* Acesso total ao \`/menudono\` e a todos os comandos exclusivos do bot!`,
                mentions: [alvo.mentionJid]
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /ADDDONO:", err)
        }
    }
}