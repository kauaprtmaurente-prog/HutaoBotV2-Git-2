// Apelidos, variações com espaço e erros comuns -> nome oficial do comando
const APELIDOS_COMANDOS = {
    // Moderação
    bam: "ban",
    b4n: "ban",
    banir: "ban",
    chutar: "ban",
    mutar: "mute",
    silenciar: "mute",
    desmutar: "unmute",
    advertir: "adv",
    aviso: "adv",
    veradvs: "veradv",
    avisos: "veradv",
    castigar: "castigo",
    bloquear: "bloqueio",
    desbloquear: "desbloqueio",
    onlink: "antilink",
    offlink: "link",

    // RPG & Economia
    minera: "minerar",
    mining: "minerar",
    saldo: "carteira",
    money: "carteira",
    golds: "carteira",
    comprarpicareta: "comprarpicareta",
    picareta: "comprarpicareta",
    infopicaretas: "infopicareta",
    picaretas: "infopicareta",
    comprarcachaca: "comprarcachaca",
    comprarpinga: "comprarcachaca",
    bebida: "comprarcachaca",
    embebeda: "embebedar",
    bebado: "embebedar",
    doargold: "doargold",
    doar: "doargold",
    pix: "doargold",
    transferir: "doargold",
    rankgold: "rankgold",
    topgold: "rankgold",
    ricos: "rankgold",
    perfilrpg: "perfilrpg",
    rpg: "perfilrpg",
    rouba: "roubar",
    furtar: "roubar",
    assalto: "roubar",
    trabalha: "trabalhar",
    bico: "trabalhar",
    trampar: "trabalhar",
    moedas: "moeda",
    caraoucoroa: "moeda",
    jogarmoeda: "moeda",
    cofre: "banco",
    deposita: "banco",
    depositar: "banco",
    dep: "banco",
    guardar: "banco",
    saca: "banco",
    sacar: "banco",
    retirar: "banco",
    assaltarbanco: "assaltarbanco",
    assaltar: "assaltarbanco",
    assaltacofre: "assaltarbanco",
    roubarbanco: "assaltarbanco",

    // Diversão & Temáticos
    lesb: "lesbica",
    lesbica: "lesbica",
    cristao: "cristão",
    muculmano: "muçulmano",
    isla: "muçulmano",
    judeu: "judaico",
    judaica: "judaico",
    buda: "budista",
    hinduismo: "hindu",
    sindrome: "down",
    sindromededown: "down",
    autismo: "autista",
    cornometro: "corno",
    loucura: "louco",
    doido: "louco",

    // Novos comandos sociais / rankings
    rankgado: "rankcorno",
    topcorno: "rankcorno",
    topgado: "rankcorno",
    fofocas: "fofoca",
    babado: "fofoca",
    tapao: "tapa",
    bater: "tapa",
    abraco: "abracar",
    abracar: "abracar",
    beijo: "beijar",
    beija: "beijar",
    selinho: "beijar",
    probabilidade: "chance",

    // Utilidades
    sticker: "s",
    fig: "s",
    figurinha: "s",
    imagem: "toimg",
    foto: "toimg",
    ia: "chat",
    pergunta: "chat"
}

function limparTextoBase(str) {
    return String(str || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "") // remove acentos
        .replace(/4/g, "a")
        .replace(/3/g, "e")
        .replace(/1/g, "i")
        .replace(/0/g, "o")
        .replace(/5/g, "s")
        .trim()
}

function colapsarRepetidas(str) {
    return String(str || "").replace(/(.)\1+/g, "$1")
}

// Distância simples entre duas palavras (para corrigir 1 letra errada)
function distanciaEdicao(a, b) {
    if (Math.abs(a.length - b.length) > 1) return 99
    let erros = 0
    let i = 0
    let j = 0
    while (i < a.length && j < b.length) {
        if (a[i] === b[j]) {
            i++
            j++
        } else {
            erros++
            if (erros > 1) return erros
            if (a.length > b.length) i++
            else if (b.length > a.length) j++
            else {
                i++
                j++
            }
        }
    }
    if (i < a.length || j < b.length) erros++
    return erros
}

function buscarCandidatoAproximado(palavra, listaComandosOficiais) {
    if (!palavra || palavra.length < 4) return null

    const chavesAlvo = [
        ...listaComandosOficiais.map(c => ({ oficial: c, limpo: limparTextoBase(c) })),
        ...Object.entries(APELIDOS_COMANDOS).map(([apelido, oficial]) => ({
            oficial,
            limpo: limparTextoBase(apelido)
        }))
    ]

    // 1) Distância 1 direta
    for (const item of chavesAlvo) {
        if (item.limpo.length >= 4 && distanciaEdicao(palavra, item.limpo) === 1) {
            return item.oficial
        }
    }

    // 2) Repetição acidental de letras (ex: "/trabalharr" -> "/trabalhar")
    const pColapsado = colapsarRepetidas(palavra)
    for (const item of chavesAlvo) {
        if (item.limpo.length >= 4 && colapsarRepetidas(item.limpo) === pColapsado) {
            return item.oficial
        }
    }

    return null
}

function resolverComando(textoBruto, listaComandosOficiais = []) {
    const texto = String(textoBruto || "").trim()
    if (!texto.startsWith("/")) return null

    const semBarra = texto.slice(1).trim()
    if (!semBarra) return null

    const partes = semBarra.split(/\s+/)
    const p1 = limparTextoBase(partes[0]).replace(/[^a-z0-9]/g, "")
    const p2 = partes[1] ? limparTextoBase(partes[1]).replace(/[^a-z0-9]/g, "") : ""

    // Testa junção de 2 palavras primeiro (ex: "/comprar picareta" ou "/banco depositar 100")
    if (p1 && p2) {
        const junto = p1 + p2
        if (APELIDOS_COMANDOS[junto]) {
            const oficial = APELIDOS_COMANDOS[junto]
            const argsExtra = p1 === "banco" && /^(deposita|depositar|dep|guardar|saca|sacar|retirar)$/.test(p2)
                ? [p2, ...partes.slice(2)]
                : partes.slice(2)

            return {
                comando: oficial,
                args: argsExtra
            }
        }
        const oficialJunto = listaComandosOficiais.find(
            c => limparTextoBase(c) === junto
        )
        if (oficialJunto) {
            return {
                comando: oficialJunto,
                args: partes.slice(2)
            }
        }
    }

    // Testa 1 palavra (ex: "/deposita 100", "/sacar 50", "/moeda cara 100")
    if (APELIDOS_COMANDOS[p1]) {
        const oficial = APELIDOS_COMANDOS[p1]
        const argsExtra = oficial === "banco" && /^(deposita|depositar|dep|guardar|saca|sacar|retirar)$/.test(p1)
            ? [p1, ...partes.slice(1)]
            : partes.slice(1)

        return {
            comando: oficial,
            args: argsExtra
        }
    }

    const oficialDireto = listaComandosOficiais.find(
        c => limparTextoBase(c) === p1
    )
    if (oficialDireto) {
        return {
            comando: oficialDireto,
            args: partes.slice(1)
        }
    }

    // Correção automática quando erra 1 letra ou duplica letra em palavra >= 4 letras
    const aproximado = buscarCandidatoAproximado(p1, listaComandosOficiais)
    if (aproximado) {
        return {
            comando: aproximado,
            args: partes.slice(1)
        }
    }

    return {
        comando: null,
        digitado: p1,
        args: partes.slice(1)
    }
}

module.exports = {
    APELIDOS_COMANDOS,
    limparTextoBase,
    resolverComando
}