const { obterTopCornoGrupo } = require("../database/rankCornoHelper")
const { obterMetadataGrupoRapido } = require("../database/grupoHelper")

function formatarRestanteSemana(ms) {
    const totalHoras = Math.max(1, Math.ceil(ms / 3600000))
    const dias = Math.floor(totalHoras / 24)
    const horas = totalHoras % 24
    if (dias > 0 && horas > 0) return `${dias}d ${horas}h`
    if (dias > 0) return `${dias}d`
    return `${horas}h`
}

function medalhaPosicao(idx) {
    if (idx === 0) return "🥇"
    if (idx === 1) return "🥈"
    if (idx === 2) return "🥉"
    return `🏅`
}

function tituloCorno(pct) {
    if (pct >= 90) return "Rei Supremo do Gado 👑"
    if (pct >= 70) return "Chifre Raspa-Teto 🌿"
    if (pct >= 45) return "Suspeito Oficial 👀"
    return "Iniciante no Pasto 🐂"
}

module.exports = {
    nome: "rankcorno",
    descricao: "Mostra o Top 5 maiores cornos da semana no grupo.",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            if (!jid.endsWith("@g.us")) {
                return sock.sendMessage(jid, {
                    text: "🐂 O ranking `/rankcorno` só funciona dentro de grupos!"
                }, { quoted: msg })
            }

            const { lista, restanteMs } = obterTopCornoGrupo(jid, 5)

            if (!lista.length) {
                return sock.sendMessage(jid, {
                    text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   🐂 *𝐑𝐀𝐍𝐊𝐈𝐍𝐆 𝐃𝐄 𝐂𝐎𝐑𝐍𝐎𝐒* 🏆
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ 📭 Ninguém foi medido ainda nesta semana!
├ 💡 Use \`/corno @alguem\` para inaugurar o placar.
╰━━━•❅•°•❈•°•❅•━━━╯`
                }, { quoted: msg })
            }

            let participantesGrupo = []
            try {
                const meta = await obterMetadataGrupoRapido(sock, jid)
                participantesGrupo = meta?.participants || []
            } catch {}

            const mencoes = []
            const linhas = lista.map((item, idx) => {
                const membro = participantesGrupo.find(p => {
                    const campos = [p.id, p.jid, p.lid, p.phoneNumber].filter(Boolean)
                    return campos.some(c => String(c).includes(item.numero))
                })

                const jidMencao = membro?.id || membro?.jid || item.jid || `${item.numero}@s.whatsapp.net`
                const tag = String(jidMencao).split("@")[0].split(":")[0]
                if (String(jidMencao).includes("@")) mencoes.push(jidMencao)

                return (
`├ ${medalhaPosicao(idx)} *#${idx + 1} — @${tag}*
│   🐂 Recorde: *${item.maiorPct}%* | Último: *${item.ultimaPct}%*
│   🏷️ _${tituloCorno(item.maiorPct)}_ (${item.vezesMedido}x medido)`
                )
            })

            const legenda =
`╭━━━•❅•°•❈•°•❅•━━━╮
   🐂 *𝐓𝐎𝐏 𝟓 𝐂𝐎𝐑𝐍𝐎𝐒 𝐃𝐀 𝐒𝐄𝐌𝐀𝐍𝐀* 🏆
╰━━━•❅•°•❈•°•❅•━━━╯
│
${linhas.join("\n│\n")}
│
├ ⏳ *Reseta em:* *${formatarRestanteSemana(restanteMs)}*
╰━━━•❅•°•❈•°•❅•━━━╯`

            await sock.sendMessage(jid, {
                text: legenda,
                mentions: Array.from(new Set(mencoes))
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /RANKCORNO:", err)
            await sock.sendMessage(msg.key.remoteJid, {
                text: "❌ Não consegui carregar o ranking de cornos agora."
            }, { quoted: msg })
        }
    }
}