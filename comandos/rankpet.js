const {
    CATALOGO_PETS,
    carregarBancoPets,
    normalizarPet,
    obterEstagioPet
} = require("../database/petHelper")
const { obterMetadataGrupoRapido } = require("../database/grupoHelper")

function extrairNum(v) {
    return String(v || "").split("@")[0].split(":")[0].replace(/\D/g, "")
}

module.exports = {
    nome: "rankpet",
    descricao: "Mostra o top 10 de pets com maior nível do grupo.",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            const agora = Date.now()
            const dbPets = carregarBancoPets()

            let participantesNums = null
            if (jid && String(jid).endsWith("@g.us")) {
                try {
                    const grupo = await obterMetadataGrupoRapido(sock, jid)
                    const lista = grupo?.participants || []
                    participantesNums = new Set()
                    for (const p of lista) {
                        for (const campo of [p.id, p.jid, p.lid, p.phoneNumber]) {
                            const n = extrairNum(campo)
                            if (n) participantesNums.add(n)
                        }
                    }
                } catch {}
            }

            const ranking = []
            for (const [numDono, rawPet] of Object.entries(dbPets)) {
                if (participantesNums && !participantesNums.has(numDono)) continue
                const pet = normalizarPet(rawPet, agora)
                if (!pet) continue
                const spec = CATALOGO_PETS[pet.especie]
                if (!spec) continue

                ranking.push({
                    numDono,
                    pet,
                    spec,
                    pontuacao: pet.level * 10000 + pet.xp
                })
            }

            ranking.sort((a, b) => b.pontuacao - a.pontuacao)
            const top10 = ranking.slice(0, 10)

            if (top10.length === 0) {
                return sock.sendMessage(jid, {
                    text: "🐾 Ainda não há pets cadastrados neste grupo! Adote o seu com `/adotarpet`."
                }, { quoted: msg })
            }

            const medalhas = ["🥇", "🥈", "🥉"]
            const mencoes = []

            const linhas = top10.map((item, idx) => {
                const pos = medalhas[idx] || `*${idx + 1}.*`
                const estagio = obterEstagioPet(item.pet.level)
                const jidMencao = `${item.numDono}@s.whatsapp.net`
                mencoes.push(jidMencao)
                return `${pos} ${item.spec.emoji} *${item.pet.apelido}* (${item.spec.nome}) — *Lv. ${item.pet.level}* ${estagio.emoji} | Dono: @${item.numDono}`
            })

            await sock.sendMessage(jid, {
                text:
`🏆🐾 *RANKING DE PETS — TOP 10* 🐾🏆

${linhas.join("\n")}`,
                mentions: mencoes
            }, { quoted: msg })
        } catch (err) {
            console.log("ERRO NO COMANDO /RANKPET:", err)
        }
    }
}