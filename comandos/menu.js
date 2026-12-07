const fs = require("fs")
const { verificarDonoMensagem } = require("../database/donoHelper")

function extrairNumero(valor) {
    return String(valor || "")
        .split("@")[0]
        .split(":")[0]
        .replace(/\D/g, "")
}

module.exports = {
    nome: "menu",

    executar: async (sock, msg) => {
        const hora = new Date().getHours()

        let saudacao = "👋 Olá"
        if (hora >= 5 && hora < 12) {
            saudacao = "☀️ Bom dia"
        } else if (hora >= 12 && hora < 18) {
            saudacao = "🌤️ Boa tarde"
        } else {
            saudacao = "🌙 Boa noite"
        }

        const jid = msg.key.remoteJid
        const usuario =
            msg.key.participantAlt ||
            msg.key.participant ||
            msg.key.remoteJid

        const numero = extrairNumero(usuario) || usuario.replace(/@.*/, "")
        const nome = msg.pushName || numero

        const ehDono = await verificarDonoMensagem(sock, msg)
        let premium = ehDono ? "Sim (Dono 👑)" : "Não"

        if (!ehDono) {
            try {
                if (fs.existsSync("./database/premium.json")) {
                    const premiumRaw = JSON.parse(
                        fs.readFileSync("./database/premium.json", "utf8")
                    )
                    const lista = Array.isArray(premiumRaw)
                        ? premiumRaw
                        : Array.isArray(premiumRaw?.usuarios)
                            ? premiumRaw.usuarios
                            : []

                    if (
                        lista.includes(jid) ||
                        lista.some(item => String(item).includes(numero) || item === usuario)
                    ) {
                        premium = "Sim ⭐"
                    }
                }
            } catch {
                premium = "Não"
            }
        }

        // Vídeo do menu
        try {
            if (fs.existsSync("./midia/menu.mp4")) {
                await sock.sendMessage(
                    jid,
                    {
                        video: fs.readFileSync("./midia/menu.mp4"),
                        gifPlayback: true
                    }
                )
            }
        } catch (erro) {
            console.log("Erro vídeo menu:", erro)
        }

        // Menu principal
        await sock.sendMessage(
            jid,
            {
                text:
`╭━━━〔 👻 HUTAOBOT MD 🌸 〕━━━╮

${saudacao} @${numero}

╭─────────────────────────╮
│ 👤 Usuário: ${nome}
│ ⭐ Premium: ${premium}
│ 🕒 Hora: ${new Date().toLocaleTimeString("pt-BR")}
│ 👑 Dono: Mikey
│ 🤖 Versão: 2.0
╰─────────────────────────╯

╭━━━〔 📚 INFORMAÇÕES 〕━━━╮
│ 🌸 /infobot — Sobre o bot
│ 🌸 /infocmd — Lista de comandos
│ 🌸 /ping — Tempo de resposta
│ 🌸 /status — Status atual
│ 🌸 /admins — ADMs do grupo
│ 🌸 /dono — Contato do dono
╰━━━━━━━━━━━━━━━━━━━━━━━━╯

╭━━━〔 👤 USUÁRIO & FAMÍLIA 〕━━━╮
│ 🌸 /perfil — Ver perfil e relacionamentos
│ 💘 /namorar @alguem — Pedir em namoro
│ 💔 /terminar — Encerrar namoro
│ 💍 /casar @alguem — Pedir em casamento
│ ⚖️ /divorciar — Encerrar casamento
│ 👶 /adotar @alguem — Adotar filho(a)
│ 📜 /deserdar @filho — Deserdar filho(a)
│ 🏃 /fugirdecasa — Fugir de casa
│ ❤️ /ship — Compatibilidade do casal
│ 🏷️ /nick — Alterar apelido
│ 📍 /tagme — Marcar a si mesmo
│ ⚠️ /veradv — Ver suas advertências
│ 📊 /rankativo — Ranking de ativos
│ 💤 /rankinativo — Ranking de inativos
╰━━━━━━━━━━━━━━━━━━━━━━━━╯

╭━━━〔 🎉 ZOEIRA, AÇÃO & RANKINGS 〕━━━╮
│ 🔮 /chance <pergunta> — Chance c/ Hu Tao
│ 🐂 /corno — Medir nível de corno
│ 🏆 /rankcorno — Top 5 da semana
│ 📰 /fofoca — Plantão da fofoca
│ 💩 /cagar — Cagar no chão ou em alguém
│ 💊 /laxante @alguem — 50% de chance
│ 👋 /tapa @alguem — Dar um tapão
│ 🫂 /abracar @alguem — Dar um abraço
│ 💋 /beijar @alguem — Mandar um beijo
│ 💡 /conselho — Receber um conselho
╰━━━━━━━━━━━━━━━━━━━━━━━━╯

╭━━━〔 🎨 MÍDIA & FIGURINHAS 〕━━━╮
│ 🌸 /s — Criar figurinha (foto/vídeo)
╰━━━━━━━━━━━━━━━━━━━━━━━━╯

╭━━━〔 🤖 IA HUTAO 〕━━━╮
│ 🌸 /chat — Conversar com a Hu Tao
│ 🌸 IA Local Integrada
│ 🌸 Memória Inteligente
╰━━━━━━━━━━━━━━━━━━━━━━━━╯

╭━━━〔 ⚙️ MENUS ESPECIAIS 〕━━━╮
│ ⚔️ /menurpg — Comandos do RPG e Pets
│ 🛡️ /menuadm — Painel dos ADMs
│ 👑 /menudono — Painel do Dono
╰━━━━━━━━━━━━━━━━━━━━━━━━╯

╭━━━━━━━━━━━━━━━━━━━━━━━━╯
│ 🌸 HutaoBot MD
│ 🩸 Sempre observando...
╰━━━━━━━━━━━━━━━━━━━━━━━━╯`,
                mentions: [usuario]
            }
        )

        // Reação
        await sock.sendMessage(
            jid,
            {
                react: {
                    text: "🩸",
                    key: msg.key
                }
            }
        )
    }
}