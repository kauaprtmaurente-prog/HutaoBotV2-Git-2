const {
    LIMITE_MINERAR_HORA,
    lerBancoRpg,
    salvarBancoRpg,
    obterJogador,
    obterPicareta,
    obterProximaPicareta
} = require("../database/rpgHelper")

module.exports = {
    nome: "carteira",

    executar: async (sock, msg) => {
        const jid = msg.key.remoteJid
        const autor =
            msg.key.participantAlt ||
            msg.key.participant ||
            jid

        const alvo =
            msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0] ||
            msg.message?.extendedTextMessage?.contextInfo?.participant ||
            autor

        if (!alvo) return

        const agora = Date.now()
        const banco = lerBancoRpg()
        const perfil = obterJogador(banco, alvo, agora)
        salvarBancoRpg(banco)

        const picareta = obterPicareta(perfil.nivelPicareta)
        const proxima = obterProximaPicareta(perfil.nivelPicareta)
        const chancesMinerar = Math.max(0, LIMITE_MINERAR_HORA - perfil.mineracoes.length)
        const numero = String(alvo).split("@")[0]
        const nomeExibido = msg.pushName && alvo === autor ? msg.pushName : numero

        const linhaUpgrade = proxima
            ? `├✯ ⬆️ *Próxima:* ${proxima.nome} (*${picareta.precoProximo} golds*)`
            : `├✯ 👑 *Nível máximo:* Picareta de Netherite`

        await sock.sendMessage(jid, {
            text:
`┏═•❃༺✿༻❃•═┓
├✯ 💰 *CARTEIRA RPG*
│
├✯ 👤 *Nome:* ${nomeExibido} (@${numero})
├✯ 📱 *Número:* ${numero}
├✯ 🪙 *Saldo disponível:* *${perfil.golds}$ Golds*
│
├✯ ⛏️ *Picareta atual:*
│  ➤ ${picareta.destaque}
├✯ 📈 *Ganho por mina:* *${picareta.minGold} a ${picareta.maxGold} golds*
${linhaUpgrade}
├✯ ⏳ *Minerar (1h):* *${chancesMinerar}/${LIMITE_MINERAR_HORA}*
│
├✯ 🛡️ *Escudo:* ${perfil.escudo ? "✅" : "❌"}
├✯ 🍺 *Cachaça:* ${perfil.cachaca ? "✅" : "❌"}
├✯ 🩸 *Vingançagold:* ${perfil.vingancagold ? "✅" : "❌"}
┗═•❃༺✿༻❃•═┛`,
            mentions: [alvo]
        })
    }
}