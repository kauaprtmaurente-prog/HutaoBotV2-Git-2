const {
    PICARETAS,
    lerBancoRpg,
    salvarBancoRpg,
    obterJogador,
    obterPicareta
} = require("../database/rpgHelper")

module.exports = {
    nome: "infopicareta",

    executar: async (sock, msg) => {
        const jid = msg.key.remoteJid
        const usuario =
            msg.key.participantAlt ||
            msg.key.participant ||
            jid

        if (!usuario) return

        await sock.sendMessage(jid, {
            react: {
                text: "⛏️",
                key: msg.key
            }
        })

        const banco = lerBancoRpg()
        const perfil = obterJogador(banco, usuario, Date.now())
        salvarBancoRpg(banco)

        const picaretaAtual = obterPicareta(perfil.nivelPicareta)

        const listaFormatada = PICARETAS.map((pic, index) => {
            const proxima = PICARETAS[index + 1]
            let statusIcone = "🔒"
            let atualTag = ""

            if (index < perfil.nivelPicareta) {
                statusIcone = "✅"
            } else if (index === perfil.nivelPicareta) {
                statusIcone = "👉"
                atualTag = " *(SUA ATUAL)*"
            }

            const linhaEvolucao = proxima
                ? `│  ↳ ⬆️ *Evoluir p/ #${proxima.numero} ${proxima.nome}:* *${pic.precoProximo.toLocaleString("pt-BR")} golds*`
                : `│  ↳ 👑 *Picareta máxima (20/20)!*`

            return (
`├ ${statusIcone} ${pic.destaque}${atualTag}
│  ↳ 💰 *Ganho por mina:* *${pic.minGold.toLocaleString("pt-BR")}* a *${pic.maxGold.toLocaleString("pt-BR")} golds*
${linhaEvolucao}`
            )
        }).join("\n│\n")

        await sock.sendMessage(jid, {
            text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   ⛏️ *𝐆𝐔𝐈𝐀 𝐃𝐀𝐒 𝟐𝟎 𝐏𝐈𝐂𝐀𝐑𝐄𝐓𝐀𝐒* 💎
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ 👤 *Jogador:* @${String(usuario).split("@")[0].split(":")[0]}
├ 🎒 *Equipada:* *#${picaretaAtual.numero} ${picaretaAtual.nome}* (*${picaretaAtual.numero}/${PICARETAS.length}*)
│
${listaFormatada}
│
├ 💡 Use */comprarpicareta* para evoluir!
╰━━━•❅•°•❈•°•❅•━━━╯`,
            mentions: [usuario]
        }, { quoted: msg })
    }
}