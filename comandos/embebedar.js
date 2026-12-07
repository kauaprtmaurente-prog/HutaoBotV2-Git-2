const {
    resolverIdentidadeGrupo,
    carregarPerfilUnificado,
    lerBancoRpg,
    salvarBancoRpg,
    carregarImagemMidia,
    sortearItem,
    sortearInteiro
} = require("../database/bebidaHelper")

const CENARIO_1_FALAS = [
    "Eita! @alvo virou a dose de uma vez, puxou a cadeira para o lado e ficou cambaleando pelo grupo! Na tontura, deixou cair *quantia* da carteira.",
    "@alvo não resistiu ao cheiro da pinga, engatou a primeira no álcool e saiu tropeçando no meio da sala. Caiu *quantia* do bolso dele(a)!",
    "A cachaça bateu forte em @alvo! Ele(a) começou a falar tudo enrolado, perdeu o equilíbrio e deixou escapar *quantia* na conta.",
    "Modo alcoólatra ativado em @alvo! Virou o copo sem pensar duas vezes, ficou grogue na hora e perdeu *quantia* no vacilo.",
    "@alvo encostou na parede para não cair, soltou um 'tô bem, pô' meio torto e deixou *quantia* escorregar do saldo."
]

const CENARIO_2_FALAS = [
    "@alvo ficou completamente bêbado(a) com a dose e, no meio da tontura, acabou passando *quantia* direto para @autor!",
    "A pinga derrubou @alvo! Com a cabeça girando, ele(a) não viu nada e @autor aproveitou a confusão para pegar *quantia* da conta.",
    "@alvo entrou no modo bêbado total, começou a contar segredo do grupo e sem querer entregou *quantia* para @autor!",
    "O álcool subiu rápido em @alvo! Cambaleando de um lado para o outro, perdeu *quantia* e @autor embolsou a quantia na hora.",
    "@alvo tentou andar em linha reta, errou feio, ficou bêbado(a) e deixou *quantia* ir parar no bolso de @autor!"
]

const CENARIO_3_FALAS = [
    "@alvo olhou para o copo, cruzou os braços e mandou um 'hoje não, tô limpo'. Não bebeu nada e ficou tudo normal!",
    "@alvo desviou na hora, não pegou a bebida e deixou @autor falando sozinho. Zero ressaca e saldo intacto!",
    "@alvo recusou a cachaça na moral, tomou só uma água e seguiu o baile tranquilão sem perder um centavo.",
    "Não foi dessa vez! @alvo não encostou na bebida, não ficou bêbado(a) e o saldo continuou exatamente igual.",
    "@alvo farejou a pinga, recuou dois passos e disse que hoje tá focado. Ninguém bebeu e nada mudou!"
]

