const fs = require("fs")

module.exports = {
    nome: "unmute",

    executar: async (sock, msg) => {

        const jid = msg.key.remoteJid

        // Aceita usuário mencionado ou mensagem respondida em qualquer ordem
        const alvo =
            msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0] ||
            msg.message?.extendedTextMessage?.contextInfo?.participant

        if (!alvo) {

            return sock.sendMessage(jid, {
                text:
`❌ Marque alguém ou responda uma mensagem.

Exemplos:

/unmute @usuario

ou responda uma mensagem e use:

/unmute`
            })

        }

        const arquivo = "./database/mutes.json"

        let dados = []

        if (fs.existsSync(arquivo)) {

            try {

                const conteudo =
                    fs.readFileSync(arquivo, "utf8")

                dados =
                    conteudo.trim() === ""
                        ? []
                        : JSON.parse(conteudo)

            } catch {

                dados = []

            }

        }

        const novosDados = dados.filter(
            m =>
                !(
                    m.grupo === jid &&
                    m.usuario === alvo
                )
        )

        fs.writeFileSync(
            arquivo,
            JSON.stringify(novosDados, null, 2)
        )

        await sock.sendMessage(jid, {
            text: `
────── ✦ 𝕸𝖔𝖗𝖙𝖆𝖑 𝕽𝖊𝖘𝖘𝖚𝖘𝖈𝖎𝖙𝖆𝖉𝖔 ✦ ──────

“O silêncio do túmulo foi interrompido...
Você foi trazido de volta ao mundo dos vivos.”

👤 Usuário Desmutado: @${alvo.split("@")[0]}
😒 Status: Liberado para falar (por enquanto).

   ──────────── 🪦 ────────────
`,
            mentions: [alvo]
        })

    }
}