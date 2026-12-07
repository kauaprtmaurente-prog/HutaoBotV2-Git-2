const fs = require("fs")
const path = require("path")
const { verificarAcessoVip } = require("../database/vipHelper")
const { obterMetadataGrupoRapido } = require("../database/grupoHelper")
const { extrairNumeroRpg } = require("../database/rpgHelper")

const ARQUIVO_COOLDOWN = path.resolve(__dirname, "..", "database", "cooldown_hidetag.json")
const COOLDOWN_MS = 2 * 60 * 1000 // 2 minutos por grupo

function carregarJson(caminho, padrao) {
    try {
        if (!fs.existsSync(caminho)) return padrao
        const raw = fs.readFileSync(caminho, "utf8")
        return raw.trim() === "" ? padrao : JSON.parse(raw)
    } catch {
        return padrao
    }
}

function salvarJson(caminho, dados) {
    try {
        const dir = path.dirname(caminho)
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true })
        }
        fs.writeFileSync(caminho, JSON.stringify(dados, null, 2))
    } catch (err) {
        console.log("ERRO AO SALVAR COOLDOWN HIDETAG:", err.message)
    }
}

module.exports = {
    nome: "hidetag",
    descricao: "Envia um aviso marcando todos os membros do grupo (exclusivo VIP).",

    executar: async (sock, msg, textoRecebido) => {
        try {
            const jid = msg.key.remoteJid
            if (!jid.endsWith("@g.us")) {
                return sock.sendMessage(jid, {
                    text: "⛔ O comando `/hidetag` só funciona em grupos."
                }, { quoted: msg })
            }

            const acesso = await verificarAcessoVip(sock, msg)
            if (!acesso.vip) {
                return sock.sendMessage(jid, {
                    text: "🔒 O comando `/hidetag` é exclusivo para quem tem *VIP*."
                }, { quoted: msg })
            }

            const autor = msg.key.participantAlt || msg.key.participant || jid
            const numAutor = extrairNumeroRpg(autor) || String(autor).split("@")[0].split(":")[0]

            const agora = Date.now()
            const cooldowns = carregarJson(ARQUIVO_COOLDOWN, {})
            const fimCd = Number(cooldowns[jid] || 0)

            if (fimCd > agora) {
                const segRestantes = Math.ceil((fimCd - agora) / 1000)
                return sock.sendMessage(jid, {
                    text: `⏳ Aguarde *${segRestantes}s* para usar \`/hidetag\` neste grupo novamente.`
                }, { quoted: msg })
            }

            const textoBruto =
                textoRecebido ||
                msg.message?.conversation ||
                msg.message?.extendedTextMessage?.text ||
                ""

            const aviso = textoBruto.replace(/^\/hidetag\s*/i, "").trim()
            if (!aviso) {
                return sock.sendMessage(jid, {
                    text: "📢 Digite o aviso após o comando!\n*Exemplo:* `/hidetag Atenção galera, evento começando!`"
                }, { quoted: msg })
            }

            const grupo = await obterMetadataGrupoRapido(sock, jid)
            const participantes = grupo?.participants || []
            const mencoes = participantes
                .map(p => p.jid || p.id)
                .filter(Boolean)

            cooldowns[jid] = agora + COOLDOWN_MS
            salvarJson(ARQUIVO_COOLDOWN, cooldowns)

            await sock.sendMessage(jid, {
                text:
`╭━━━•❅•°•❈•°•❅•━━━╮
   📢⭐ *𝐀𝐕𝐈𝐒𝐎 𝐕𝐈𝐏* ⭐📢
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ 👤 *Enviado por:* @${numAutor}
├ 📝 *Mensagem:*
│   ${aviso}
╰━━━•❅•°•❈•°•❅•━━━╯`,
                mentions: Array.from(new Set([...mencoes, autor]))
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /HIDETAG:", err)
        }
    }
}