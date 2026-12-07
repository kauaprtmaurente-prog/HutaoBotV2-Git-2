const {
    PICARETAS,
    lerBancoRpg,
    salvarBancoRpg,
    obterJogador,
    obterPicareta,
    obterProximaPicareta
} = require("../database/rpgHelper")

module.exports = {
    nome: "comprarpicareta",

    executar: async (sock, msg) => {
        const jid = msg.key.remoteJid
        const usuario =
            msg.key.participantAlt ||
            msg.key.participant ||
            jid

        if (!usuario) return

        const num = String(usuario).split("@")[0].split(":")[0]
        const agora = Date.now()
        const banco = lerBancoRpg()
        const perfil = obterJogador(banco, usuario, agora)

        const picaretaAtual = obterPicareta(perfil.nivelPicareta)
        const proximaPicareta = obterProximaPicareta(perfil.nivelPicareta)

        if (!proximaPicareta) {
            salvarBancoRpg(banco)
            await sock.sendMessage(jid, {
                react: { text: "👑", key: msg.key }
            })
            return sock.sendMessage(jid, {
                text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   👑 *𝐏𝐈𝐂𝐀𝐑𝐄𝐓𝐀 𝐌𝐀́𝐗𝐈𝐌𝐀* ⛏️
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ ✦ @${num}, você já possui a *#${picaretaAtual.numero} ${picaretaAtual.nome}*!
├ ✦ É o topo absoluto (${PICARETAS.length}/${PICARETAS.length}).
╰━━━•❅•°•❈•°•❅•━━━╯`,
                mentions: [usuario]
            }, { quoted: msg })
        }

        const preco = picaretaAtual.precoProximo

        if (perfil.golds < preco) {
            salvarBancoRpg(banco)
            await sock.sendMessage(jid, {
                react: { text: "🚫", key: msg.key }
            })
            return sock.sendMessage(jid, {
                text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   ⛏️ *𝐂𝐎𝐌𝐏𝐑𝐀𝐑 𝐏𝐈𝐂𝐀𝐑𝐄𝐓𝐀* 🚫
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ 👤 *Jogador:* @${num}
├ 🎒 *Atual:* *#${picaretaAtual.numero} ${picaretaAtual.nome}*
├ ⬆️ *Próxima:* *#${proximaPicareta.numero} ${proximaPicareta.nome}*
├ 💸 *Valor necessário:* *${preco.toLocaleString("pt-BR")} golds*
├ 💰 *Seu saldo:* *${perfil.golds.toLocaleString("pt-BR")} golds*
╰━━━•❅•°•❈•°•❅•━━━╯`,
                mentions: [usuario]
            }, { quoted: msg })
        }

        perfil.golds -= preco
        perfil.nivelPicareta += 1
        perfil.picaretaNumero = proximaPicareta.numero
        perfil.picaretaNome = `${proximaPicareta.numero} - ${proximaPicareta.nome}`
        salvarBancoRpg(banco)

        await sock.sendMessage(jid, {
            react: { text: "✅", key: msg.key }
        })

        await sock.sendMessage(jid, {
            text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   ⛏️ *𝐏𝐈𝐂𝐀𝐑𝐄𝐓𝐀 𝐀𝐏𝐑𝐈𝐌𝐎𝐑𝐀𝐃𝐀* ✅
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ 🎉 @${num} evoluiu de:
│   *#${picaretaAtual.numero} ${picaretaAtual.nome}*
│   para ${proximaPicareta.destaque}
├ 💳 *Valor pago:* *-${preco.toLocaleString("pt-BR")} golds*
├ 💰 *Saldo restante:* *${perfil.golds.toLocaleString("pt-BR")} golds*
├ ⛏️ *Novo ganho (/minerar):* *${proximaPicareta.minGold.toLocaleString("pt-BR")} a ${proximaPicareta.maxGold.toLocaleString("pt-BR")} golds*
╰━━━•❅•°•❈•°•❅•━━━╯`,
            mentions: [usuario]
        }, { quoted: msg })
    }
}