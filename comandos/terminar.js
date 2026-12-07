const {
    extrairNumero,
    terminarNamoro,
    obterConjuge
} = require("../database/relacionamentoHelper")

module.exports = {
    nome: "terminar",
    descricao: "Termina o namoro atual (se não estiver casado).",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            const autor = msg.key.participantAlt || msg.key.participant || jid
            const numAutor = extrairNumero(autor)

            if (obterConjuge(numAutor)) {
                return sock.sendMessage(jid, {
                    text: `💍 @${numAutor}, vocês já são *casados*! Para encerrar o casamento, use \`/divorciar\`.`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const res = terminarNamoro(numAutor)
            if (!res.terminou) {
                return sock.sendMessage(jid, {
                    text: `🤷‍♂️ @${numAutor}, você não está namorando ninguém no momento.`,
                    mentions: [autor]
                }, { quoted: msg })
            }

            const msgFinal = res.exParceiro
                ? `💔 O namoro entre @${numAutor} e *@${res.exParceiro}* terminou.`
                : `💔 Seu namoro foi encerrado.`

            await sock.sendMessage(jid, {
                text: msgFinal,
                mentions: [autor]
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /TERMINAR:", err)
        }
    }
}