const {
    extrairNumero,
    obterPaisDoFilho,
    removerFilho
} = require("../database/relacionamentoHelper")

module.exports = {
    nome: "fugirdecasa",
    descricao: "Foge de casa se for filho(a) adotado com resenha clássica.",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            const autor = msg.key.participantAlt || msg.key.participant || jid
            const numFilho = extrairNumero(autor)

            const pais = obterPaisDoFilho(numFilho)
            if (!pais || pais.length === 0) {
                return sock.sendMessage(jid, {
                    text: `🏠 @${numFilho}, você nem foi adotado por ninguém! Já mora por conta própria.`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            removerFilho(numFilho)

            const mencoes = [autor]
            const listaPaisTexto = pais
                .map(numPai => {
                    mencoes.push(`${numPai}@s.whatsapp.net`)
                    return `@${numPai}`
                })
                .join(" e ")

            const piadaClassica = Math.random() < 0.5
                ? "🚬 *" + listaPaisTexto + "* disse que ia só ali **comprar cigarro** e sumiu no mapa — @${numFilho} pegou o beco também!"
                : "🥛 *" + listaPaisTexto + "* saiu para **comprar leite** há horas e não voltou — @${numFilho} aproveitou a distração e fugiu de casa!"

            const textoFinal = piadaClassica.replace(/\$\{numFilho\}/g, numFilho)

            await sock.sendMessage(jid, {
                text:
`🏃💨 *FUGIU DE CASA!* 🏃💨

@${numFilho} pulou a janela e vazou da família!
${textoFinal}`,
                mentions: mencoes
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /FUGIRDECASA:", err)
        }
    }
}