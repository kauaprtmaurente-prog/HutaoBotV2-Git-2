const axios = require("axios")

async function perguntarIA(pergunta, contexto = {}) {
    const {
        nomeBot = "HutaoBot",
        personalidade = "amigável, divertida, prestativa e inteligente",
        criador = "Kauã",
        versao = "2.0",
        descricaoSistema = "",
        totalComandos = 0,
        listaComandos = "",
        nomeUsuario = "",
        historico = []
    } = contexto

    const blocoHistorico = Array.isArray(historico) && historico.length > 0
        ? historico
            .map(item => `${item.papel === "usuario" ? "Usuário" : nomeBot}: ${item.texto}`)
            .join("\n")
        : "Sem mensagens anteriores."

    const systemPrompt =
`Você é ${nomeBot} (versão ${versao}), criado por ${criador}.
Personalidade: ${personalidade}.

Sobre você e seus sistemas:
${descricaoSistema}
Total de comandos ativos no momento: ${totalComandos}.
Lista de comandos disponíveis: ${listaComandos || "não informada"}.

Regras importantes:
1. Responda sempre em português do Brasil, de forma clara, natural, bem explicada e sem enrolação.
2. Quando perguntarem sobre você, seus comandos, quantos comandos existem ou como o bot funciona, use exatamente os dados acima. Nunca invente comandos que não estejam na lista.
3. Quando perguntarem sobre assuntos gerais do mundo (ciência, história, jogos, programação, curiosidades, estudos, dicas), responda com conhecimento completo e didático.
4. Se souber o nome do usuário (${nomeUsuario || "desconhecido"}), use-o naturalmente quando fizer sentido, sem exagerar.
5. Mantenha respostas bem organizadas para WhatsApp (use tópicos curtos quando ajudar).`

    const promptFinal =
`${systemPrompt}

Histórico recente da conversa:
${blocoHistorico}

Pergunta atual do usuário${nomeUsuario ? ` (${nomeUsuario})` : ""}:
${pergunta}

Resposta de ${nomeBot}:`

    try {
        const resposta = await axios.post(
            "http://localhost:11434/api/generate",
            {
                model: "llama3",
                prompt: promptFinal,
                stream: false,
                options: {
                    temperature: 0.7,
                    num_predict: 650
                }
            },
            {
                timeout: 45000
            }
        )

        const textoGerado = String(resposta?.data?.response || "").trim()
        return textoGerado || null
    } catch (erro) {
        console.log("ERRO IA (Ollama):", erro.message)
        return null
    }
}

module.exports = {
    perguntarIA
}