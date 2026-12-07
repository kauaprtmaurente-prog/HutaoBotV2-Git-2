const {
    LIMITE_MINERAR_HORA,
    lerBancoRpg,
    normalizarPerfil,
    obterPicareta
} = require("../database/rpgHelper")
const { obterMetadataGrupoRapido } = require("../database/grupoHelper")
const { buscarNomeSalvo } = require("../database/nomesHelper")

const MEDALHAS = ["🥇", "🥈", "🥉"]

function extrairNumero(jidOuNumero) {
    return String(jidOuNumero || "")
        .split("@")[0]
        .split(":")[0]
        .replace(/\D/g, "")
}

module.exports = {
    nome: "rankgold",

    executar: async (sock, msg) => {
        const jid = msg.key.remoteJid
        const agora = Date.now()
        const banco = lerBancoRpg()

        const idParaCanonico = new Map()
        const canonicoParaJidMencao = new Map()
        const canonicoParaNome = new Map()

        if (jid.endsWith("@g.us")) {
            try {
                const meta = await obterMetadataGrupoRapido(sock, jid)

                for (const p of meta?.participants || []) {
                    const campos = [p.id, p.jid, p.lid, p.phoneNumber].filter(Boolean)
                    if (campos.length === 0) continue

                    // Usa o `p.id` (ou `p.jid`) exatamente como o grupo identifica a pessoa na menção
                    const jidMencao = p.id || p.jid || campos[0]
                    const canonico =
                        (p.jid && String(p.jid).includes("@s.whatsapp.net") && p.jid) ||
                        (p.phoneNumber && String(p.phoneNumber).includes("@") && p.phoneNumber) ||
                        jidMencao

                    canonicoParaJidMencao.set(canonico, jidMencao)

                    const nomeMembro =
                        (p.notify && !/^\d+$/.test(String(p.notify).trim()) && p.notify) ||
                        (p.name && !/^\d+$/.test(String(p.name).trim()) && p.name) ||
                        buscarNomeSalvo(campos) ||
                        null

                    if (nomeMembro) {
                        canonicoParaNome.set(canonico, nomeMembro)
                    }

                    for (const c of campos) {
                        idParaCanonico.set(c, canonico)
                        const n = extrairNumero(c)
                        if (n) {
                            idParaCanonico.set(n, canonico)
                        }
                    }
                }
            } catch {}
        }

        const agregados = new Map()

        for (const [userJid, rawPerfil] of Object.entries(banco)) {
            const perfil = normalizarPerfil(rawPerfil, agora)
            const picareta = obterPicareta(perfil.nivelPicareta)
            const chancesMinerar = Math.max(0, LIMITE_MINERAR_HORA - perfil.mineracoes.length)
            const numChave = extrairNumero(userJid)

            const canonico =
                idParaCanonico.get(userJid) ||
                (numChave && idParaCanonico.get(numChave)) ||
                userJid

            const pertenceAoGrupo = idParaCanonico.has(userJid) || (numChave && idParaCanonico.has(numChave))

            if (idParaCanonico.size > 0 && !pertenceAoGrupo) {
                continue
            }

            const jidMencao =
                canonicoParaJidMencao.get(canonico) ||
                (String(userJid).includes("@") ? userJid : null)

            const tagMencao = jidMencao
                ? String(jidMencao).split("@")[0].split(":")[0]
                : (numChave || String(userJid).split("@")[0])

            const nomeJogador =
                canonicoParaNome.get(canonico) ||
                buscarNomeSalvo([canonico, jidMencao, userJid, numChave].filter(Boolean)) ||
                null

            const rotuloNome = nomeJogador
                ? `${nomeJogador} (@${tagMencao})`
                : `@${tagMencao}`

            const entrada = {
                canonico,
                jid: jidMencao,
                tagMencao,
                rotuloNome,
                golds: perfil.golds,
                nivelPicareta: perfil.nivelPicareta,
                picareta,
                chancesMinerar,
                escudo: perfil.escudo,
                cachaca: perfil.cachaca,
                vingancagold: perfil.vingancagold
            }

            const existente = agregados.get(canonico)
            if (!existente) {
                agregados.set(canonico, entrada)
            } else {
                agregados.set(canonico, {
                    ...existente,
                    jid: existente.jid || entrada.jid,
                    tagMencao: existente.tagMencao || entrada.tagMencao,
                    rotuloNome: existente.rotuloNome.includes("(") ? existente.rotuloNome : entrada.rotuloNome,
                    golds: Math.max(existente.golds, entrada.golds),
                    nivelPicareta: Math.max(existente.nivelPicareta, entrada.nivelPicareta),
                    picareta: entrada.nivelPicareta > existente.nivelPicareta ? entrada.picareta : existente.picareta,
                    chancesMinerar: Math.min(existente.chancesMinerar, entrada.chancesMinerar),
                    escudo: existente.escudo || entrada.escudo,
                    cachaca: existente.cachaca || entrada.cachaca,
                    vingancagold: existente.vingancagold || entrada.vingancagold
                })
            }
        }

        const entradas = Array.from(agregados.values())
            .sort((a, b) => b.golds - a.golds || b.nivelPicareta - a.nivelPicareta)
            .slice(0, 10)

        if (entradas.length === 0) {
            return sock.sendMessage(jid, {
                text: "🏆 *RANK DOS MAIS RICOS*\n\n• Ainda não há jogadores registrados no RPG por aqui."
            })
        }

        const mencoes = entradas
            .map(e => e.jid)
            .filter(u => typeof u === "string" && u.includes("@"))

        const linhasRanking = entradas.map((p, idx) => {
            const pos = idx + 1
            const medalha = MEDALHAS[idx] || "🏅"

            return (
`┌ ${pos}° ${medalha}
│ ▢ ⇨ *Nome:* ${p.rotuloNome}
│ ▢ ⇨ *Dinheiro:* ${p.golds} 🪙 Golds
│ ▢ ⇨ *Picareta:* ${p.picareta.nome} ${p.nivelPicareta === 0 ? "(Inicial)" : ""}
│ ▢ ⇨ *Escudo:* ${p.escudo ? "✅" : "❌"}
│ ▢ ⇨ *Cachaça:* ${p.cachaca ? "✅" : "❌"}
│ ▢ ⇨ *Vingançagold:* ${p.vingancagold ? "✅" : "❌"}
│ ▢ ⇨ *Minerar:* ${p.chancesMinerar}/${LIMITE_MINERAR_HORA}
└───────────────────`
            )
        }).join("\n\n")

        await sock.sendMessage(jid, {
            text:
`🏆 *【 MONEY 💸 🤑 】* 🏆
*RANK DOS MAIS RICOS*

${linhasRanking}`,
            mentions: mencoes
        })
    }
}