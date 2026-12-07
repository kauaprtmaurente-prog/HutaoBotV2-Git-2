const fs = require("fs")
const { obterConjuge } = require("../database/casamentoHelper")

function extrairNumero(valor) {
    return String(valor || "")
        .split("@")[0]
        .split(":")[0]
        .replace(/\D/g, "")
}

function pareceTelefoneReal(num) {
    const digitos = String(num || "").replace(/\D/g, "")
    return digitos.length >= 10 && digitos.length <= 13
}

function ehCargoAdm(membro) {
    if (!membro || typeof membro !== "object") return false
    const cargo = String(membro.admin || membro.isAdmin || "").toLowerCase()
    return (
        cargo === "admin" ||
        cargo === "superadmin" ||
        membro.isSuperAdmin === true ||
        membro.admin === true
    )
}

function comTimeout(promessa, ms = 2500) {
    return Promise.race([
        promessa,
        new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms))
    ])
}

module.exports = {
    nome: "perfil",

    executar: async (sock, msg) => {
        try {
            const jid = msg.key.remoteJid
            const extInfo =
                msg.message?.extendedTextMessage?.contextInfo ||
                msg.message?.imageMessage?.contextInfo ||
                msg.message?.videoMessage?.contextInfo ||
                msg.message?.stickerMessage?.contextInfo ||
                {}

            const remetenteAtual =
                msg.key.participantAlt ||
                msg.key.participant ||
                jid

            // =====================
            // DESCOBRE O ALVO (MARCADO > RESPONDIDO > AUTOR)
            // =====================
            const alvo =
                extInfo.mentionedJid?.[0] ||
                extInfo.participant ||
                remetenteAtual

            // =====================
            // DADOS DO GRUPO E RESOLUÇÃO JID / LID / PHONENUMBER
            // =====================
            let grupo = null
            let membro = null

            if (jid.endsWith("@g.us")) {
                try {
                    grupo = await comTimeout(sock.groupMetadata(jid), 3000)
                    const numAlvo = extrairNumero(alvo)

                    membro = (grupo.participants || []).find(p => {
                        const campos = [p.id, p.jid, p.lid, p.phoneNumber].filter(Boolean)
                        if (campos.includes(alvo)) return true
                        const nums = campos.map(c => extrairNumero(c)).filter(Boolean)
                        return Boolean(numAlvo && nums.includes(numAlvo))
                    })
                } catch {}
            }

            const candidatosNumero = [
                membro?.phoneNumber,
                membro?.jid,
                membro?.id,
                alvo
            ]
                .map(extrairNumero)
                .filter(Boolean)

            const numeroReal =
                candidatosNumero.find(pareceTelefoneReal) ||
                candidatosNumero[0] ||
                String(alvo).split("@")[0]

            const jidReal =
                (membro?.jid && String(membro.jid).includes("@s.whatsapp.net") && membro.jid) ||
                (membro?.phoneNumber && String(membro.phoneNumber).includes("@") && membro.phoneNumber) ||
                (pareceTelefoneReal(numeroReal) ? `${numeroReal}@s.whatsapp.net` : null) ||
                membro?.id ||
                alvo

            // =====================
            // MENÇÃO NO CAMPO NOME
            // =====================
            const jidMencao =
                (alvo && String(alvo).includes("@") && alvo) ||
                membro?.id ||
                membro?.jid ||
                jidReal

            const tagMencao = String(jidMencao || "")
                .split("@")[0]
                .split(":")[0]

            const nome = tagMencao ? `@${tagMencao}` : `+${numeroReal}`

            // =====================
            // FOTO (COM TIMEOUT RÁPIDO PARA NÃO TRAVAR)
            // =====================
            let foto = null

            const candidatosFoto = Array.from(
                new Set([jidReal, alvo, membro?.jid, membro?.id, membro?.lid].filter(Boolean))
            )

            for (const candidatoFoto of candidatosFoto) {
                try {
                    foto = await comTimeout(sock.profilePictureUrl(candidatoFoto, "image"), 2000)
                    if (foto) break
                } catch {
                    foto = null
                }
            }

            // =====================
            // ADM
            // =====================
            const adm = ehCargoAdm(membro)

            // =====================
            // PREMIUM
            // =====================
            let premium = false

            try {
                if (fs.existsSync("./database/premium.json")) {
                    const premiumRaw = JSON.parse(
                        fs.readFileSync("./database/premium.json", "utf8")
                    )

                    const todosIdsAlvo = new Set([
                        alvo,
                        jidReal,
                        membro?.id,
                        membro?.lid,
                        membro?.phoneNumber,
                        ...candidatosNumero
                    ].filter(Boolean))

                    const matchId = item => {
                        if (todosIdsAlvo.has(item)) return true
                        const nItem = extrairNumero(item)
                        return Boolean(nItem && candidatosNumero.includes(nItem))
                    }

                    if (Array.isArray(premiumRaw)) {
                        premium = premiumRaw.some(matchId)
                    } else if (premiumRaw && typeof premiumRaw === "object") {
                        if (Array.isArray(premiumRaw.usuarios)) {
                            premium = premiumRaw.usuarios.some(matchId)
                        } else {
                            for (const chave of Object.keys(premiumRaw)) {
                                if (premiumRaw[chave] && matchId(chave)) {
                                    premium = true
                                    break
                                }
                            }
                        }
                    }
                }
            } catch {}

            // =====================
            // CASAMENTO
            // =====================
            let conjugeNum = null
            let conjugeJid = null

            for (const idBusca of [alvo, jidReal, membro?.id, membro?.lid, membro?.phoneNumber, ...candidatosNumero]) {
                const encontrado = obterConjuge(idBusca)
                if (encontrado) {
                    conjugeNum = extrairNumero(encontrado)
                    break
                }
            }

            if (conjugeNum) {
                if (grupo?.participants) {
                    const membroConjuge = grupo.participants.find(p => {
                        const campos = [p.id, p.jid, p.lid, p.phoneNumber].filter(Boolean)
                        return campos.some(c => extrairNumero(c) === conjugeNum)
                    })
                    conjugeJid = membroConjuge?.id || membroConjuge?.jid || null
                }

                if (!conjugeJid) {
                    conjugeJid = pareceTelefoneReal(conjugeNum)
                        ? `${conjugeNum}@s.whatsapp.net`
                        : `${conjugeNum}@lid`
                }
            }

            // =====================
            // ADVERTÊNCIAS
            // =====================
            let advertencias = 0

            try {
                if (fs.existsSync("./database/advertencias.json")) {
                    const advs = JSON.parse(
                        fs.readFileSync("./database/advertencias.json", "utf8")
                    )

                    if (Array.isArray(advs)) {
                        const usuario = advs.find(
                            u =>
                                u.grupo === jid &&
                                (
                                    [alvo, jidReal, membro?.id, membro?.lid, membro?.phoneNumber].includes(u.usuario) ||
                                    candidatosNumero.includes(extrairNumero(u.usuario))
                                )
                        )

                        if (usuario) {
                            advertencias = Number(usuario.quantidade) || 0
                        }
                    }
                }
            } catch {}

            // =====================
            // MUTE
            // =====================
            let mutado = false
            let tempo = ""

            try {
                if (fs.existsSync("./database/mutes.json")) {
                    const mutes = JSON.parse(
                        fs.readFileSync("./database/mutes.json", "utf8")
                    )

                    if (Array.isArray(mutes)) {
                        const mute = mutes.find(
                            m =>
                                m.grupo === jid &&
                                (
                                    [alvo, jidReal, membro?.id, membro?.lid, membro?.phoneNumber].includes(m.usuario) ||
                                    candidatosNumero.includes(extrairNumero(m.usuario))
                                ) &&
                                m.expira > Date.now()
                        )

                        if (mute) {
                            mutado = true
                            const restante = mute.expira - Date.now()
                            const dias = Math.floor(restante / 86400000)
                            const horas = Math.floor((restante % 86400000) / 3600000)
                            const minutos = Math.floor((restante % 3600000) / 60000)
                            tempo = `${dias}d ${horas}h ${minutos}m`
                        }
                    }
                }
            } catch {}

            // =====================
            // LEGENDA
            // =====================
            const tagConjuge = conjugeJid
                ? String(conjugeJid).split("@")[0].split(":")[0]
                : conjugeNum

            let legenda =
`╭━━━•❅•°•❈•°•❅•━━━╮
   👻 *𝐏𝐄𝐑𝐅𝐈𝐋 𝐃𝐎 𝐔𝐒𝐔𝐀́𝐑𝐈𝐎* 🩸
╰━━━•❅•°•❈•°•❅•━━━╯
│
├ ✦ *Nome:*
│   ${nome}
│
├ ✦ *Número:*
│   +${numeroReal}
│
├ ✦ *Cargo ADM:*
│   ${adm ? "👑 Sim" : "🍃 Não"}
│
├ ✦ *Status Premium:*
│   ${premium ? "⭐ Sim" : "🩶 Não"}
│
├ ✦ *Estado Civil:*
│   ${conjugeNum ? `💍 Casado(a) com @${tagConjuge}` : "💔 Solteiro(a)"}
│
├ ✦ *Advertências:*
│   ${advertencias > 0 ? `⚠️ ${advertencias}` : "✅ 0"}
│`

            if (mutado) {
                legenda += `├ ✦ *Silenciado:*
│   🔇 Sim
│
├ ✦ *Tempo restante:*
│   ⏳ ${tempo}
│`
            }

            legenda += `╰━━━•❅•°•❈•°•❅•━━━╯`

            const mentions = Array.from(
                new Set(
                    [jidMencao, conjugeJid].filter(
                        item => item && String(item).includes("@")
                    )
                )
            )

            // =====================
            // ENVIO
            // =====================
            if (foto) {
                await sock.sendMessage(
                    jid,
                    {
                        image: {
                            url: foto
                        },
                        caption: legenda,
                        mentions
                    }
                )
            } else {
                await sock.sendMessage(
                    jid,
                    {
                        text: legenda,
                        mentions
                    }
                )
            }
        } catch (erro) {
            console.log("ERRO PERFIL:", erro)

            await sock.sendMessage(
                msg.key.remoteJid,
                {
                    text: "❌ Erro ao carregar perfil."
                }
            )
        }
    }
}