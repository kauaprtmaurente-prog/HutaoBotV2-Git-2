const {
    resolverIdentidadeGrupo,
    carregarPerfilUnificado,
    lerBancoRpg,
    salvarBancoRpg,
    carregarImagemMidia,
    sortearItem
} = require("../database/bebidaHelper")

const PRECO_CACHACA = 50

const MENSAGENS_SUCESSO = [
    "Garrafa de cachaça braba garantida na mochila! Agora só falta escolher quem vai provar.",
    "Compra feita no capricho! A braba tá pronta para ser usada no */embebedar*.",
    "Você pegou uma dose de cachaça por 50 Golds. Guarda bem que só cabe 1 por vez!",
    "A cachaça foi para o inventário! Hora de testar a resistência da galera no grupo."
]

module.exports = {
    nome: "comprarcachaca",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            const autorJid =
                msg.key.participantAlt ||
                msg.key.participant ||
                jid

            const identidade = await resolverIdentidadeGrupo(sock, jid, autorJid, msg)
            const agora = Date.now()
            const banco = lerBancoRpg()
            const perfil = carregarPerfilUnificado(banco, identidade, agora)

            await sock.sendMessage(jid, {
                react: {
                    text: "🍺",
                    key: msg.key
                }
            })

            if (perfil.cachaca) {
                salvarBancoRpg(banco)
                return sock.sendMessage(jid, {
                    text:
`⚠️ *Você já possui este item!* ⚠️

• *Item:* 🍺 Cachaça *(1/1 no inventário)*
• *Limite:* Só é permitido carregar *1 cachaça por vez*.
• *Dica:* Use */embebedar @usuario* ou responda alguém para usar a sua cachaça!`,
                    mentions: identidade.jidMencao ? [identidade.jidMencao] : []
                })
            }

            if (perfil.golds < PRECO_CACHACA) {
                salvarBancoRpg(banco)
                return sock.sendMessage(jid, {
                    text:
`⚠️ *Saldo insuficiente!* ❌

• *Preço da cachaça:* *${PRECO_CACHACA} Golds*
• *Seu saldo atual:* *${perfil.golds}$ Golds*
• *Dica:* Use */minerar* para juntar mais Golds!`,
                    mentions: identidade.jidMencao ? [identidade.jidMencao] : []
                })
            }

            perfil.golds -= PRECO_CACHACA
            perfil.cachaca = true
            salvarBancoRpg(banco)

            const falaExtra = sortearItem(MENSAGENS_SUCESSO)
            const legenda =
`╭━━━•❅•°•❈•°•❅•━━━╮
   🍺 *COMPRA DE CACHAÇA* 🥃
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ ✦ *Comprador:* @${identidade.tagMencao}
├ ✦ *Valor pago:* *-${PRECO_CACHACA} Golds*
├ ✦ *Saldo restante:* *${perfil.golds}$ Golds*
├ ✦ *Inventário:* 🍺 Cachaça *(1/1)*
│
├ ✦ *Recado:*
│   ${falaExtra}
╰━━━•❅•°•❈•°•❅•━━━╯`

            const imagem = carregarImagemMidia(["cachaca", "cachaça", "pinga"])
            const mentions = identidade.jidMencao ? [identidade.jidMencao] : []

            if (imagem) {
                await sock.sendMessage(jid, {
                    image: imagem,
                    caption: legenda,
                    mentions
                })
            } else {
                await sock.sendMessage(jid, {
                    text: legenda,
                    mentions
                })
            }
        } catch (err) {
            console.log("ERRO COMPRARCACHACA:", err)
            await sock.sendMessage(msg.key.remoteJid, {
                text: "❌ Erro ao tentar comprar cachaça agora."
            })
        }
    }
}