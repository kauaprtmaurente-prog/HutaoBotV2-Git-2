const fs = require("fs")
const path = require("path")

function formatarUptime(segundosTotais) {
    const seg = Math.max(0, Math.floor(segundosTotais))
    const dias = Math.floor(seg / 86400)
    const horas = Math.floor((seg % 86400) / 3600)
    const minutos = Math.floor((seg % 3600) / 60)
    const segundos = seg % 60

    const partes = []
    if (dias > 0) partes.push(`${dias}d`)
    if (horas > 0) partes.push(`${horas}h`)
    if (minutos > 0) partes.push(`${minutos}m`)
    partes.push(`${segundos}s`)
    return partes.join(" ")
}

function contarComandosAtivos() {
    try {
        const pastaComandos = path.resolve(__dirname)
        if (!fs.existsSync(pastaComandos)) return 0
        return fs
            .readdirSync(pastaComandos)
            .filter(arquivo => arquivo.endsWith(".js") && !arquivo.startsWith("_"))
            .length
    } catch {
        return 0
    }
}

function verificarGrupoPremium(jid) {
    try {
        const caminhoPremium = path.resolve(__dirname, "..", "database", "premium.json")
        if (!fs.existsSync(caminhoPremium)) return false
        const bruto = JSON.parse(fs.readFileSync(caminhoPremium, "utf8"))
        const lista = Array.isArray(bruto)
            ? bruto
            : Array.isArray(bruto?.usuarios)
                ? bruto.usuarios
                : []
        return lista.includes(jid)
    } catch {
        return false
    }
}

function carregarImagemInfoBot() {
    const pastaMidia = path.resolve(__dirname, "..", "midia")
    const extensoes = [".png", ".jpg", ".jpeg", ".webp"]
    for (const ext of extensoes) {
        const p = path.join(pastaMidia, `infobot${ext}`)
        if (fs.existsSync(p)) {
            return fs.readFileSync(p)
        }
    }
    return null
}

module.exports = {
    nome: "infobot",
    descricao: "Exibe informações técnicas, recursos e credenciais oficiais do HutaoBot.",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            const totalArquivos = contarComandosAtivos()
            const totalExibido = totalArquivos > 0 ? `${totalArquivos}+` : "40+"
            const uptimeFormatado = formatarUptime(process.uptime())
            const ehGrupo = Boolean(jid && String(jid).endsWith("@g.us"))
            const grupoVip = ehGrupo ? verificarGrupoPremium(jid) : false

            const info =
`╭━━━•❅•°•❈•°•❅•━━━╮
   👻 *𝐇𝐔𝐓𝐀𝐎𝐁𝐎𝐓 𝐌𝐃* 🌸
   _Sistema Profissional para Grupos & RPG_
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ 👑 *Dono:* Mikey
├ 📱 *Suporte / Contato:* +55 51 98174-6562
├ 🤖 *Versão:* 2.0 (Modular)
├ 🧠 *Inteligência:* Hu Tao IA Integrada
├ 📚 *Comandos Ativos:* *${totalExibido}*
├ ⏱️ *Online há:* *${uptimeFormatado}*
├ 🏷️ *Plano do Chat:* ${grupoVip ? "💎 *Premium Ativo*" : "✨ *Padrão / Disponível p/ VIP*"}
├ 🟢 *Status:* *ONLINE & ESTÁVEL*
│
├ 💼 *Interesse em VIP ou Parcerias?*
│  Fale com o suporte oficial e garanta
│  vantagens exclusivas para o seu grupo.
╰━━━•❅•°•❈•°•❅•━━━╯`

            await sock.sendMessage(jid, {
                react: {
                    text: "👻",
                    key: msg.key
                }
            })

            const imagem = carregarImagemInfoBot()
            if (imagem) {
                await sock.sendMessage(jid, {
                    image: imagem,
                    caption: info
                }, { quoted: msg })
            } else {
                await sock.sendMessage(jid, {
                    text: info
                }, { quoted: msg })
            }
        } catch (err) {
            console.log("ERRO NO COMANDO /INFOBOT:", err)
        }
    }
}