const { verificarAcessoVip } = require("../database/vipHelper")
const { extrairNumeroRpg } = require("../database/rpgHelper")

function gerarBarraAmor(pct) {
    const blocosCheios = Math.round(pct / 10)
    const vazios = Math.max(0, 10 - blocosCheios)
    return "💖".repeat(blocosCheios) + "🤍".repeat(vazios)
}

function frasePorPorcentagem(pct) {
    if (pct >= 95) return "👑 *ALMAS GÊMEAS SUPREMAS!* A Hu Tao já até reservou o altar (e o caixão duplo para o futuro)!"
    if (pct >= 80) return "🔥 *QUÍMICA EXPLOSIVA!* Esse casal para o grupo inteiro quando aparece junto!"
    if (pct >= 65) return "💘 *MATCH VIP CONFIRMADO!* Só falta assumir no `/namorar`!"
    return "✨ *TEM POTENCIAL!* Com um empurrãozinho do destino VIP, esse romance decola!"
}

module.exports = {
    nome: "shipvip",
    descricao: "Calcula a compatibilidade suprema entre duas pessoas (exclusivo VIP).",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            const autor = msg.key.participantAlt || msg.key.participant || jid

            const acesso = await verificarAcessoVip(sock, msg)
            if (!acesso.vip) {
                return sock.sendMessage(jid, {
                    text: "🔒 O comando `/shipvip` é exclusivo para quem tem *VIP*."
                }, { quoted: msg })
            }

            const ctx =
                msg.message?.extendedTextMessage?.contextInfo ||
                msg.message?.imageMessage?.contextInfo ||
                msg.message?.videoMessage?.contextInfo ||
                {}

            const mencionados = Array.isArray(ctx.mentionedJid) ? ctx.mentionedJid : []
            let p1 = mencionados[0] || autor
            let p2 = mencionados[1] || ctx.participant || null

            if (mencionados.length === 1) {
                p1 = autor
                p2 = mencionados[0]
            }

            if (!p2) {
                return sock.sendMessage(jid, {
                    text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   💘⭐ *𝐂𝐎𝐌𝐀𝐍𝐃𝐎 /𝐒𝐇𝐈𝐏𝐕𝐈𝐏* ⭐💘
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ ✦ Marque duas pessoas ou marque uma para
│   calcular com você!
├ ✦ *Exemplos:*
│   \`/shipvip @pessoa1 @pessoa2\`
│   \`/shipvip @pessoa\`
╰━━━•❅•°•❈•°•❅•━━━╯`
                }, { quoted: msg })
            }

            const num1 = extrairNumeroRpg(p1) || String(p1).split("@")[0].split(":")[0]
            const num2 = extrairNumeroRpg(p2) || String(p2).split("@")[0].split(":")[0]

            // No ship VIP a afinidade mínima já começa alta (55% a 100%)
            const pct = Math.floor(Math.random() * 46) + 55
            const barra = gerarBarraAmor(pct)
            const frase = frasePorPorcentagem(pct)

            await sock.sendMessage(jid, {
                text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   💘👑 *𝐒𝐇𝐈𝐏 𝐒𝐔𝐏𝐑𝐄𝐌𝐎 𝐕𝐈𝐏* 👑💘
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ 💑 *Casal:* @${num1} ❤️ @${num2}
├ 📊 *Compatibilidade:* *${pct}%*
├ ${barra}
│
├ ${frase}
╰━━━•❅•°•❈•°•❅•━━━╯`,
                mentions: Array.from(new Set([p1, p2]))
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /SHIPVIP:", err)
        }
    }
}