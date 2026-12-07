module.exports = {
    nome: "conselho",

    executar: async (sock, msg) => {

        const jid = msg.key.remoteJid

        const conselhos = [

            "🌸 Pequenos passos todos os dias vencem grandes planos nunca iniciados.",

            "👻 Não tenha medo de recomeçar. Até as flores voltam a nascer.",

            "🦋 O fracasso ensina mais do que o sucesso.",

            "⚔️ Disciplina vence motivação quando a vontade acaba.",

            "🌙 Nem toda batalha precisa ser lutada hoje.",

            "🔥 Grandes conquistas começam com decisões pequenas.",

            "🍂 Algumas perdas abrem espaço para coisas melhores.",

            "✨ O futuro é construído pelas escolhas de agora.",

            "📖 Quem aprende com os erros cresce mais rápido.",

            "🌹 Não compare seu capítulo 1 com o capítulo 100 de alguém.",

            "💀 O medo é temporário. O arrependimento pode durar anos.",

            "🎯 Faça o necessário mesmo quando ninguém estiver olhando.",

            "🕯️ A persistência transforma sonhos em realidade.",

            "🌟 Seu esforço de hoje é a recompensa de amanhã.",

            "⚡ O sucesso gosta de pessoas consistentes.",

            "🌸 Você não precisa correr. Só não pare.",

            "🦋 Toda tempestade acaba passando.",

            "🎭 Nem toda opinião merece sua atenção.",

            "🌅 Cada novo dia é uma nova tentativa.",

            "👑 Respeito vale mais que fama."
        ]

        const conselho =
            conselhos[
                Math.floor(
                    Math.random() *
                    conselhos.length
                )
            ]

        await sock.sendMessage(jid, {
            react: {
                text: "🦋",
                key: msg.key
            }
        })

        await sock.sendMessage(jid, {
            text:
`┏══════•❃༺✿༻❃•══════┓
├✯ 𝐂𝐎𝐍𝐒𝐄𝐋𝐇𝐎 𝐃𝐀 𝐇𝐔 𝐓𝐀𝐎
│
├ ${conselho}
┗══════•❃༺✿༻❃•══════┛`
        })

    }
}