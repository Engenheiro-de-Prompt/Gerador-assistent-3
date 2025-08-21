const express = require('express');
const { OpenAI } = require('openai');
const fs = require('fs').promises;
const path = require('path');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 3000;
const DB_PATH = path.join(__dirname, 'database.json');

// Middlewares
app.use(cors()); // Permite requisições de outras origens (necessário para o embed)
app.use(express.json()); // Permite que o servidor entenda JSON
app.use(express.static('public')); // Serve os arquivos estáticos da pasta 'public'

// Função para ler o banco de dados
const readDB = async () => {
    try {
        const data = await fs.readFile(DB_PATH, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        // Se o arquivo não existir, cria um vazio
        if (error.code === 'ENOENT') {
            return {};
        }
        throw error;
    }
};

// Função para escrever no banco de dados
const writeDB = async (data) => {
    await fs.writeFile(DB_PATH, JSON.stringify(data, null, 2), 'utf8');
};

// --- ENDPOINTS DA API ---

// Endpoint para configurar um novo chatbot
app.post('/api/setup', async (req, res) => {
    const { apiKey, assistantId } = req.body;

    if (!apiKey || !assistantId) {
        return res.status(400).json({ error: 'API Key e Assistant ID são obrigatórios.' });
    }

    // Validação básica da API Key
    if (!apiKey.startsWith('sk-')) {
        return res.status(400).json({ error: 'API Key inválida. Deve começar com "sk-".' });
    }

    // Validação básica do Assistant ID
    if (!assistantId.startsWith('asst_')) {
        return res.status(400).json({ error: 'Assistant ID inválido. Deve começar com "asst_".' });
    }

    try {
        // Testa a API Key criando uma instância do OpenAI
        const openai = new OpenAI({ apiKey });
        
        // Verifica se o assistente existe
        await openai.beta.assistants.retrieve(assistantId);
        
        const userId = uuidv4(); // Gera um ID único para este usuário/configuração
        const db = await readDB();

        db[userId] = { apiKey, assistantId, threads: {} };
        await writeDB(db);

        // Retorna o ID do usuário e o snippet de embed
        const baseUrl = req.protocol + '://' + req.get('host');
        const embedCode = `<div id="chatbot-container"></div>\n<script src="${baseUrl}/embed.js" data-user-id="${userId}" defer></script>`;
        
        res.json({ userId, embedCode });
    } catch (error) {
        console.error('Erro ao validar API Key ou Assistant ID:', error);
        if (error.status === 404) {
            return res.status(400).json({ error: 'Assistant ID não encontrado. Verifique se o ID está correto.' });
        }
        return res.status(400).json({ error: 'API Key inválida ou erro ao conectar com a OpenAI.' });
    }
});

// Endpoint principal do chat (Proxy)
app.post('/api/chat', async (req, res) => {
    const { userId, message, threadId } = req.body;

    if (!userId || !message) {
        return res.status(400).json({ error: 'userId e message são obrigatórios.' });
    }

    const db = await readDB();
    const userConfig = db[userId];

    if (!userConfig) {
        return res.status(404).json({ error: 'Configuração de usuário não encontrada.' });
    }

    try {
        const openai = new OpenAI({ apiKey: userConfig.apiKey });
        let currentThreadId = threadId;

        // 1. Cria uma nova thread se não existir uma
        if (!currentThreadId) {
            const thread = await openai.beta.threads.create();
            currentThreadId = thread.id;
            // Salva a nova thread no "banco de dados" para reutilização
            userConfig.threads[currentThreadId] = true; 
            await writeDB(db);
        }

        // 2. Adiciona a mensagem do usuário à thread
        await openai.beta.threads.messages.create(currentThreadId, {
            role: "user",
            content: message,
        });

        // 3. Executa o assistente
        const run = await openai.beta.threads.runs.createAndPoll(currentThreadId, {
            assistant_id: userConfig.assistantId,
        });

        // 4. Recupera e envia a resposta
        if (run.status === 'completed') {
            const messages = await openai.beta.threads.messages.list(run.thread_id);
            const assistantMessages = messages.data.filter(m => m.role === 'assistant');
            
            if (assistantMessages.length > 0) {
                // Pega a resposta mais recente do assistente
                const lastMessage = assistantMessages[0].content[0].text.value;
                res.json({ response: lastMessage, threadId: currentThreadId });
            } else {
                res.status(500).json({ error: 'Nenhuma resposta do assistente foi encontrada.' });
            }
        } else {
            res.status(500).json({ error: 'A execução do assistente não foi completada.', details: run.status });
        }
    } catch (error) {
        console.error('Erro na API da OpenAI:', error);
        res.status(500).json({ error: 'Falha ao se comunicar com a API da OpenAI.' });
    }
});

// Endpoint para criar um novo assistente
app.post('/api/create-assistant', async (req, res) => {
    const { apiKey, name, instructions, model } = req.body;

    if (!apiKey || !name || !instructions) {
        return res.status(400).json({ error: 'API Key, nome e instruções são obrigatórios.' });
    }

    try {
        const openai = new OpenAI({ apiKey });
        
        const assistant = await openai.beta.assistants.create({
            name: name,
            instructions: instructions,
            model: model || "gpt-4o-mini",
        });

        res.json({ 
            assistantId: assistant.id,
            name: assistant.name,
            instructions: assistant.instructions,
            model: assistant.model
        });
    } catch (error) {
        console.error('Erro ao criar assistente:', error);
        res.status(500).json({ error: 'Falha ao criar assistente. Verifique sua API Key.' });
    }
});

// Inicia o servidor
app.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor proxy rodando em http://localhost:${PORT}`);
    console.log(`Acesse http://localhost:${PORT} para configurar seu chatbot.`);
});

