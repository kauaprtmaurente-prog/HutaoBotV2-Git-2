const fs = require("fs")
const path = require("path")
const {
    lerBancoRpg,
    salvarBancoRpg,
    normalizarPerfil,
    extrairNumeroRpg
} = require("./rpgHelper")
const { obterMetadataGrupoRapido } = require("./grupoHelper")
const { buscarNomeSalvo } = require("./nomesHelper")

const PASTA_MIDIA = "./midia"

function carregarImagemMidia(nomesCandidatos = []) {
    if (!fs.existsSync(PASTA_MIDIA)) return null

    const exts = [".png", ".jpg", ".jpeg", ".webp", ".gif"]
    const arquivos = fs.readdirSync(PASTA_MIDIA)

    for (const baseNome of nomesCandidatos) {
        if (!baseNome) continue
        const limpo = String(baseNome).toLowerCase().trim()

        for (const ext of exts) {
            const exato = path.join(PASTA_MIDIA, `${limpo}${ext}`)
            if (fs.existsSync(exato)) {
                return fs.readFileSync(exato)
            }
        }

        const achado = arquivos.find(arq => {
            const lower = arq.toLowerCase().trim()
            return lower.startsWith(limpo) && /\.(png|jpe?g|webp|gif)$/i.test(lower)
        })

        if (achado) {
            return fs.readFileSync(path.join(PASTA_MIDIA, achado))
        }
    }

    return null
}

async function resolverIdentidadeGrupo(sock, jid, jidAlvo, msg = null) {
    const candidatos = [jidAlvo].filter(Boolean)
    if (msg) {
        const ext =
            msg.message?.extendedTextMessage?.contextInfo ||
            msg.message?.imageMessage?.contextInfo ||
            msg.message?.videoMessage?.contextInfo ||
            {}
        if (jidAlvo === (msg.key.participantAlt || msg.key.participant || jid)) {
            candidatos.push(msg.key.participantAlt, msg.key.participant, ext.participant)
        }
    }

    let membro = null
    if (jid && jid.endsWith("@g.us")) {
        try {
            const meta = await obterMetadataGrupoRapido(sock, jid)
            const numsAlvo = new Set(candidatos.map(extrairNumeroRpg).filter(Boolean))

            membro = (meta?.participants || []).find(p => {
                const campos = [p.id, p.jid, p.lid, p.phoneNumber].filter(Boolean)
                if (campos.some(c => candidatos.includes(c))) return true
                const numsMembro = campos.map(extrairNumeroRpg).filter(Boolean)
                return numsMembro.some(n => numsAlvo.has(n))
            }) || null
        } catch {}
    }

    const todosIds = Array.from(
        new Set(
            [
                ...candidatos,
                membro?.id,
                membro?.jid,
                membro?.lid,
                membro?.phoneNumber
            ].filter(Boolean)
        )
    )

    const nums = Array.from(new Set(todosIds.map(extrairNumeroRpg).filter(Boolean)))
    const numReal =
        nums.find(n => n.length >= 10 && n.length <= 13) ||
        nums[0] ||
        String(jidAlvo || "").split("@")[0].split(":")[0]

    const chaveCanon =
        (membro?.jid && String(membro.jid).includes("@s.whatsapp.net") && membro.jid) ||
        (membro?.phoneNumber && String(membro.phoneNumber).includes("@") && membro.phoneNumber) ||
        (numReal && numReal.length >= 10 && numReal.length <= 13 ? `${numReal}@s.whatsapp.net` : null) ||
        membro?.id ||
        jidAlvo

    const jidMencao =
        (jidAlvo && String(jidAlvo).includes("@") && jidAlvo) ||
        membro?.id ||
        membro?.jid ||
        chaveCanon

    const tagMencao = String(jidMencao || "")
        .split("@")[0]
        .split(":")[0] || numReal

    const nomeSalvo = buscarNomeSalvo(todosIds)

    const nomeExibido =
        nomeSalvo ||
        (membro?.notify && !/^\d+$/.test(String(membro.notify).trim()) && membro.notify) ||
        (membro?.name && !/^\d+$/.test(String(membro.name).trim()) && membro.name) ||
        `@${tagMencao}`

    return {
        chaveCanon,
        todosIds,
        nums,
        numReal,
        jidMencao,
        tagMencao,
        nomeExibido
    }
}

function carregarPerfilUnificado(banco, identidade, agora = Date.now()) {
    const setIds = new Set(identidade.todosIds)
    const setNums = new Set(identidade.nums)

    let chavePrincipal = identidade.chaveCanon
    let perfilFinal = null
    const chavesEncontradas = []

    for (const [chave, raw] of Object.entries(banco)) {
        const numChave = extrairNumeroRpg(chave)
        const bateu = setIds.has(chave) || (numChave && setNums.has(numChave))
        if (!bateu) continue

        chavesEncontradas.push(chave)
        const norm = normalizarPerfil(raw, agora)

        if (!perfilFinal) {
            perfilFinal = { ...norm }
        } else {
            perfilFinal.golds = Math.max(perfilFinal.golds, norm.golds)
            perfilFinal.nivelPicareta = Math.max(perfilFinal.nivelPicareta, norm.nivelPicareta)
            perfilFinal.escudo = perfilFinal.escudo || norm.escudo
            perfilFinal.cachaca = perfilFinal.cachaca || norm.cachaca
            perfilFinal.vingancagold = perfilFinal.vingancagold || norm.vingancagold

            const mapaMin = new Map()
            for (const ts of [...perfilFinal.mineracoes, ...norm.mineracoes]) {
                mapaMin.set(ts, ts)
            }
            perfilFinal.mineracoes = Array.from(mapaMin.values())
                .filter(ts => (agora - ts) < 60 * 60 * 1000)
                .slice(-5)
        }
    }

    if (!perfilFinal) {
        perfilFinal = normalizarPerfil({}, agora)
    }

    if (chavesEncontradas.includes(identidade.chaveCanon)) {
        chavePrincipal = identidade.chaveCanon
    } else if (chavesEncontradas.length > 0) {
        chavePrincipal = chavesEncontradas[0]
    }

    banco[chavePrincipal] = perfilFinal
    return perfilFinal
}

function sortearItem(lista) {
    return lista[Math.floor(Math.random() * lista.length)]
}

function sortearInteiro(min, max) {
    const baixo = Math.min(min, max)
    const alto = Math.max(min, max)
    return Math.floor(Math.random() * (alto - baixo + 1)) + baixo
}

module.exports = {
    carregarImagemMidia,
    resolverIdentidadeGrupo,
    carregarPerfilUnificado,
    lerBancoRpg,
    salvarBancoRpg,
    sortearItem,
    sortearInteiro
}