module.exports = {
    nome: "embebedar",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            const extInfo =
                msg.message?.extendedTextMessage?.contextInfo ||
                msg.message?.imageMessage?.contextInfo ||
                msg.message?.videoMessage?.contextInfo ||
                msg.message?.stickerMessage?.contextInfo ||
                {}

            const autorJid =
                msg.key.participantAlt ||
                msg.key.participant ||
                jid

            const alvoJid =
                extInfo.mentionedJid?.[0] ||
                extInfo.participant ||
                null

            if (!alvoJid) {
                await sock.sendMessage(jid, {
                    react: { text: "⚠️", key: msg.key }
                })
                return sock.sendMessage(jid, {
                    text:
`❌ *Marque alguém ou responda a mensagem da pessoa!*

• *Exemplo:* */embebedar @usuario*
• *Ou responda a mensagem da pessoa com:* */embebedar*`
                })
            }

            const idAutor = await resolverIdentidadeGrupo(sock, jid, autorJid, msg)
            const idAlvo = await resolverIdentidadeGrupo(sock, jid, alvoJid, msg)

            if (idAutor.numReal && idAlvo.numReal && idAutor.numReal === idAlvo.numReal) {
                return sock.sendMessage(jid, {
                    text: "🥃 Você não precisa usar */embebedar* em si mesmo — já tem cachaça no seu inventário!"
                })
            }

            const agora = Date.now()
            const banco = lerBancoRpg()
            const perfilAutor = carregarPerfilUnificado(banco, idAutor, agora)
            const perfilAlvo = carregarPerfilUnificado(banco, idAlvo, agora)

            await sock.sendMessage(jid, {
                react: {
                    text: "🥃",
                    key: msg.key
                }
            })

            if (!perfilAutor.cachaca) {
                salvarBancoRpg(banco)
                return sock.sendMessage(jid, {
                    text:
`🍺 *Você não tem cachaça no inventário!*

• Compre uma primeiro usando */comprar cachaça* *(50 Golds)*.`,
                    mentions: idAutor.jidMencao ? [idAutor.jidMencao] : []
                })
            }

            if (perfilAlvo.golds < 10) {
                salvarBancoRpg(banco)
                return sock.sendMessage(jid, {
                    text:
`💸 *Este ser humano não tem quase nada no bolso!*

• @${idAlvo.tagMencao} tem apenas *${perfilAlvo.golds}$ Golds*. Vá embriagar alguém com mais saldo!`,
                    mentions: [idAutor.jidMencao, idAlvo.jidMencao].filter(Boolean)
                })
            }

            // Consome a cachaça comprada ao usar o comando
            perfilAutor.cachaca = false

            const sorteio = Math.random()
            let cenario = ""
            let detalheSaldo = ""
            let falaFormatada = ""

            if (sorteio < 0.4) {
                const tetoPerda = Math.min(25, Math.max(5, Math.floor(perfilAlvo.golds * 0.2)))
                const perda = Math.min(perfilAlvo.golds, sortearInteiro(5, tetoPerda))
                perfilAlvo.golds -= perda

                const falaBase = sortearItem(CENARIO_1_FALAS)
                falaFormatada = falaBase
                    .replace(/@alvo/g, `@${idAlvo.tagMencao}`)
                    .replace(/@autor/g, `@${idAutor.tagMencao}`)
                    .replace(/\*quantia\*/g, `*${perda}$ Golds*`)

                cenario = "🥴 *Bêbado(a) — Perdeu dinheiro na conta*"
                detalheSaldo =
`├ ✦ *Perda de @${idAlvo.tagMencao}:* *-${perda}$ Golds*
├ ✦ *Saldo atual de @${idAlvo.tagMencao}:* *${perfilAlvo.golds}$ Golds*
├ ✦ *Saldo de @${idAutor.tagMencao}:* *${perfilAutor.golds}$ Golds*`
            } else if (sorteio < 0.75) {
                const tetoRepasse = Math.min(25, Math.max(5, Math.floor(perfilAlvo.golds * 0.2)))
                const quantia = Math.min(perfilAlvo.golds, sortearInteiro(5, tetoRepasse))
                perfilAlvo.golds -= quantia
                perfilAutor.golds += quantia

                const falaBase = sortearItem(CENARIO_2_FALAS)
                falaFormatada = falaBase
                    .replace(/@alvo/g, `@${idAlvo.tagMencao}`)
                    .replace(/@autor/g, `@${idAutor.tagMencao}`)
                    .replace(/\*quantia\*/g, `*${quantia}$ Golds*`)

                cenario = "🍻 *Bêbado(a) — Dinheiro foi para quem embebedou*"
                detalheSaldo =
`├ ✦ *Transferido / pego:* *${quantia}$ Golds*
├ ✦ *Saldo atual de @${idAlvo.tagMencao}:* *${perfilAlvo.golds}$ Golds*
├ ✦ *Saldo atual de @${idAutor.tagMencao}:* *${perfilAutor.golds}$ Golds*`
            } else {
                const falaBase = sortearItem(CENARIO_3_FALAS)
                falaFormatada = falaBase
                    .replace(/@alvo/g, `@${idAlvo.tagMencao}`)
                    .replace(/@autor/g, `@${idAutor.tagMencao}`)

                cenario = "🛡️ *Não bebeu — Tudo normal*"
                detalheSaldo =
`├ ✦ *Alteração no saldo:* *0$ Golds*
├ ✦ *Saldo de @${idAlvo.tagMencao}:* *${perfilAlvo.golds}$ Golds*
├ ✦ *Saldo de @${idAutor.tagMencao}:* *${perfilAutor.golds}$ Golds*`
            }

            salvarBancoRpg(banco)

            const legenda =
`╭━━━•❅•°•❈•°•❅•━━━╮
   🥃 *SISTEMA EMBEBEDAR* 🍻
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ ✦ *Quem deu:* ${idAutor.nomeExibido} (@${idAutor.tagMencao})
├ ✦ *Alvo:* ${idAlvo.nomeExibido} (@${idAlvo.tagMencao})
├ ✦ *Situação:* ${cenario}
│
├ ✦ *O que aconteceu:*
│   ${falaFormatada}
│
${detalheSaldo}
├ ✦ *Cachaça de @${idAutor.tagMencao}:* ❌ Consumida
╰━━━•❅•°•❈•°•❅•━━━╯`

            const imagem = carregarImagemMidia(["embebedar", "bebado", "bêbado", "cachaca", "cachaça"])
            const mentions = Array.from(new Set([idAutor.jidMencao, idAlvo.jidMencao].filter(Boolean)))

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
            console.log("ERRO EMBEBEDAR:", err)
            await sock.sendMessage(msg.key.remoteJid, {
                text: "❌ Erro ao executar */embebedar* agora."
            })
        }
    }
}